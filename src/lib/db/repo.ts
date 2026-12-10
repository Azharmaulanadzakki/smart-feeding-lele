import type {
  AgregatPeternakan,
  Area,
  DeviceCommand,
  Farm,
  FarmMember,
  FeedStock,
  FeedTransaction,
  Feeder,
  JadwalLengkap,
  Peran,
  Pond,
  Schedule,
  SesiPengguna,
  StatusPerintah,
} from '../types';

/** Mode kerja lapisan data, ditampilkan di kepala aplikasi. */
export type ModeData = 'supabase' | 'demo';

export class RepoError extends Error {
  readonly code: string;
  constructor(message: string, code = 'REPO_ERROR') {
    super(message);
    this.name = 'RepoError';
    this.code = code;
  }
}

export interface InputJadwal {
  farm_id: string;
  pond_id: string;
  feeder_id: string;
  waktu: string;
  takaran_g: number;
  aktif: boolean;
}

export interface InputTransaksi {
  farm_id: string;
  pond_id: string;
  feeder_id: string;
  scheduled_g: number;
  measured_g: number;
  delay_s: number;
}

export interface InputPerintah {
  farm_id: string;
  feeder_id: string;
  pond_id: string;
  portion_g: number;
  sumber: 'jadwal' | 'manual';
  /** Wajib untuk perintah dari jadwal: mencegah perintah ganda pada hari yang sama. */
  schedule_id?: string;
  run_date?: string;
}

export interface InputArea {
  farm_id: string;
  nama: string;
  kode: string;
}

export interface InputPond {
  farm_id: string;
  area_id: string | null;
  nama: string;
  jumlah_ikan: number;
}

export interface InputFeeder {
  farm_id: string;
  pond_id: string;
  nama: string;
  device_key: string;
}

export interface InputPersediaan {
  feeder_id: string;
  tinggi_wadah_cm: number;
  jarak_cm: number;
}

export interface InputDaftar {
  nama: string;
  email: string;
  kataSandi: string;
}

export interface HasilDaftar {
  email: string;
  /** true bila Supabase mengirim tautan verifikasi email. */
  butuhKonfirmasi: boolean;
}

export interface InputFarm {
  nama: string;
  lokasi: string;
}

export interface InputSnapshot {
  farm_id: string;
  user_id: string;
  label: string;
  snapshot: unknown;
}

/**
 * Kontrak lapisan data. Dua implementasi:
 *  - supabaseRepo : PostgreSQL + Auth + RLS (produksi)
 *  - localRepo    : data demo di localStorage, meniru policy RLS (tanpa Supabase)
 *
 * Halaman tidak pernah menyentuh Supabase langsung; semuanya lewat antarmuka ini.
 */
export interface Repo {
  readonly mode: ModeData;

  // --- autentikasi ---
  getSession(): Promise<SesiPengguna | null>;
  signIn(email: string, password: string): Promise<SesiPengguna>;
  signOut(): Promise<void>;

  // --- baca ---
  listFarms(): Promise<Farm[]>;
  listMembers(farmId: string): Promise<FarmMember[]>;
  listAreas(farmId: string): Promise<Area[]>;
  listPonds(farmId: string): Promise<Pond[]>;
  listFeeders(farmId: string): Promise<Feeder[]>;
  listSchedules(farmId: string): Promise<Schedule[]>;
  listFeedStock(farmId: string): Promise<FeedStock[]>;
  listTransactions(farmId: string, batas?: number): Promise<FeedTransaction[]>;
  listCommands(farmId: string, batas?: number): Promise<DeviceCommand[]>;

  // --- akun ---
  daftar(input: InputDaftar): Promise<HasilDaftar>;
  ubahPeranAnggota(id: string, peran: Peran): Promise<FarmMember>;
  hapusAnggota(id: string): Promise<void>;

  // --- master data ---
  createArea(input: InputArea): Promise<Area>;
  updateArea(id: string, patch: Partial<InputArea>): Promise<Area>;
  deleteArea(id: string): Promise<void>;
  createPond(input: InputPond): Promise<Pond>;
  updatePond(id: string, patch: Partial<InputPond>): Promise<Pond>;
  deletePond(id: string): Promise<void>;
  createFeeder(input: InputFeeder): Promise<Feeder>;
  updateFeeder(id: string, patch: Partial<InputFeeder>): Promise<Feeder>;
  deleteFeeder(id: string): Promise<void>;
  createFeedStock(input: InputPersediaan): Promise<FeedStock>;
  deleteFeedStock(feederId: string): Promise<void>;
  updateFarm(id: string, patch: InputFarm): Promise<Farm>;

  // --- tulis (dijaga RLS) ---
  createSchedule(input: InputJadwal): Promise<Schedule>;
  updateSchedule(id: string, patch: Partial<InputJadwal>): Promise<Schedule>;
  deleteSchedule(id: string): Promise<void>;
  updateFeedStock(feederId: string, jarakCm: number): Promise<FeedStock>;
  createTransaction(input: InputTransaksi): Promise<FeedTransaction>;
  enqueueCommand(input: InputPerintah): Promise<DeviceCommand>;
  /**
   * Ambil perintah berstatus queued menjadi milik pemanggil (status -> sent).
   * Mengembalikan null bila perintah sudah diambil pihak lain.
   */
  claimCommand(id: string): Promise<DeviceCommand | null>;
  setCommandStatus(
    id: string,
    status: StatusPerintah,
    tambahan?: { pesan?: string | null; attempts?: number },
  ): Promise<DeviceCommand>;
  insertConfigSnapshot(input: InputSnapshot): Promise<void>;

  // --- query khusus ---
  relationalQuery(farmId: string): Promise<JadwalLengkap[]>;
  farmAggregate(farmId: string): Promise<AgregatPeternakan>;

  /** Kembalikan data demo ke kondisi awal (hanya mode demo). */
  resetDemo(): Promise<void>;

  /** Khusus mode demo: pindah peran untuk memperlihatkan perilaku RLS. */
  gantiPeran?(peran: Peran): Promise<SesiPengguna>;
}
