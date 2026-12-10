import { portionErrorPct, stockPercent } from './formulas';

/**
 * Simulator perangkat ESP32 di dalam web.
 *
 * Dipakai sebagai pengganti perangkat Wokwi ketika lingkungan tidak dapat
 * menjangkau server HTTPS publik. Simulator memakai antrean, tabel, dan rumus
 * yang sama dengan alur sesungguhnya sehingga uji ujung ke ujung tetap sah
 * dilakukan di peramban.
 *
 * Semua hasil bersifat deterministik untuk seed yang sama, supaya angka pada
 * halaman /pengujian dapat diulang dan dicatat ke naskah.
 */

export interface OpsiSimulasi {
  /** Seed PRNG; seed sama menghasilkan angka sama. */
  seed?: number;
  /** Galat takaran maksimum, persen (dua arah). */
  galatMaksPersen?: number;
  /** Paksa perangkat gagal (mis. untuk menguji retry). */
  gagal?: boolean;
  /** Laju alir pakan pada servo, gram per detik. */
  lajuGramPerDetik?: number;
  /** Jarak terbaca sensor sebelum pemberian, cm. */
  jarakAwalCm?: number;
  /** H — jarak sensor ke dasar wadah saat kosong, cm. */
  tinggiWadahCm?: number;
  /** Kapasitas wadah dalam gram, dipakai memperbarui jarak setelah pemberian. */
  kapasitasWadahG?: number;
}

export interface HasilPemberian {
  target_g: number;
  measured_g: number;
  error_pct: number;
  delay_s: number;
  durasi_servo_s: number;
  jarak_cm: number;
  persen: number;
  status: 'done' | 'failed';
  pesan: string | null;
}

const DEFAULT = {
  seed: 20261209,
  galatMaksPersen: 3,
  lajuGramPerDetik: 24.04,
  jarakAwalCm: 12.4,
  tinggiWadahCm: 60,
  kapasitasWadahG: 2000,
} as const;

/** PRNG kecil (mulberry32) — deterministik dan cukup untuk simulasi. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function bulat(n: number, desimal: number): number {
  const f = 10 ** desimal;
  return Math.round(n * f) / f;
}

/**
 * Satu siklus pemberian pakan: servo membuka selama durasi tertentu, load cell
 * membaca berat, sensor ultrasonik memperbarui jarak permukaan pakan.
 */
export function simulasiPemberian(targetG: number, opsi: OpsiSimulasi = {}): HasilPemberian {
  if (!Number.isFinite(targetG) || targetG <= 0) {
    throw new RangeError('Takaran target harus bilangan positif.');
  }

  const o = { ...DEFAULT, ...opsi };
  const acak = mulberry32(o.seed);
  const laju = o.lajuGramPerDetik > 0 ? o.lajuGramPerDetik : DEFAULT.lajuGramPerDetik;
  const durasiServo = targetG / laju;

  if (o.gagal) {
    return {
      target_g: targetG,
      measured_g: 0,
      error_pct: 100,
      delay_s: 15,
      durasi_servo_s: bulat(durasiServo, 2),
      jarak_cm: o.jarakAwalCm,
      persen: stockPercent(o.tinggiWadahCm, o.jarakAwalCm),
      status: 'failed',
      pesan: 'Timeout 15 s: perangkat tidak mengirim status selesai',
    };
  }

  // Galat dua arah dalam rentang +-galatMaksPersen.
  const faktor = (acak() * 2 - 1) * (o.galatMaksPersen / 100);
  const measured = bulat(targetG * (1 + faktor), 1);
  const delay = bulat(0.8 + acak() * 3.2, 1);

  // Pakan yang keluar menurunkan permukaan: jarak bertambah sebanding massa.
  const kenaikanJarak = (measured / o.kapasitasWadahG) * o.tinggiWadahCm;
  const jarakBaru = bulat(Math.min(o.tinggiWadahCm, o.jarakAwalCm + kenaikanJarak), 2);

  return {
    target_g: targetG,
    measured_g: measured,
    error_pct: portionErrorPct(measured, targetG),
    delay_s: delay,
    durasi_servo_s: bulat(durasiServo, 2),
    jarak_cm: jarakBaru,
    persen: stockPercent(o.tinggiWadahCm, jarakBaru),
    status: 'done',
    pesan: null,
  };
}

/** Pembacaan persediaan saja, tanpa pemberian pakan. */
export function simulasiPersediaan(
  jarakCm: number,
  tinggiWadahCm = DEFAULT.tinggiWadahCm,
): { jarak_cm: number; persen: number } {
  return { jarak_cm: jarakCm, persen: stockPercent(tinggiWadahCm, jarakCm) };
}
