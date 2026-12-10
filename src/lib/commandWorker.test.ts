import { describe, expect, it, vi } from 'vitest';
import { WorkerPerintah, KONFIGURASI_WORKER } from './commandWorker';
import type { Repo } from './db/repo';
import type { DeviceCommand } from './types';

/**
 * Repositori palsu: hanya method yang dipakai worker. Ini menjaga unit test
 * tetap cepat dan tidak bergantung pada localStorage atau jaringan.
 */
function repoPalsu(perintah: DeviceCommand[]) {
  const status: Record<string, { status: string; attempts: number; pesan: string | null }> = {};
  const transaksi: unknown[] = [];
  const stok: unknown[] = [];

  const repo = {
    listCommands: vi.fn(async () => perintah),
    setCommandStatus: vi.fn(async (id: string, s: string, t?: { pesan?: string | null; attempts?: number }) => {
      status[id] = { status: s, attempts: t?.attempts ?? 0, pesan: t?.pesan ?? null };
      return { ...perintah.find((p) => p.id === id), status: s } as DeviceCommand;
    }),
    createTransaction: vi.fn(async (input: unknown) => {
      transaksi.push(input);
      return input;
    }),
    updateFeedStock: vi.fn(async () => {
      stok.push(1);
      return {} as never;
    }),
  };

  return { repo: repo as unknown as Repo, status, transaksi, stok, mentah: repo };
}

function perintahUji(id: string, pond: string, gram: number, menit: number): DeviceCommand {
  return {
    id,
    farm_id: 'FARM-1',
    feeder_id: `FEED-${pond.slice(-1)}`,
    pond_id: pond,
    portion_g: gram,
    status: 'queued',
    sumber: 'jadwal',
    schedule_id: null,
    run_date: null,
    attempts: 0,
    created_at: `2026-12-09T0${menit}:00:00+07:00`,
    sent_at: null,
    finished_at: null,
    pesan: null,
  };
}

const tungguInstan = async () => undefined;

describe('WorkerPerintah — Tabel 4 skenario queue', () => {
  it('memproses tiga perintah sesuai urutan masuk', async () => {
    const { repo, status, transaksi } = repoPalsu([
      perintahUji('CMD-1', 'POND-1', 250, 6),
      perintahUji('CMD-2', 'POND-2', 220, 7),
      perintahUji('CMD-3', 'POND-4', 280, 8),
    ]);

    const worker = new WorkerPerintah({ repo, tunggu: tungguInstan, seed: 1 });
    const jumlah = await worker.isiDariDatabase('FARM-1');
    expect(jumlah).toBe(3);

    const hasil = await worker.jalankanSemua();

    expect(hasil.map((h) => h.perintah.id)).toEqual(['CMD-1', 'CMD-2', 'CMD-3']);
    expect(hasil.every((h) => h.status === 'done')).toBe(true);
    expect(status['CMD-1']?.status).toBe('done');
    expect(status['CMD-3']?.status).toBe('done');
    expect(transaksi).toHaveLength(3);
    expect(worker.lihatAntrean()).toHaveLength(0);
  });

  it('mengembalikan null bila antrean kosong', async () => {
    const { repo } = repoPalsu([]);
    const worker = new WorkerPerintah({ repo, tunggu: tungguInstan });
    expect(await worker.jalankanSatu()).toBeNull();
  });

  it('hanya memuat perintah berstatus queued', async () => {
    const selesai = { ...perintahUji('CMD-9', 'POND-1', 100, 5), status: 'done' as const };
    const { repo } = repoPalsu([selesai, perintahUji('CMD-2', 'POND-2', 220, 7)]);
    const worker = new WorkerPerintah({ repo, tunggu: tungguInstan });
    expect(await worker.isiDariDatabase('FARM-1')).toBe(1);
    expect(worker.lihatAntrean()[0]?.id).toBe('CMD-2');
  });
});

describe('WorkerPerintah — timeout dan retry', () => {
  it('mengulang sampai batas lalu menandai failed', async () => {
    const { repo, status, transaksi } = repoPalsu([perintahUji('CMD-1', 'POND-3', 300, 9)]);
    const kejadian: string[] = [];

    const worker = new WorkerPerintah({
      repo,
      tunggu: tungguInstan,
      paksaGagal: true,
      catat: (k) => kejadian.push(k.tahap),
    });
    worker.masukkan(perintahUji('CMD-1', 'POND-3', 300, 9));
    const hasil = await worker.jalankanSatu();

    expect(hasil?.status).toBe('failed');
    expect(hasil?.percobaan).toBe(KONFIGURASI_WORKER.maxRetry + 1);
    expect(status['CMD-1']?.status).toBe('failed');
    expect(status['CMD-1']?.attempts).toBe(3);
    expect(transaksi).toHaveLength(0);
    expect(kejadian.filter((k) => k === 'ulang')).toHaveLength(2);
    expect(kejadian.at(-1)).toBe('gagal');
  });

  it('berhasil pada percobaan pertama tidak menulis transaksi ganda', async () => {
    const { repo, transaksi } = repoPalsu([perintahUji('CMD-1', 'POND-1', 250, 6)]);
    const worker = new WorkerPerintah({ repo, tunggu: tungguInstan });
    worker.masukkan(perintahUji('CMD-1', 'POND-1', 250, 6));
    const hasil = await worker.jalankanSatu();
    expect(hasil?.percobaan).toBe(1);
    expect(transaksi).toHaveLength(1);
  });
});
