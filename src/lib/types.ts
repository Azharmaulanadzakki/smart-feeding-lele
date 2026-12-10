/**
 * Tipe domain yang dipakai bersama oleh lapisan data, halaman, dan simulator.
 * Nama kolom sengaja mengikuti kolom tabel di supabase/schema.sql agar
 * pemetaan antara frontend dan database tidak perlu penerjemahan tambahan.
 */

export type Peran = 'admin' | 'operator' | 'viewer';

export type TipeNode = 'farm' | 'area' | 'pond' | 'feeder';

export type StatusPerintah = 'queued' | 'sent' | 'done' | 'failed' | 'cancelled';

export type SumberPerintah = 'jadwal' | 'manual';

export interface Farm {
  id: string;
  nama: string;
  lokasi: string;
  created_at: string;
}

export interface FarmMember {
  id: string;
  farm_id: string;
  user_id: string;
  email: string;
  peran: Peran;
}

export interface Area {
  id: string;
  farm_id: string;
  nama: string;
  kode: string;
}

export interface Pond {
  id: string;
  farm_id: string;
  /** Null bila kolam belum ditempatkan pada area mana pun. */
  area_id: string | null;
  nama: string;
  jumlah_ikan: number;
}

export interface Feeder {
  id: string;
  farm_id: string;
  pond_id: string;
  nama: string;
  device_key: string;
}

export interface Schedule {
  id: string;
  farm_id: string;
  pond_id: string;
  feeder_id: string;
  waktu: string; // "HH:MM"
  takaran_g: number;
  aktif: boolean;
}

export interface FeedStock {
  id: string;
  feeder_id: string;
  /** Jarak sensor ke dasar wadah saat kosong, cm. Simbol H pada Persamaan (1). */
  tinggi_wadah_cm: number;
  /** Jarak yang terbaca sensor, cm. Simbol d pada Persamaan (1). */
  jarak_cm: number;
  /** Persentase persediaan hasil Persamaan (1). */
  persen: number;
  updated_at: string;
}

export interface FeedTransaction {
  id: string;
  farm_id: string;
  pond_id: string;
  feeder_id: string;
  scheduled_g: number;
  measured_g: number;
  error_pct: number;
  delay_s: number;
  executed_at: string;
}

export interface DeviceCommand {
  id: string;
  farm_id: string;
  feeder_id: string;
  pond_id: string;
  portion_g: number;
  status: StatusPerintah;
  sumber: SumberPerintah;
  /** Diisi bila perintah berasal dari jadwal; null untuk perintah manual. */
  schedule_id: string | null;
  /** Tanggal lokal (YYYY-MM-DD) saat perintah dijadwalkan; mencegah dobel sehari. */
  run_date: string | null;
  attempts: number;
  created_at: string;
  sent_at: string | null;
  finished_at: string | null;
  pesan: string | null;
}

export interface ConfigHistoryRow {
  id: string;
  farm_id: string;
  user_id: string;
  label: string;
  snapshot: unknown;
  created_at: string;
}

/** Baris hasil relational query: jadwal + kolam + feeder dalam satu baris. */
export interface JadwalLengkap {
  schedule_id: string;
  waktu: string;
  takaran_g: number;
  aktif: boolean;
  pond_id: string;
  pond_nama: string;
  area_nama: string;
  feeder_nama: string;
  device_key: string;
}

/** Baris hasil agregasi per peternakan. */
export interface AgregatPeternakan {
  farm_id: string;
  farm_nama: string;
  jumlah_kolam: number;
  jumlah_feeder: number;
  jumlah_jadwal_aktif: number;
  total_pakan_g: number;
  rata_galat_persen: number;
  transaksi_terakhir: string | null;
}

/** Baris pengguna. Kata sandi hanya disimpan sebagai hash bcrypt. */
export interface Pengguna {
  id: string;
  email: string;
  nama: string;
  password_hash: string;
}

/** Pengguna yang sedang masuk. */
export interface SesiPengguna {
  id: string;
  email: string;
  nama: string;
  peran: Peran;
  farm_id: string;
  /** Waktu kedaluwarsa sesi (ISO 8601). */
  expires_at: string;
}
