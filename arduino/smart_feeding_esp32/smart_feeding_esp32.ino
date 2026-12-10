/*
 * ============================================================================
 *  Smart Feeding Ikan Lele — ESP32
 *  Berkas ini TERPISAH dari kode web dan tidak diimpor oleh aplikasi React.
 *
 *  Tugas perangkat:
 *    1. Mengambil satu perintah berstatus "queued" dari Supabase REST.
 *    2. Menandai perintah "sent", membuka servo, menimbang pakan (HX711).
 *    3. Melaporkan hasil: status "done"/"failed", baris feed_transactions,
 *       dan pembacaan persediaan (HC-SR04) ke feed_stock.
 *
 *  Komponen (Tabel 2 naskah):
 *    - ESP32            : mikrokontroler + koneksi Wi-Fi
 *    - Servo            : membuka/menutup wadah pakan
 *    - Load cell + HX711: mengukur berat pakan yang keluar
 *    - HC-SR04          : memperkirakan persediaan dari jarak permukaan pakan
 *    - RTC DS1307       : pewaktuan lokal
 *
 *  Rumus yang dipakai sama dengan aplikasi web:
 *    Persediaan : S = ((H - d) / H) * 100
 *    Galat      : E = |W_terukur - W_target| / W_target * 100
 *
 *  PENTING soal Wokwi:
 *    Simulasi Wokwi tidak menjamin akses ke server HTTPS publik. Bila endpoint
 *    tidak dapat dijangkau, gunakan simulator perangkat di dalam aplikasi web
 *    (src/lib/deviceSimulator.ts) yang memakai antrean dan tabel yang sama.
 * ============================================================================
 */

#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include <ESP32Servo.h>
#include <HX711.h>
#include <Wire.h>
#include <RTClib.h>

// ---------------------------------------------------------------- konfigurasi
// Isi dengan kredensial proyek Anda. Jangan menaruh service_role key di sini.
const char* WIFI_SSID     = "Wokwi-GUEST";
const char* WIFI_PASSWORD = "";

const char* SUPABASE_URL  = "https://PROYEK.supabase.co";
const char* SUPABASE_ANON = "ANON_KEY";

// Harus sama dengan kolom feeders.device_key pada database.
const char* DEVICE_KEY    = "esp32-01";
const char* FEEDER_ID     = "55555555-5555-5555-5555-555555555501";
const char* POND_ID       = "44444444-4444-4444-4444-444444444401";
const char* FARM_ID       = "11111111-1111-1111-1111-111111111101";

// ------------------------------------------------------------------- pin
const int PIN_SERVO   = 13;
const int PIN_HX_DT   = 32;
const int PIN_HX_SCK  = 33;
const int PIN_TRIG    = 5;
const int PIN_ECHO    = 18;
const int PIN_SDA     = 21;
const int PIN_SCL     = 22;

// ------------------------------------------------------------- parameter fisik
const float TINGGI_WADAH_CM   = 60.0;   // H — jarak sensor ke dasar saat kosong
const float KAPASITAS_WADAH_G = 2000.0; // kapasitas penuh wadah
const float LAJU_GRAM_PER_DETIK = 24.04; // hasil kalibrasi; sesuaikan mekanik Anda
const int   SUDUT_TUTUP = 0;
const int   SUDUT_BUKA  = 90;

// ------------------------------------------------------------- aturan worker
const unsigned long TIMEOUT_MS   = 15000; // batas satu percobaan
const int           MAX_RETRY    = 2;     // total percobaan = 3
const unsigned long JEDA_MS      = 300;
const unsigned long POLL_MS      = 5000;  // jeda antar pemeriksaan antrean

Servo servo;
HX711 skala;
RTC_DS1307 rtc;
unsigned long terakhirPoll = 0;

// ============================================================ utilitas HTTP
void headerAuth(HTTPClient& http) {
  http.addHeader("apikey", SUPABASE_ANON);
  http.addHeader("Authorization", String("Bearer ") + SUPABASE_ANON);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("Prefer", "return=representation");
}

