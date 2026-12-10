import { beforeEach, describe, expect, it } from 'vitest';
import { LocalRepo } from './db/localRepo';
import { BATAS_TELAT_MENIT, menitDariJam, periksaJadwal, tanggalLokal } from './penjadwal';

/**
 * Penjadwal membandingkan jam perangkat dengan jam pada tabel schedules.
 * Waktu diinjeksi agar hasil uji tidak bergantung jam asli saat test dijalankan.
 */
describe('penjadwal', () => {
  let repo: LocalRepo;

  /** Membuat Date pada tanggal tetap dengan jam tertentu. */
  const jam = (h: number, m: number) => new Date(2026, 11, 10, h, m, 0, 0);

  beforeEach(async () => {
    localStorage.clear();
    repo = new LocalRepo();
    await repo.resetDemo();
    await repo.signIn('operator@tambak.id', 'operator123');
  });

  it('tidak membuat perintah sebelum waktunya', async () => {
    const hasil = await periksaJadwal(repo, 'FARM-1', jam(5, 30));
    expect(hasil.dibuat).toHaveLength(0);
    expect(hasil.terlewat).toHaveLength(0);
  });

  it('membuat perintah tepat saat jadwal tiba', async () => {
    const hasil = await periksaJadwal(repo, 'FARM-1', jam(6, 0));

    // Seed memiliki dua jadwal aktif pada 06:00.
    expect(hasil.dibuat).toHaveLength(2);
    expect(hasil.dibuat[0]?.sumber).toBe('jadwal');
    expect(hasil.dibuat[0]?.run_date).toBe('2026-12-10');
    expect(hasil.dibuat[0]?.schedule_id).toBeTruthy();
    expect(hasil.dibuat[0]?.status).toBe('queued');
  });

  it('tidak membuat perintah ganda pada hari yang sama', async () => {
    await periksaJadwal(repo, 'FARM-1', jam(6, 0));
    const kedua = await periksaJadwal(repo, 'FARM-1', jam(6, 10));

    expect(kedua.dibuat).toHaveLength(0);
    const semua = await repo.listCommands('FARM-1', 100);
    expect(semua.filter((c) => c.run_date === '2026-12-10')).toHaveLength(2);
  });

  it('menandai terlewat bila melewati batas toleransi', async () => {
    const hasil = await periksaJadwal(repo, 'FARM-1', jam(8, 0));

    expect(hasil.dibuat).toHaveLength(0);
    expect(hasil.terlewat).toHaveLength(2);
    expect(hasil.terlewat[0]?.menitTerlambat).toBeGreaterThan(BATAS_TELAT_MENIT);
  });

  it('masih dijalankan selama di dalam jendela toleransi', async () => {
    const hasil = await periksaJadwal(repo, 'FARM-1', jam(6, BATAS_TELAT_MENIT));
    expect(hasil.dibuat).toHaveLength(2);
  });

  it('mengabaikan jadwal yang tidak aktif', async () => {
    // SCH-006 (17:00) berstatus nonaktif pada seed.
    const hasil = await periksaJadwal(repo, 'FARM-1', jam(17, 1));
    const idJadwal = hasil.dibuat.map((c) => c.schedule_id);
    expect(idJadwal).not.toContain('SCH-006');
  });

  it('tanggal lokal memakai tanggal perangkat, bukan UTC', () => {
    expect(tanggalLokal(new Date(2026, 11, 10, 23, 30))).toBe('2026-12-10');
    expect(menitDariJam('06:00')).toBe(360);
    expect(menitDariJam('17:45')).toBe(1065);
  });
});
