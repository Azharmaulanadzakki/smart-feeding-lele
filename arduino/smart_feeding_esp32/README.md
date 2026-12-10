# Sketch ESP32 — Smart Feeding Ikan Lele

Berkas ini **terpisah** dari kode web dan tidak diimpor oleh aplikasi React. Isinya satu sketch
Arduino untuk ESP32 yang sesuai dengan Tabel 2 pada naskah.

## Berkas

| Berkas | Isi |
| --- | --- |
| `smart_feeding_esp32.ino` | Sketch utama: Wi-Fi, ambil perintah, servo, HX711, HC-SR04, RTC, laporan ke Supabase |

## Pustaka Arduino

Pasang lewat Library Manager:

- `ArduinoJson` (Benoit Blanchon) — versi 7.x
- `HX711` (Bogdan Necula)
- `RTClib` (Adafruit) — untuk DS1307
- `ESP32Servo` (Kevin Harrington)
- `WiFi`, `HTTPClient`, `Wire` — sudah termasuk pada board package ESP32

Board package: **esp32 by Espressif Systems** (Arduino IDE 2.x).

## Pemetaan pin

| Komponen | Pin ESP32 | Catatan |
| --- | --- | --- |
| Servo (sinyal) | GPIO 13 | Catu servo sebaiknya dari sumber terpisah |
| HX711 DT (data) | GPIO 32 | Load cell 4 kabel |
| HX711 SCK (clock) | GPIO 33 | |
| HC-SR04 TRIG | GPIO 5 | |
| HC-SR04 ECHO | GPIO 18 | Perhatikan pembagi tegangan bila modul 5 V |
| RTC DS1307 SDA | GPIO 21 | I2C standar |
| RTC DS1307 SCL | GPIO 22 | |

## Yang harus diisi sebelum dipakai

Pada bagian atas sketch:

```cpp
const char* WIFI_SSID     = "Wokwi-GUEST";
const char* SUPABASE_URL  = "https://PROYEK.supabase.co";
const char* SUPABASE_ANON = "ANON_KEY";
const char* DEVICE_KEY    = "esp32-01";
const char* FEEDER_ID     = "..."; // uuid feeders.id
const char* POND_ID       = "..."; // uuid ponds.id
const char* FARM_ID       = "..."; // uuid farms.id
```

`DEVICE_KEY` harus sama dengan kolom `feeders.device_key` pada database. `FEEDER_ID`, `POND_ID`,
dan `FARM_ID` diambil dari data seed pada `supabase/schema.sql`.

> Jangan menaruh `service_role` key pada sketch. Kunci itu melewati seluruh policy RLS.

## Alur kerja

```text
setiap 5 detik:
  GET  device_commands?status=eq.queued&feeder_id=eq.<id>&order=created_at.asc&limit=1
  jika ada:
    PATCH status = "sent"            (attempts bertambah)
    servo buka -> tunggu berat >= target (maks 15 detik)
    servo tutup
    jika berhasil:
      PATCH status = "done"
      POST  feed_transactions        (error_pct dihitung database)
      PATCH feed_stock (jarak_cm)    (persen dihitung database)
    jika gagal:
      ulangi sampai 3 percobaan
      setelah itu PATCH status = "failed" + pesan
```

Katup ditutup **berdasarkan berat** dari load cell, bukan semata durasi. Durasi hanya dipakai
sebagai batas pengaman.

## Catatan penting tentang Wokwi

Wokwi menjalankan sketch di dalam peramban dengan Wi-Fi virtual. Akses ke server HTTPS publik
**tidak dijamin** tersedia pada semua konfigurasi, dan sertifikat harus diterima tanpa CA bundle
(karena itu `client.setInsecure()`).

Bila endpoint tidak dapat dijangkau:

1. Gunakan **simulator perangkat di dalam aplikasi web** (`src/lib/deviceSimulator.ts` dan halaman
   `/queue`). Simulator memakai antrean, tabel, dan rumus yang sama, sehingga alur ujung ke ujung
   tetap dapat diuji.
2. Nyatakan pada naskah bahwa pengujian dilakukan melalui simulasi, bukan perangkat fisik.

## Kalibrasi

Nilai `skala.set_scale(2280.f)` hanyalah titik awal. Kalibrasi dengan beban diketahui:

```text
faktor_baru = faktor_lama * (pembacaan_sekarang / berat_sebenarnya)
```

Nilai `LAJU_GRAM_PER_DETIK` (24,04 g/detik) mengacu pada laporan Fernanda dan Wellem (2022) dan
**harus diganti** dengan hasil pengukuran mekanik Anda sendiri. Nilai ini tidak boleh diklaim
sebagai hasil penelitian ini.

## Keterbatasan

- Wokwi tidak memodelkan aliran pelet, sehingga akurasi takaran secara mekanis tidak dapat
  disimpulkan dari simulasi.
- Derau load cell dan permukaan pakan yang tidak rata tidak dimodelkan.
- Sketch tidak menangani dua perangkat yang mengambil perintah yang sama pada saat bersamaan;
  untuk itu diperlukan klaim atomik (mis. `UPDATE ... WHERE status = 'queued' RETURNING`).
