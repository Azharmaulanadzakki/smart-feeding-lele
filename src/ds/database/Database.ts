import type {
  AgregatPeternakan,
  Area,
  Farm,
  FarmMember,
  FeedTransaction,
  Feeder,
  JadwalLengkap,
  Peran,
  Pond,
  Schedule,
} from '../../lib/types';

/**
 * Struktur data ketujuh: database multi-pengguna.
 *
 * Berkas ini memuat logika yang bisa diuji tanpa jaringan:
 *  - matriks hak akses per peran (padanan policy Row Level Security),
 *  - penggabungan tabel (relational query) jadwal + kolam + area + feeder,
 *  - satu agregasi per peternakan.
 *
 * Implementasi nyatanya ada di supabase/schema.sql. Matriks di sini harus
 * dijaga tetap sama dengan policy di berkas SQL tersebut.
 */

export type Aksi = 'select' | 'insert' | 'update' | 'delete';

export type Tabel =
  | 'farms'
  | 'farm_members'
  | 'areas'
  | 'ponds'
  | 'feeders'
  | 'schedules'
  | 'feed_stock'
  | 'feed_transactions'
  | 'device_commands'
  | 'config_history';

/** Galat yang meniru penolakan policy RLS PostgreSQL (SQLSTATE 42501). */
export class RlsError extends Error {
  readonly code = '42501';
  readonly tabel: Tabel;
  readonly aksi: Aksi;
  readonly peran: Peran;

  constructor(tabel: Tabel, aksi: Aksi, peran: Peran) {
    super(
      `new row violates row-level security policy for table "${tabel}" ` +
        `(peran "${peran}" tidak diizinkan ${aksi})`,
    );
    this.name = 'RlsError';
    this.tabel = tabel;
    this.aksi = aksi;
    this.peran = peran;
  }
}

const SEMUA: Aksi[] = ['select', 'insert', 'update', 'delete'];
const BACA_SAJA: Aksi[] = ['select'];
const OPERASIONAL: Aksi[] = ['select', 'insert', 'update'];

/**
 * Matriks hak akses. Ringkasnya:
 *  - viewer   : hanya membaca.
 *  - operator : membaca + menulis data operasional (jadwal, stok, transaksi, perintah).
 *  - admin    : semua operasi, termasuk menghapus jadwal dan mengelola anggota.
 */
export const MATRIKS_AKSES: Record<Peran, Record<Tabel, Aksi[]>> = {
  viewer: {
    farms: BACA_SAJA,
    farm_members: BACA_SAJA,
    areas: BACA_SAJA,
    ponds: BACA_SAJA,
    feeders: BACA_SAJA,
    schedules: BACA_SAJA,
    feed_stock: BACA_SAJA,
    feed_transactions: BACA_SAJA,
    device_commands: BACA_SAJA,
    config_history: BACA_SAJA,
  },
  operator: {
    farms: BACA_SAJA,
    farm_members: BACA_SAJA,
    // Sesuai policy SQL: operator boleh mengelola master data operasional.
    areas: SEMUA,
    ponds: SEMUA,
    feeders: SEMUA,
    schedules: OPERASIONAL,
    // Termasuk hapus: sesuai policy feed_stock pada schema.sql.
    feed_stock: SEMUA,
    feed_transactions: ['select', 'insert'],
    device_commands: OPERASIONAL,
    config_history: ['select', 'insert'],
  },
  admin: {
    farms: SEMUA,
    farm_members: SEMUA,
    areas: SEMUA,
    ponds: SEMUA,
    feeders: SEMUA,
    schedules: SEMUA,
    feed_stock: SEMUA,
    feed_transactions: SEMUA,
    device_commands: SEMUA,
    config_history: SEMUA,
  },
};

export function boleh(peran: Peran, tabel: Tabel, aksi: Aksi): boolean {
  return MATRIKS_AKSES[peran][tabel].includes(aksi);
}

/** Lempar RlsError bila peran tidak berhak — dipakai lapisan data sebelum menulis. */
export function assertBoleh(peran: Peran, tabel: Tabel, aksi: Aksi): void {
  if (!boleh(peran, tabel, aksi)) {
    throw new RlsError(tabel, aksi, peran);
  }
}

/**
 * Relational query: gabungkan schedules + ponds + areas + feeders menjadi satu
 * baris datar per jadwal. Padanan SQL-nya ada di supabase/schema.sql
 * (view v_jadwal_lengkap).
 */
export function relationalQuery(
  schedules: Schedule[],
  ponds: Pond[],
  areas: Area[],
  feeders: Feeder[],
): JadwalLengkap[] {
  const petaKolam = new Map(ponds.map((p) => [p.id, p]));
  const petaArea = new Map(areas.map((a) => [a.id, a]));
  const petaFeeder = new Map(feeders.map((f) => [f.id, f]));

  return schedules.map((s) => {
    const kolam = petaKolam.get(s.pond_id);
    const area = kolam?.area_id ? petaArea.get(kolam.area_id) : undefined;
    const feeder = petaFeeder.get(s.feeder_id);
    return {
      schedule_id: s.id,
      waktu: s.waktu,
      takaran_g: s.takaran_g,
      aktif: s.aktif,
      pond_id: s.pond_id,
      pond_nama: kolam?.nama ?? '(kolam terhapus)',
      area_nama: area?.nama ?? '(area terhapus)',
      feeder_nama: feeder?.nama ?? '(feeder terhapus)',
      device_key: feeder?.device_key ?? '-',
    };
  });
}

/**
 * Satu agregasi per peternakan: jumlah kolam, feeder, jadwal aktif, total pakan
 * tercatat, rata-rata galat takaran, dan waktu transaksi terakhir.
 */
export function agregatPeternakan(
  farm: Farm,
  ponds: Pond[],
  feeders: Feeder[],
  schedules: Schedule[],
  transaksi: FeedTransaction[],
): AgregatPeternakan {
  const totalPakan = transaksi.reduce((jumlah, t) => jumlah + t.measured_g, 0);
  const rataGalat =
    transaksi.length === 0
      ? 0
      : transaksi.reduce((jumlah, t) => jumlah + t.error_pct, 0) / transaksi.length;
  const terakhir = transaksi
    .map((t) => t.executed_at)
    .sort((a, b) => (a < b ? 1 : a > b ? -1 : 0))[0] ?? null;

  return {
    farm_id: farm.id,
    farm_nama: farm.nama,
    jumlah_kolam: ponds.filter((p) => p.farm_id === farm.id).length,
    jumlah_feeder: feeders.filter((f) => f.farm_id === farm.id).length,
    jumlah_jadwal_aktif: schedules.filter((s) => s.farm_id === farm.id && s.aktif).length,
    total_pakan_g: Math.round(totalPakan * 10) / 10,
    rata_galat_persen: Math.round(rataGalat * 100) / 100,
    transaksi_terakhir: terakhir,
  };
}

/** Cek keanggotaan: apakah pengguna terdaftar pada peternakan tersebut. */
export function peranPadaFarm(members: FarmMember[], userId: string, farmId: string): Peran | null {
  const baris = members.find((m) => m.user_id === userId && m.farm_id === farmId);
  return baris ? baris.peran : null;
}