/** GET satu perintah queued untuk feeder ini. Mengembalikan true bila ada. */
bool ambilPerintah(String& id, float& portion) {
  WiFiClientSecure client;
  client.setInsecure(); // Wokwi tidak menyediakan CA bundle
  HTTPClient http;

  String url = String(SUPABASE_URL) +
               "/rest/v1/device_commands?select=id,portion_g" +
               "&feeder_id=eq." + FEEDER_ID +
               "&status=eq.queued&order=created_at.asc&limit=1";

  if (!http.begin(client, url)) return false;
  headerAuth(http);
  int kode = http.GET();
  bool ada = false;

  if (kode == 200) {
    JsonDocument doc;
    DeserializationError galat = deserializeJson(doc, http.getString());
    if (!galat && doc.is<JsonArray>() && doc.size() > 0) {
      id = doc[0]["id"].as<String>();
      portion = doc[0]["portion_g"].as<float>();
      ada = id.length() > 0;
    }
  } else {
    Serial.printf("[HTTP] ambil perintah gagal: %d\n", kode);
  }

  http.end();
  return ada;
}

/** PATCH status perintah. */
bool ubahStatus(const String& id, const char* status, int attempts, const String& pesan) {
  WiFiClientSecure client;
  client.setInsecure();
  HTTPClient http;

  String url = String(SUPABASE_URL) + "/rest/v1/device_commands?id=eq." + id;
  if (!http.begin(client, url)) return false;
  headerAuth(http);

  JsonDocument doc;
  doc["status"] = status;
  doc["attempts"] = attempts;
  if (pesan.length() > 0) doc["pesan"] = pesan;
  else doc["pesan"] = nullptr;
  if (strcmp(status, "sent") == 0) doc["sent_at"] = "now()";
  if (strcmp(status, "done") == 0 || strcmp(status, "failed") == 0) doc["finished_at"] = "now()";

  String isi;
  serializeJson(doc, isi);
  int kode = http.PATCH(isi);
  bool ok = (kode >= 200 && kode < 300);
  if (!ok) Serial.printf("[HTTP] ubah status gagal: %d\n", kode);
  http.end();
  return ok;
}

/** POST satu baris transaksi. error_pct dihitung database (generated column). */
bool kirimTransaksi(float targetG, float terukurG, float delayS) {
  WiFiClientSecure client;
  client.setInsecure();
  HTTPClient http;

  String url = String(SUPABASE_URL) + "/rest/v1/feed_transactions";
  if (!http.begin(client, url)) return false;
  headerAuth(http);

  JsonDocument doc;
  doc["farm_id"] = FARM_ID;
  doc["pond_id"] = POND_ID;
  doc["feeder_id"] = FEEDER_ID;
  doc["scheduled_g"] = targetG;
  doc["measured_g"] = terukurG;
  doc["delay_s"] = delayS;

  String isi;
  serializeJson(doc, isi);
  int kode = http.POST(isi);
  bool ok = (kode >= 200 && kode < 300);
  if (!ok) Serial.printf("[HTTP] kirim transaksi gagal: %d\n", kode);
  http.end();
  return ok;
}

/** PATCH pembacaan persediaan; kolom persen dihitung database. */
bool kirimPersediaan(float jarakCm) {
  WiFiClientSecure client;
  client.setInsecure();
  HTTPClient http;

  String url = String(SUPABASE_URL) + "/rest/v1/feed_stock?feeder_id=eq." + FEEDER_ID;
  if (!http.begin(client, url)) return false;
  headerAuth(http);

  JsonDocument doc;
  doc["jarak_cm"] = jarakCm;
  doc["tinggi_wadah_cm"] = TINGGI_WADAH_CM;

  String isi;
  serializeJson(doc, isi);
  int kode = http.PATCH(isi);
  bool ok = (kode >= 200 && kode < 300);
  if (!ok) Serial.printf("[HTTP] kirim persediaan gagal: %d\n", kode);
  http.end();
  return ok;
}

