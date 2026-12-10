import type { Repo } from './db/repo';
import type { DeviceCommand, Schedule } from './types';

/**
 * Penjadwal.
 *
 * Tugasnya satu: membandingkan jam perangkat dengan jam pada tabel schedules,
 * lalu memasukkan perintah ke antrean ketika waktunya tiba. Perintah itu
 * kemudian diambil perangkat virtual dan dijalankan.
 *
 * Aturan yang dipakai:
 *  - hanya jadwal berstatus aktif;
 *  - satu jadwal menghasilkan paling banyak satu perintah per hari;
 *  - toleransi keterlambatan 30 menit. Bila aplikasi baru dibuka pukul 09.00
 *    untuk jadwal 06.00, pakan TIDAK diberikan terlambat 3 jam — jadwal dicatat
 *    sebagai terlewat. Ini mencegah pemberian pakan di luar kebiasaan kolam.
 */

export const BATAS_TELAT_MENIT = 30;

export interface JadwalTerlewat {
  schedule: Schedule;
  menitTerlambat: number;
}

export interface HasilPeriksa {
  dibuat: DeviceCommand[];
  terlewat: JadwalTerlewat[];
}

/** Tanggal lokal dalam bentuk YYYY-MM-DD (bukan UTC). */
export function tanggalLokal(d: Date): string {
  const tahun = d.getFullYear();
  const bulan = String(d.getMonth() + 1).padStart(2, '0');
  const hari = String(d.getDate()).padStart(2, '0');
  return `${tahun}-${bulan}-${hari}`;
}

export function menitDariJam(jam: string): number {
  const [h, m] = jam.split(':');
  return Number(h) * 60 + Number(m ?? 0);
}

export function menitSekarang(d: Date): number {
  return d.getHours() * 60 + d.getMinutes();
}

/**
 * Periksa seluruh jadwal satu peternakan pada waktu tertentu.
 * `sekarang` dapat diisi pada unit test agar hasilnya tidak bergantung jam asli.
 */
export async function periksaJadwal(
  repo: Repo,
  farmId: string,
  sekarang: Date = new Date(),
): Promise<HasilPeriksa> {
  const hasil: HasilPeriksa = { dibuat: [], terlewat: [] };

  const [jadwal, perintah] = await Promise.all([
    repo.listSchedules(farmId),
    repo.listCommands(farmId, 200),
  ]);

  const hari = tanggalLokal(sekarang);
  const sekarangMenit = menitSekarang(sekarang);

  for (const s of jadwal) {
    if (!s.aktif) continue;

    const due = menitDariJam(s.waktu);
    if (sekarangMenit < due) continue; // belum waktunya

    const terlambat = sekarangMenit - due;
    if (terlambat > BATAS_TELAT_MENIT) {
      // Sudah lewat jendela toleransi dan belum pernah dijalankan hari ini.
      const sudah = perintah.some((c) => c.schedule_id === s.id && c.run_date === hari);
      if (!sudah) hasil.terlewat.push({ schedule: s, menitTerlambat: terlambat });
      continue;
    }

    const sudah = perintah.some((c) => c.schedule_id === s.id && c.run_date === hari);
    if (sudah) continue;

    try {
      const baru = await repo.enqueueCommand({
        farm_id: farmId,
        feeder_id: s.feeder_id,
        pond_id: s.pond_id,
        portion_g: s.takaran_g,
        sumber: 'jadwal',
        schedule_id: s.id,
        run_date: hari,
      });
      hasil.dibuat.push(baru);
    } catch (e) {
      // Kode 23505 = perintah untuk jadwal ini sudah ada (mis. tab lain lebih dulu).
      const kode = (e as { code?: string }).code;
      if (kode !== '23505') throw e;
    }
  }

  return hasil;
}

/** Jeda pemeriksaan jadwal, milidetik. */
export const JEDA_JADWAL_MS = 30_000;
