import { beforeEach, describe, expect, it } from 'vitest';
import { LocalRepo } from './localRepo';

/**
 * CRUD master data dari aplikasi: area, kolam, feeder, persediaan, dan
 * identitas peternakan. Semua harus dapat dilakukan tanpa SQL Editor.
 */
describe('master data lewat repositori', () => {
  let repo: LocalRepo;

  beforeEach(async () => {
    localStorage.clear();
    repo = new LocalRepo();
    await repo.resetDemo();
    await repo.signIn('operator@tambak.id', 'operator123');
  });

  it('menambah area, kolam, dan feeder lalu membacanya kembali', async () => {
    const area = await repo.createArea({ farm_id: 'FARM-1', nama: 'Area Timur', kode: 'T' });
    expect(area.kode).toBe('T');

    const kolam = await repo.createPond({
      farm_id: 'FARM-1',
      area_id: area.id,
      nama: 'Kolam T1',
      jumlah_ikan: 1500,
    });
    expect(kolam.area_id).toBe(area.id);

    const feeder = await repo.createFeeder({
      farm_id: 'FARM-1',
      pond_id: kolam.id,
      nama: 'Feeder T1',
      device_key: 'esp32-t1',
    });

    const daftarKolam = await repo.listPonds('FARM-1');
    const daftarFeeder = await repo.listFeeders('FARM-1');
    expect(daftarKolam.some((k) => k.id === kolam.id)).toBe(true);
    expect(daftarFeeder.some((f) => f.id === feeder.id)).toBe(true);
  });

  it('menolak kode area dan kunci perangkat yang sudah dipakai', async () => {
    await expect(repo.createArea({ farm_id: 'FARM-1', nama: 'Ganda', kode: 'U' })).rejects.toThrow(
      /sudah dipakai/,
    );
    await expect(
      repo.createFeeder({
        farm_id: 'FARM-1',
        pond_id: 'POND-1',
        nama: 'Feeder ganda',
        device_key: 'esp32-01',
      }),
    ).rejects.toThrow(/sudah dipakai/);
  });

  it('mengubah nama kolam dan jumlah ikan', async () => {
    const kolam = await repo.updatePond('POND-1', { nama: 'Kolam A1 Baru', jumlah_ikan: 9999 });
    expect(kolam.nama).toBe('Kolam A1 Baru');
    expect(kolam.jumlah_ikan).toBe(9999);
  });

  it('menghapus area tidak menghapus kolam, hanya melepas kaitannya', async () => {
    await repo.deleteArea('AREA-U');
    const kolam = (await repo.listPonds('FARM-1')).find((k) => k.id === 'POND-1');
    expect(kolam).toBeDefined();
    expect(kolam?.area_id).toBeNull();
  });

  it('menghapus kolam ikut membuang feeder, jadwal, dan persediaannya', async () => {
    await repo.deletePond('POND-1');

    expect((await repo.listPonds('FARM-1')).some((k) => k.id === 'POND-1')).toBe(false);
    expect((await repo.listFeeders('FARM-1')).some((f) => f.pond_id === 'POND-1')).toBe(false);
    expect((await repo.listSchedules('FARM-1')).some((s) => s.pond_id === 'POND-1')).toBe(false);
    expect((await repo.listFeedStock('FARM-1')).some((s) => s.feeder_id === 'FEED-1')).toBe(false);
  });

  it('menambah dan menghapus catatan persediaan', async () => {
    await repo.deleteFeedStock('FEED-2');
    expect((await repo.listFeedStock('FARM-1')).some((s) => s.feeder_id === 'FEED-2')).toBe(false);

    const baru = await repo.createFeedStock({
      feeder_id: 'FEED-2',
      tinggi_wadah_cm: 60,
      jarak_cm: 15,
    });
    expect(baru.persen).toBe(75);
  });

  it('menolak catatan persediaan ganda untuk satu feeder', async () => {
    await expect(
      repo.createFeedStock({ feeder_id: 'FEED-1', tinggi_wadah_cm: 60, jarak_cm: 10 }),
    ).rejects.toThrow(/sudah punya catatan/);
  });

  it('mengubah identitas peternakan (khusus admin)', async () => {
    await repo.signIn('admin@tambak.id', 'admin123');
    const farm = await repo.updateFarm('FARM-1', {
      nama: 'Tambak Lele Baru',
      lokasi: 'Bantul, DI Yogyakarta',
    });
    expect(farm.nama).toBe('Tambak Lele Baru');
    expect(farm.lokasi).toBe('Bantul, DI Yogyakarta');
  });

  it('peran viewer tidak dapat menulis master data', async () => {
    await repo.signIn('viewer@tambak.id', 'viewer123');
    await expect(
      repo.createPond({ farm_id: 'FARM-1', area_id: null, nama: 'Kolam X', jumlah_ikan: 100 }),
    ).rejects.toThrow(/row-level security/i);
    await expect(
      repo.createFeeder({ farm_id: 'FARM-1', pond_id: 'POND-1', nama: 'X', device_key: 'x-1' }),
    ).rejects.toThrow(/row-level security/i);
  });
});