// ============================================================ pembacaan sensor
float bacaJarakCm() {
  digitalWrite(PIN_TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(PIN_TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(PIN_TRIG, LOW);

  unsigned long durasi = pulseIn(PIN_ECHO, HIGH, 30000UL);
  if (durasi == 0) return -1.0f;
  return (durasi * 0.0343f) / 2.0f;
}

float bacaBeratG() {
  if (!skala.is_ready()) return 0.0f;
  return skala.get_units(5);
}

/** Persamaan (1) — persentase persediaan, dijepit 0..100. */
float persenPersediaan(float H, float d) {
  if (H <= 0) return 0.0f;
  float s = ((H - d) / H) * 100.0f;
  if (s < 0) s = 0;
  if (s > 100) s = 100;
  return s;
}

// ============================================================ aksi pemberian
/**
 * Satu siklus pemberian. Mengembalikan berat terukur (gram); negatif bila gagal.
 * Katup ditutup berdasarkan berat (bukan hanya durasi), dengan batas waktu
 * sebagai pengaman.
 */
float beriPakan(float targetG, float& delayS) {
  unsigned long mulai = millis();
  float awal = bacaBeratG();

  servo.write(SUDUT_BUKA);

  float terukur = 0;
  unsigned long batas = millis() + TIMEOUT_MS;

  while (millis() < batas) {
    terukur = bacaBeratG() - awal;
    if (terukur >= targetG) break;
    delay(50);
  }

  servo.write(SUDUT_TUTUP);
  delay(300); // beri waktu pelet jatuh sebelum penimbangan akhir

  terukur = bacaBeratG() - awal;
  delayS = (millis() - mulai) / 1000.0f;

  if (terukur <= 0) return -1.0f;
  return terukur;
}

// ================================================================ satu perintah
void prosesSatu(const String& id, float portion) {
  Serial.printf("\n[PERINTAH] %s — target %.1f g\n", id.c_str(), portion);

  int percobaan = 0;
  float terukur = -1;
  float delayS = 0;

  for (percobaan = 1; percobaan <= MAX_RETRY + 1; percobaan++) {
    Serial.printf("  percobaan %d/%d\n", percobaan, MAX_RETRY + 1);
    ubahStatus(id, "sent", percobaan, "");

    terukur = beriPakan(portion, delayS);

    if (terukur > 0) break;

    Serial.println("  gagal: berat tidak terbaca");
    if (percobaan <= MAX_RETRY) delay(JEDA_MS);
  }

  if (terukur > 0) {
    float galat = fabs(terukur - portion) / portion * 100.0f;
    Serial.printf("  selesai: %.1f g, galat %.2f%%, delay %.1f s\n", terukur, galat, delayS);
    ubahStatus(id, "done", percobaan, "");
    kirimTransaksi(portion, terukur, delayS);

    float jarak = bacaJarakCm();
    if (jarak > 0) {
      Serial.printf("  persediaan: d=%.1f cm, S=%.1f%%\n", jarak, persenPersediaan(TINGGI_WADAH_CM, jarak));
      kirimPersediaan(jarak);
    }
  } else {
    Serial.println("  gagal setelah seluruh percobaan");
    ubahStatus(id, "failed", percobaan - 1, "Timeout: berat tidak terbaca");
  }
}

// ======================================================================== setup
void setup() {
  Serial.begin(115200);
  delay(200);

  pinMode(PIN_TRIG, OUTPUT);
  pinMode(PIN_ECHO, INPUT);

  servo.attach(PIN_SERVO);
  servo.write(SUDUT_TUTUP);

  skala.begin(PIN_HX_DT, PIN_HX_SCK);
  skala.set_scale(2280.f); // kalibrasi kasar; ganti dengan hasil kalibrasi Anda
  skala.tare();

  Wire.begin(PIN_SDA, PIN_SCL);
  if (!rtc.begin()) {
    Serial.println("[RTC] DS1307 tidak terdeteksi — perangkat tetap jalan tanpa waktu lokal");
  }

  Serial.printf("\nMenghubungkan Wi-Fi: %s\n", WIFI_SSID);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  unsigned long batas = millis() + 20000;
  while (WiFi.status() != WL_CONNECTED && millis() < batas) {
    delay(500);
    Serial.print(".");
  }
  Serial.println();

  if (WiFi.status() == WL_CONNECTED) {
    Serial.print("[Wi-Fi] tersambung, IP ");
    Serial.println(WiFi.localIP());
  } else {
    Serial.println("[Wi-Fi] gagal tersambung — periksa SSID/endpoint");
  }

  Serial.println("Smart Feeding siap.");
}

// ========================================================================= loop
void loop() {
  if (millis() - terakhirPoll < POLL_MS) {
    delay(50);
    return;
  }
  terakhirPoll = millis();

  if (WiFi.status() != WL_CONNECTED) {
    WiFi.reconnect();
    return;
  }

  String id;
  float portion = 0;
  if (ambilPerintah(id, portion)) {
    prosesSatu(id, portion);
  }

  // Pembacaan persediaan berkala, walau tidak ada perintah.
  float jarak = bacaJarakCm();
  if (jarak > 0) kirimPersediaan(jarak);
}
