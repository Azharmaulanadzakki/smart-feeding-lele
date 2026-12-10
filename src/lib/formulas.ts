/**
 * Dua rumus yang wajib dipakai sistem, sesuai Persamaan (1) dan (2) pada naskah.
 *
 *   (1) Persediaan pakan   S = ((H - d) / H) x 100%
 *   (2) Galat takaran      E = (|W_terukur - W_target| / W_target) x 100%
 *
 * Kedua fungsi murni (tanpa efek samping) supaya mudah diuji dan dipakai ulang
 * oleh halaman dashboard, simulator perangkat, dan halaman /pengujian.
 */

/** Batas bawah/atas persentase persediaan yang dianggap valid. */
const PERSEN_MIN = 0;
const PERSEN_MAX = 100;

function bulatkan(nilai: number, desimal: number): number {
  const faktor = 10 ** desimal;
  return Math.round(nilai * faktor) / faktor;
}

/**
 * Persediaan pakan dari pembacaan sensor ultrasonik (Persamaan 1).
 *
 * @param tinggiWadahCm H — jarak sensor ke dasar wadah saat kosong (cm), harus > 0
 * @param jarakTerbacaCm d — jarak yang terbaca sensor (cm)
 * @returns persentase persediaan 0..100, dibulatkan 2 desimal
 *
 * Hasil di luar 0..100 dijepit (clamp): d < 0 mustahil secara fisik, dan d > H
 * berarti wadah lebih kosong daripada titik "kosong" yang dikalibrasi.
 */
export function stockPercent(tinggiWadahCm: number, jarakTerbacaCm: number): number {
  if (!Number.isFinite(tinggiWadahCm) || tinggiWadahCm <= 0) {
    throw new RangeError('Tinggi wadah (H) harus bilangan positif.');
  }
  if (!Number.isFinite(jarakTerbacaCm)) {
    throw new RangeError('Jarak terbaca (d) harus bilangan berhingga.');
  }

  const mentah = ((tinggiWadahCm - jarakTerbacaCm) / tinggiWadahCm) * 100;
  const dijepit = Math.min(PERSEN_MAX, Math.max(PERSEN_MIN, mentah));
  return bulatkan(dijepit, 2);
}

/**
 * Versi aman dari stockPercent untuk pratinjau pada formulir.
 * Mengembalikan null bila input belum valid, sehingga komponen tidak melempar
 * kesalahan saat perubahan huruf demi huruf sedang diketik pengguna.
 */
export function persediaanAman(tinggiWadahCm: number, jarakTerbacaCm: number): number | null {
  if (!Number.isFinite(tinggiWadahCm) || tinggiWadahCm <= 0) return null;
  if (!Number.isFinite(jarakTerbacaCm)) return null;
  try {
    return stockPercent(tinggiWadahCm, jarakTerbacaCm);
  } catch {
    return null;
  }
}

/**
 * Galat takaran pakan (Persamaan 2).
 *
 * @param terukurG W_terukur — berat yang terbaca load cell (g)
 * @param targetG  W_target  — takaran yang diatur (g), harus > 0
 * @returns galat dalam persen, selalu >= 0, dibulatkan 2 desimal
 */
export function portionErrorPct(terukurG: number, targetG: number): number {
  if (!Number.isFinite(targetG) || targetG <= 0) {
    throw new RangeError('Takaran target (W_target) harus bilangan positif.');
  }
  if (!Number.isFinite(terukurG)) {
    throw new RangeError('Berat terukur (W_terukur) harus bilangan berhingga.');
  }

  const galat = (Math.abs(terukurG - targetG) / targetG) * 100;
  return bulatkan(galat, 2);
}

/**
 * Selisih waktu jadwal dalam detik, dipakai metrik pada halaman /pengujian.
 * Nilai selalu >= 0 karena yang dilaporkan adalah besar keterlambatan.
 */
export function scheduleDeltaS(jadwalDetik: number, aktualDetik: number): number {
  return bulatkan(Math.abs(aktualDetik - jadwalDetik), 1);
}

/** Ubah "HH:MM" menjadi detik sejak tengah malam. */
export function jamKeDetik(jam: string): number {
  const [h, m] = jam.split(':');
  const jamAngka = Number(h);
  const menitAngka = Number(m ?? 0);
  if (!Number.isFinite(jamAngka) || !Number.isFinite(menitAngka)) {
    throw new RangeError(`Format jam tidak dikenal: ${jam}`);
  }
  return jamAngka * 3600 + menitAngka * 60;
}

/** Format detik sejak tengah malam menjadi "HH:MM:SS". */
export function detikKeJam(detik: number): string {
  const total = Math.round(detik);
  const h = Math.floor(total / 3600) % 24;
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return [h, m, s].map((n) => String(n).padStart(2, '0')).join(':');
}

/**
 * Perkiraan durasi buka servo dari takaran, memakai laju alir hasil kalibrasi
 * pada simulator (lihat src/lib/deviceSimulator.ts).
 * Bukan bagian Persamaan (1) atau (2); hanya membantu tampilan.
 */
export function portionToServoMs(portionG: number, gramPerDetik = 24.04): number {
  if (portionG <= 0) return 0;
  return Math.round((portionG / gramPerDetik) * 1000);
}
