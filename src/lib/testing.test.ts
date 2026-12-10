import { beforeAll, describe, expect, it } from 'vitest';
import { repo } from './db';
import { buatSkenario } from './testing';

/**
 * Uji skenario yang dipakai halaman /pengujian. Semua skenario harus lulus pada
 * mode demo dengan peran operator — bila tidak, halaman pengujian akan
 * menampilkan kegagalan yang tidak diharapkan.
 */
describe('Skenario pengujian Tabel 3 dan Tabel 4', () => {
  beforeAll(async () => {
    localStorage.clear();
    await repo.resetDemo();
    await repo.signIn('operator@tambak.id', 'operator123');
  });

  it('menyediakan 13 skenario (6 perangkat + 7 struktur data)', () => {
    const semua = buatSkenario(repo, 'FARM-1');
    expect(semua).toHaveLength(13);
    expect(semua.filter((s) => s.kelompok === 'Tabel 3')).toHaveLength(6);
    expect(semua.filter((s) => s.kelompok === 'Tabel 4')).toHaveLength(7);
  });

  it('seluruh skenario lulus dengan 3 ulangan', async () => {
    const semua = buatSkenario(repo, 'FARM-1');
    const gagal: string[] = [];

    for (const s of semua) {
      const hasil = await s.jalankan(3);
      if (!hasil.lulus) gagal.push(`${s.id}: ${hasil.aktual}`);
    }

    expect(gagal).toEqual([]);
  });

  it('skenario galat takaran melaporkan metrik di bawah toleransi', async () => {
    const skenario = buatSkenario(repo, 'FARM-1').find((s) => s.id === 'T3-4');
    expect(skenario).toBeDefined();
    const hasil = await skenario!.jalankan(5);
    expect(hasil.lulus).toBe(true);
    expect(hasil.metrik['galat_takaran_pct']).toBeLessThanOrEqual(3);
  });

  it('skenario graph mencocokkan hitungan manual 151 m', async () => {
    const skenario = buatSkenario(repo, 'FARM-1').find((s) => s.id === 'T4-6');
    const hasil = await skenario!.jalankan(1);
    expect(hasil.lulus).toBe(true);
    expect(hasil.metrik['jarak_m']).toBe(151);
  });
});
