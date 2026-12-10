import { describe, expect, it } from 'vitest';
import {
  agregatPeternakan,
  assertBoleh,
  boleh,
  MATRIKS_AKSES,
  peranPadaFarm,
  relationalQuery,
  RlsError,
} from './Database';
import { buatSeed } from '../../lib/db/seed';
import type { FarmMember } from '../../lib/types';

const seed = buatSeed();

describe('Matriks hak akses (padanan RLS)', () => {
  it('viewer hanya boleh membaca', () => {
    expect(boleh('viewer', 'schedules', 'select')).toBe(true);
    expect(boleh('viewer', 'schedules', 'insert')).toBe(false);
    expect(boleh('viewer', 'feed_stock', 'update')).toBe(false);
    expect(boleh('viewer', 'device_commands', 'insert')).toBe(false);
  });

  it('operator boleh menulis data operasional', () => {
    expect(boleh('operator', 'schedules', 'insert')).toBe(true);
    expect(boleh('operator', 'schedules', 'update')).toBe(true);
    expect(boleh('operator', 'feed_stock', 'update')).toBe(true);
    expect(boleh('operator', 'device_commands', 'update')).toBe(true);
    expect(boleh('operator', 'feed_transactions', 'insert')).toBe(true);
  });

  it('operator tidak boleh menghapus jadwal atau mengelola anggota', () => {
    expect(boleh('operator', 'schedules', 'delete')).toBe(false);
    expect(boleh('operator', 'farm_members', 'insert')).toBe(false);
  });

  it('admin boleh semua operasi', () => {
    expect(boleh('admin', 'schedules', 'delete')).toBe(true);
    expect(boleh('admin', 'farm_members', 'update')).toBe(true);
    expect(boleh('admin', 'farms', 'delete')).toBe(true);
  });

  it('setiap peran punya entri untuk setiap tabel', () => {
    for (const peran of ['admin', 'operator', 'viewer'] as const) {
      expect(Object.keys(MATRIKS_AKSES[peran])).toHaveLength(10);
    }
  });

  it('assertBoleh melempar RlsError dengan kode 42501', () => {
    try {
      assertBoleh('viewer', 'schedules', 'insert');
      throw new Error('seharusnya melempar');
    } catch (e) {
      expect(e).toBeInstanceOf(RlsError);
      const galat = e as RlsError;
      expect(galat.code).toBe('42501');
      expect(galat.message).toContain('row-level security policy');
      expect(galat.message).toContain('schedules');
      expect(galat.tabel).toBe('schedules');
      expect(galat.aksi).toBe('insert');
      expect(galat.peran).toBe('viewer');
    }
  });

  it('assertBoleh tidak melempar bila diizinkan', () => {
    expect(() => assertBoleh('admin', 'schedules', 'delete')).not.toThrow();
  });
});

describe('relationalQuery — gabungan jadwal + kolam + area + feeder', () => {
  it('menggabungkan empat tabel menjadi satu baris datar', () => {
    const hasil = relationalQuery(seed.schedules, seed.ponds, seed.areas, seed.feeders);
    expect(hasil).toHaveLength(seed.schedules.length);

    const pertama = hasil.find((r) => r.schedule_id === 'SCH-001');
    expect(pertama).toMatchObject({
      waktu: '06:00',
      takaran_g: 250,
      aktif: true,
      pond_nama: 'Kolam A1',
      area_nama: 'Area Utara',
      feeder_nama: 'Feeder A1',
      device_key: 'esp32-01',
    });
  });

  it('memberi penanda bila relasi hilang', () => {
    const hasil = relationalQuery(
      seed.schedules,
      seed.ponds.filter((p) => p.id !== 'POND-1'),
      seed.areas,
      seed.feeders,
    );
    const baris = hasil.find((r) => r.schedule_id === 'SCH-001');
    expect(baris?.pond_nama).toBe('(kolam terhapus)');
    expect(baris?.area_nama).toBe('(area terhapus)');
  });
});

describe('agregatPeternakan', () => {
  it('menghitung jumlah kolam, feeder, jadwal aktif, dan total pakan', () => {
    const agregat = agregatPeternakan(
      seed.farms[0]!,
      seed.ponds,
      seed.feeders,
      seed.schedules,
      seed.feed_transactions,
    );

    expect(agregat.jumlah_kolam).toBe(6);
    expect(agregat.jumlah_feeder).toBe(6);
    expect(agregat.jumlah_jadwal_aktif).toBe(6);
    expect(agregat.total_pakan_g).toBeGreaterThan(0);
    expect(agregat.rata_galat_persen).toBeGreaterThan(0);
    expect(agregat.transaksi_terakhir).not.toBeNull();
  });

  it('menghasilkan nol untuk peternakan tanpa transaksi', () => {
    const agregat = agregatPeternakan(seed.farms[0]!, seed.ponds, seed.feeders, seed.schedules, []);
    expect(agregat.total_pakan_g).toBe(0);
    expect(agregat.rata_galat_persen).toBe(0);
    expect(agregat.transaksi_terakhir).toBeNull();
  });

  it('total pakan sama dengan jumlah measured_g transaksi', () => {
    const manual = seed.feed_transactions.reduce((n, t) => n + t.measured_g, 0);
    const agregat = agregatPeternakan(
      seed.farms[0]!,
      seed.ponds,
      seed.feeders,
      seed.schedules,
      seed.feed_transactions,
    );
    expect(agregat.total_pakan_g).toBe(Math.round(manual * 10) / 10);
  });
});

describe('peranPadaFarm', () => {
  it('mengembalikan peran pengguna pada peternakan', () => {
    const anggota: FarmMember[] = seed.farm_members;
    expect(peranPadaFarm(anggota, 'USR-ADMIN', 'FARM-1')).toBe('admin');
    expect(peranPadaFarm(anggota, 'USR-VIEW', 'FARM-1')).toBe('viewer');
  });

  it('mengembalikan null bila bukan anggota', () => {
    expect(peranPadaFarm(seed.farm_members, 'USR-XXX', 'FARM-1')).toBeNull();
    expect(peranPadaFarm(seed.farm_members, 'USR-ADMIN', 'FARM-9')).toBeNull();
  });
});
