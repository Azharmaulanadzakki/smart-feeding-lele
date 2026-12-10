import type {
  Area,
  ConfigHistoryRow,
  DeviceCommand,
  Farm,
  FarmMember,
  FeedStock,
  FeedTransaction,
  Feeder,
  Pengguna,
  Pond,
  Schedule,
} from '../types';

/**
 * Data awal (seed) yang mencerminkan isi supabase/schema.sql.
 * Dipakai dua hal:
 *  1. mode demo lokal (tanpa Supabase) supaya seluruh halaman bisa dicoba;
 *  2. pembanding angka pada halaman /pengujian.
 */

export interface BasisData {
  farms: Farm[];
  farm_members: FarmMember[];
  areas: Area[];
  ponds: Pond[];
  feeders: Feeder[];
  schedules: Schedule[];
  feed_stock: FeedStock[];
  feed_transactions: FeedTransaction[];
  device_commands: DeviceCommand[];
  config_history: ConfigHistoryRow[];
  users: Pengguna[];
}

export const FARM_ID = 'FARM-1';
export const TINGGI_WADAH_CM = 60;

const T = (iso: string) => `${iso}+07:00`;

export function buatSeed(): BasisData {
  const farms: Farm[] = [
    {
      id: FARM_ID,
      nama: 'Tambak Lele Sumber Rejeki',
      lokasi: 'Sleman, DI Yogyakarta',
      created_at: T('2026-11-01T08:00:00'),
    },
  ];

  const farm_members: FarmMember[] = [
    { id: 'MBR-1', farm_id: FARM_ID, user_id: 'USR-ADMIN', email: 'admin@tambak.id', peran: 'admin' },
    { id: 'MBR-2', farm_id: FARM_ID, user_id: 'USR-OPR', email: 'operator@tambak.id', peran: 'operator' },
    { id: 'MBR-3', farm_id: FARM_ID, user_id: 'USR-VIEW', email: 'viewer@tambak.id', peran: 'viewer' },
  ];

  const areas: Area[] = [
    { id: 'AREA-U', farm_id: FARM_ID, nama: 'Area Utara', kode: 'U' },
    { id: 'AREA-S', farm_id: FARM_ID, nama: 'Area Selatan', kode: 'S' },
  ];

  const ponds: Pond[] = [
    { id: 'POND-1', farm_id: FARM_ID, area_id: 'AREA-U', nama: 'Kolam A1', jumlah_ikan: 3200 },
    { id: 'POND-2', farm_id: FARM_ID, area_id: 'AREA-U', nama: 'Kolam A2', jumlah_ikan: 2800 },
    { id: 'POND-3', farm_id: FARM_ID, area_id: 'AREA-U', nama: 'Kolam A3', jumlah_ikan: 3500 },
    { id: 'POND-4', farm_id: FARM_ID, area_id: 'AREA-S', nama: 'Kolam B1', jumlah_ikan: 3000 },
    { id: 'POND-5', farm_id: FARM_ID, area_id: 'AREA-S', nama: 'Kolam B2', jumlah_ikan: 2600 },
    { id: 'POND-6', farm_id: FARM_ID, area_id: 'AREA-S', nama: 'Kolam B3', jumlah_ikan: 2200 },
  ];

  const feeders: Feeder[] = ponds.map((p, i) => ({
    id: `FEED-${i + 1}`,
    farm_id: FARM_ID,
    pond_id: p.id,
    nama: `Feeder ${p.nama.split(' ')[1]}`,
    device_key: `esp32-${String(i + 1).padStart(2, '0')}`,
  }));

  const schedules: Schedule[] = [
    { id: 'SCH-001', farm_id: FARM_ID, pond_id: 'POND-1', feeder_id: 'FEED-1', waktu: '06:00', takaran_g: 250, aktif: true },
    { id: 'SCH-002', farm_id: FARM_ID, pond_id: 'POND-2', feeder_id: 'FEED-2', waktu: '06:00', takaran_g: 220, aktif: true },
    { id: 'SCH-003', farm_id: FARM_ID, pond_id: 'POND-3', feeder_id: 'FEED-3', waktu: '12:00', takaran_g: 300, aktif: true },
    { id: 'SCH-004', farm_id: FARM_ID, pond_id: 'POND-4', feeder_id: 'FEED-4', waktu: '12:00', takaran_g: 280, aktif: true },
    { id: 'SCH-005', farm_id: FARM_ID, pond_id: 'POND-5', feeder_id: 'FEED-5', waktu: '17:00', takaran_g: 240, aktif: true },
    { id: 'SCH-006', farm_id: FARM_ID, pond_id: 'POND-6', feeder_id: 'FEED-6', waktu: '17:00', takaran_g: 200, aktif: false },
    { id: 'SCH-007', farm_id: FARM_ID, pond_id: 'POND-1', feeder_id: 'FEED-1', waktu: '17:00', takaran_g: 250, aktif: true },
  ];

  // d = jarak terbaca (cm); H = 60 cm. Persen dihitung ulang oleh repo saat baca.
  const jarak: number[] = [12.4, 27.8, 41.2, 55.6, 8.1, 33.5];
  const feed_stock: FeedStock[] = feeders.map((f, i) => {
    const d = jarak[i] ?? 30;
    return {
      id: `STK-${i + 1}`,
      feeder_id: f.id,
      tinggi_wadah_cm: TINGGI_WADAH_CM,
      jarak_cm: d,
      persen: Math.round(((TINGGI_WADAH_CM - d) / TINGGI_WADAH_CM) * 10000) / 100,
      updated_at: T('2026-12-09T05:30:00'),
    };
  });

  const feed_transactions: FeedTransaction[] = [
    { id: 'TRX-001', farm_id: FARM_ID, pond_id: 'POND-1', feeder_id: 'FEED-1', scheduled_g: 250, measured_g: 247.5, error_pct: 1, delay_s: 1.2, executed_at: T('2026-12-09T06:00:01') },
    { id: 'TRX-002', farm_id: FARM_ID, pond_id: 'POND-2', feeder_id: 'FEED-2', scheduled_g: 220, measured_g: 221.8, error_pct: 0.82, delay_s: 2.4, executed_at: T('2026-12-09T06:00:04') },
    { id: 'TRX-003', farm_id: FARM_ID, pond_id: 'POND-3', feeder_id: 'FEED-3', scheduled_g: 300, measured_g: 296.1, error_pct: 1.3, delay_s: 1.8, executed_at: T('2026-12-08T12:00:02') },
    { id: 'TRX-004', farm_id: FARM_ID, pond_id: 'POND-4', feeder_id: 'FEED-4', scheduled_g: 280, measured_g: 283.4, error_pct: 1.21, delay_s: 3.1, executed_at: T('2026-12-08T12:00:05') },
    { id: 'TRX-005', farm_id: FARM_ID, pond_id: 'POND-5', feeder_id: 'FEED-5', scheduled_g: 240, measured_g: 236.9, error_pct: 1.29, delay_s: 1.5, executed_at: T('2026-12-07T17:00:01') },
    { id: 'TRX-006', farm_id: FARM_ID, pond_id: 'POND-1', feeder_id: 'FEED-1', scheduled_g: 250, measured_g: 249.2, error_pct: 0.32, delay_s: 0.9, executed_at: T('2026-12-07T17:00:02') },
    { id: 'TRX-007', farm_id: FARM_ID, pond_id: 'POND-6', feeder_id: 'FEED-6', scheduled_g: 200, measured_g: 198.4, error_pct: 0.8, delay_s: 2, executed_at: T('2026-12-06T17:00:03') },
    { id: 'TRX-008', farm_id: FARM_ID, pond_id: 'POND-2', feeder_id: 'FEED-2', scheduled_g: 220, measured_g: 224.6, error_pct: 2.09, delay_s: 4.2, executed_at: T('2026-12-06T06:00:06') },
  ];

  const device_commands: DeviceCommand[] = [
    {
      id: 'CMD-001',
      farm_id: FARM_ID,
      feeder_id: 'FEED-1',
      pond_id: 'POND-1',
      portion_g: 250,
      status: 'done',
      sumber: 'jadwal',
      schedule_id: null,
      run_date: null,
      attempts: 1,
      created_at: T('2026-12-09T05:59:58'),
      sent_at: T('2026-12-09T06:00:00'),
      finished_at: T('2026-12-09T06:00:01'),
      pesan: null,
    },
    {
      id: 'CMD-002',
      farm_id: FARM_ID,
      feeder_id: 'FEED-2',
      pond_id: 'POND-2',
      portion_g: 220,
      status: 'done',
      sumber: 'jadwal',
      schedule_id: null,
      run_date: null,
      attempts: 1,
      created_at: T('2026-12-09T05:59:58'),
      sent_at: T('2026-12-09T06:00:02'),
      finished_at: T('2026-12-09T06:00:04'),
      pesan: null,
    },
    {
      id: 'CMD-003',
      farm_id: FARM_ID,
      feeder_id: 'FEED-3',
      pond_id: 'POND-3',
      portion_g: 300,
      status: 'failed',
      sumber: 'manual',
      schedule_id: null,
      run_date: null,
      attempts: 3,
      created_at: T('2026-12-09T09:14:00'),
      sent_at: T('2026-12-09T09:14:01'),
      finished_at: T('2026-12-09T09:14:36'),
      pesan: 'Timeout 15 s pada percobaan ke-3',
    },
  ];

  const config_history: ConfigHistoryRow[] = [];

  // Hash bcrypt (cost 10) untuk kata sandi demo. Kata sandi asli tidak disimpan.
  const users: Pengguna[] = [
    {
      id: 'USR-ADMIN',
      email: 'admin@tambak.id',
      nama: 'Siti Nurhaliza',
      password_hash: '$2b$10$85baKX069warCUaUvUUKb..Q7wTZbCdS8JXPDia9I/Ck63ttW7nJK',
    },
    {
      id: 'USR-OPR',
      email: 'operator@tambak.id',
      nama: 'Budi Santoso',
      password_hash: '$2b$10$6/kVY6fSCNGlOWZVXbpLSuuzfdRUTvTJz.pQ7xWwz92S9nQQd.rr.',
    },
    {
      id: 'USR-VIEW',
      email: 'viewer@tambak.id',
      nama: 'Rina Kartika',
      password_hash: '$2b$10$vz754kH9VLHNyFMDcOrozus1JSpNwWRkB00Wzl6Sm3HIfa80yugYm',
    },
  ];

  return {
    farms,
    farm_members,
    areas,
    ponds,
    feeders,
    schedules,
    feed_stock,
    feed_transactions,
    device_commands,
    config_history,
    users,
  };
}
