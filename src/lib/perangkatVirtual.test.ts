import { beforeEach, describe, expect, it } from 'vitest';
import { LocalRepo } from './db/localRepo';
import { prosesSatuPerintah } from './perangkatVirtual';

/**
 * Perangkat virtual: perintah yang masuk antrean harus diproses tanpa bantuan
 * perangkat fisik, lalu meninggalkan jejak transaksi dan pembaruan persediaan.
 */
describe('perangkat virtual', () => {
  let repo: LocalRepo;

  beforeEach(async () => {
    localStorage.clear();
    repo = new LocalRepo();
    await repo.resetDemo();
    await repo.signIn('operator@tambak.id', 'operator123');
  });

  it('mengembalikan null bila antrean kosong', async () => {
    // Seed hanya berisi perintah done dan failed.
    expect(await prosesSatuPerintah(repo, 'FARM-1')).toBeNull();
  });

  it('memproses perintah menjadi transaksi dan status done', async () => {
    const sebelum = await repo.listTransactions('FARM-1', 500);
    const stokSebelum = (await repo.listFeedStock('FARM-1')).find((s) => s.feeder_id === 'FEED-1');

    await repo.enqueueCommand({
      farm_id: 'FARM-1',
      feeder_id: 'FEED-1',
      pond_id: 'POND-1',
      portion_g: 250,
      sumber: 'manual',
    });

    const hasil = await prosesSatuPerintah(repo, 'FARM-1');
    expect(hasil).not.toBeNull();
    expect(hasil?.perintah.portion_g).toBe(250);
    expect(hasil?.hasil.status).toBe('done');
    expect(hasil?.hasil.measured_g).toBeGreaterThan(0);

    const sesudah = await repo.listTransactions('FARM-1', 500);
    expect(sesudah.length).toBe(sebelum.length + 1);
    expect(sesudah[0]?.scheduled_g).toBe(250);

    const perintah = (await repo.listCommands('FARM-1', 50)).find((c) => c.id === hasil?.perintah.id);
    expect(perintah?.status).toBe('done');

    const stokSesudah = (await repo.listFeedStock('FARM-1')).find((s) => s.feeder_id === 'FEED-1');
    expect(stokSesudah?.jarak_cm).toBeGreaterThan(stokSebelum?.jarak_cm ?? 0);
    expect(stokSesudah?.persen).toBeLessThan(stokSebelum?.persen ?? 100);
  });

  it('hanya memproses satu perintah per pemanggilan, terdepan lebih dulu', async () => {
    for (const pond of ['POND-1', 'POND-2']) {
      await repo.enqueueCommand({
        farm_id: 'FARM-1',
        feeder_id: pond === 'POND-1' ? 'FEED-1' : 'FEED-2',
        pond_id: pond,
        portion_g: 200,
        sumber: 'manual',
      });
    }

    const pertama = await prosesSatuPerintah(repo, 'FARM-1');
    const kedua = await prosesSatuPerintah(repo, 'FARM-1');
    const ketiga = await prosesSatuPerintah(repo, 'FARM-1');

    expect(pertama?.perintah.pond_id).toBe('POND-1');
    expect(kedua?.perintah.pond_id).toBe('POND-2');
    expect(ketiga).toBeNull();
  });

  it('klaim bersifat eksklusif: perintah yang sudah diambil tidak dapat diklaim lagi', async () => {
    const dibuat = await repo.enqueueCommand({
      farm_id: 'FARM-1',
      feeder_id: 'FEED-3',
      pond_id: 'POND-3',
      portion_g: 300,
      sumber: 'manual',
    });

    const klaimPertama = await repo.claimCommand(dibuat.id);
    const klaimKedua = await repo.claimCommand(dibuat.id);

    expect(klaimPertama?.status).toBe('sent');
    expect(klaimKedua).toBeNull();
  });

  it('peran viewer tidak dapat menjalankan perintah', async () => {
    await repo.signIn('viewer@tambak.id', 'viewer123');
    await expect(
      repo.enqueueCommand({
        farm_id: 'FARM-1',
        feeder_id: 'FEED-1',
        pond_id: 'POND-1',
        portion_g: 250,
        sumber: 'manual',
      }),
    ).rejects.toThrow(/row-level security/i);
  });
});
