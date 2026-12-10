import { portionErrorPct, stockPercent } from '../formulas';
import { cocokkanKataSandi, hashKataSandi, validasiKataSandi } from '../password';
import { assertBoleh } from '../../ds/database/Database';
import type {
  AgregatPeternakan,
  Area,
  ConfigHistoryRow,
  Farm,
  DeviceCommand,
  FarmMember,
  FeedStock,
  FeedTransaction,
  Feeder,
  JadwalLengkap,
  Peran,
  Pengguna,
  Pond,
  Schedule,
  SesiPengguna,
  StatusPerintah,
} from '../types';
import { buatSeed, type BasisData } from './seed';
import type {
  HasilDaftar,
  InputArea,
  InputDaftar,
  InputFarm,
  InputFeeder,
  InputJadwal,
  InputPersediaan,
  InputPond,
  InputPerintah,
  InputSnapshot,
  InputTransaksi,
  Repo,
} from './repo';
import { RepoError } from './repo';
import { agregatPeternakan, relationalQuery } from '../../ds/database/Database';

/**
 * Implementasi lapisan data untuk mode demo (tanpa Supabase).
 *
 * Data disimpan di localStorage sehingga bertahan setelah halaman dimuat ulang,
 * dan hak akses diperiksa dengan matriks yang sama seperti policy RLS di
 * supabase/schema.sql. Penolakan dilempar sebagai RlsError dengan pesan yang
 * menyerupai PostgreSQL, supaya halaman /db bisa memperlihatkan error RLS
 * meskipun Supabase belum dikonfigurasi.
 */

const KUNCI_DB = 'sf:demo-db:v2';
const KUNCI_SESI = 'sf:demo-sesi:v1';
const KUNCI_PENJAGA = 'sf:auth-guard:v1';

/** Sesi berlaku 8 jam, setelah itu pengguna harus masuk lagi. */
const UMUR_SESI_MS = 8 * 60 * 60 * 1000;
/** Setelah 5 kegagalan, akun dikunci sementara 60 detik. */
const MAKS_GAGAL = 5;
const DURASI_KUNCI_MS = 60 * 1000;

interface Penjaga {
  gagal: number;
  sampai: number | null;
}

function bacaPenjaga(): Record<string, Penjaga> {
  try {
    const mentah = localStorage.getItem(KUNCI_PENJAGA);
    return mentah ? (JSON.parse(mentah) as Record<string, Penjaga>) : {};
  } catch {
    return {};
  }
}

function tulisPenjaga(p: Record<string, Penjaga>): void {
  try {
    localStorage.setItem(KUNCI_PENJAGA, JSON.stringify(p));
  } catch {
    // Abaikan bila penyimpanan tidak tersedia.
  }
}

export interface AkunDemo {
  id: string;
  email: string;
  password: string;
  nama: string;
}

/**
 * Petunjuk akun untuk mode demo. Kata sandi di sini hanya untuk ditampilkan pada
 * halaman masuk mode lokal; verifikasi tetap memakai hash bcrypt di seed.
 * Pada mode Supabase, daftar ini tidak dipakai sama sekali.
 */
export const AKUN_DEMO: AkunDemo[] = [
  { id: 'USR-ADMIN', email: 'admin@tambak.id', password: 'admin123', nama: 'Siti Nurhaliza' },
  { id: 'USR-OPR', email: 'operator@tambak.id', password: 'operator123', nama: 'Budi Santoso' },
  { id: 'USR-VIEW', email: 'viewer@tambak.id', password: 'viewer123', nama: 'Rina Kartika' },
];

function bacaDb(): BasisData {
  if (typeof localStorage === 'undefined') return buatSeed();
  try {
    const mentah = localStorage.getItem(KUNCI_DB);
    if (!mentah) {
      const awal = buatSeed();
      localStorage.setItem(KUNCI_DB, JSON.stringify(awal));
      return awal;
    }
    const data = JSON.parse(mentah) as BasisData;
    // Jaring pengaman bila kunci lama tidak memuat tabel baru.
    if (!Array.isArray(data.config_history)) data.config_history = [];
    return data;
  } catch {
    return buatSeed();
  }
}

function tulisDb(db: BasisData): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(KUNCI_DB, JSON.stringify(db));
}

function idBaru(prefix: string, jumlah: number): string {
  return `${prefix}-${String(jumlah + 1).padStart(3, '0')}`;
}

/** Id unik untuk master data; tetap unik walau ada baris yang dihapus. */
function idUnik(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`.toUpperCase();
}

function sekarang(): string {
  return new Date().toISOString();
}

function salin<T>(nilai: T): T {
  return JSON.parse(JSON.stringify(nilai)) as T;
}

export class LocalRepo implements Repo {
  readonly mode = 'demo' as const;
  private sesi: SesiPengguna | null;

  constructor() {
    this.sesi = this.muatSesi();
  }

  private muatSesi(): SesiPengguna | null {
    if (typeof localStorage === 'undefined') return null;
    try {
      const mentah = localStorage.getItem(KUNCI_SESI);
      if (!mentah) return null;
      const sesi = JSON.parse(mentah) as SesiPengguna;
      if (!sesi.expires_at || new Date(sesi.expires_at).getTime() <= Date.now()) {
        localStorage.removeItem(KUNCI_SESI);
        return null;
      }
      return sesi;
    } catch {
      return null;
    }
  }

  private butuhSesi(): SesiPengguna {
    if (!this.sesi) {
      throw new RepoError('Belum ada sesi. Masuk terlebih dahulu di /login.', 'NO_SESSION');
    }
    return this.sesi;
  }

  private izin(tabel: Parameters<typeof assertBoleh>[1], aksi: Parameters<typeof assertBoleh>[2]): void {
    assertBoleh(this.butuhSesi().peran, tabel, aksi);
  }


  // --------------------------------------------------------------------- akun
  async daftar(input: InputDaftar): Promise<HasilDaftar> {
    const email = input.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new RepoError('Alamat email tidak valid.', 'VALIDASI');
    }
    const cek = validasiKataSandi(input.kataSandi);
    if (!cek.valid) throw new RepoError(cek.pesan ?? 'Kata sandi tidak memenuhi syarat.', 'VALIDASI');
    if (!input.nama.trim()) throw new RepoError('Nama wajib diisi.', 'VALIDASI');

    const db = bacaDb();
    if (db.users.some((u) => u.email.toLowerCase() === email)) {
      throw new RepoError('Email sudah terdaftar. Gunakan email lain atau masuk.', '23505');
    }

    const pengguna: Pengguna = {
      id: idUnik('USR'),
      email,
      nama: input.nama.trim(),
      password_hash: await hashKataSandi(input.kataSandi),
    };
    db.users.push(pengguna);

    // Peran awal viewer: pengguna baru dapat melihat data, tetapi tidak mengubahnya.
    const peternakan = db.farms[0];
    if (peternakan) {
      db.farm_members.push({
        id: idUnik('MBR'),
        farm_id: peternakan.id,
        user_id: pengguna.id,
        email,
        peran: 'viewer',
      });
    }
    tulisDb(db);
    return { email, butuhKonfirmasi: false };
  }

  async ubahPeranAnggota(id: string, peran: Peran): Promise<FarmMember> {
    this.izin('farm_members', 'update');
    const db = bacaDb();
    const anggota = db.farm_members.find((m) => m.id === id);
    if (!anggota) throw new RepoError('Anggota tidak ditemukan.', 'PGRST116');

    // Larangan menurunkan peran admin terakhir agar peternakan tidak kehilangan admin.
    if (anggota.peran === 'admin' && peran !== 'admin') {
      const jumlahAdmin = db.farm_members.filter(
        (m) => m.farm_id === anggota.farm_id && m.peran === 'admin',
      ).length;
      if (jumlahAdmin <= 1) {
        throw new RepoError('Minimal harus ada satu admin pada peternakan.', 'VALIDASI');
      }
    }

    anggota.peran = peran;
    tulisDb(db);
    return salin(anggota);
  }

  async hapusAnggota(id: string): Promise<void> {
    this.izin('farm_members', 'delete');
    const db = bacaDb();
    const anggota = db.farm_members.find((m) => m.id === id);
    if (!anggota) throw new RepoError('Anggota tidak ditemukan.', 'PGRST116');
    if (anggota.peran === 'admin') {
      const jumlahAdmin = db.farm_members.filter(
        (m) => m.farm_id === anggota.farm_id && m.peran === 'admin',
      ).length;
      if (jumlahAdmin <= 1) {
        throw new RepoError('Admin terakhir tidak dapat dihapus.', 'VALIDASI');
      }
    }
    db.farm_members = db.farm_members.filter((m) => m.id !== id);
    db.users = db.users.filter((u) => u.id !== anggota.user_id);
    tulisDb(db);
  }

  // ---------------------------------------------------------------- autentikasi
  async getSession(): Promise<SesiPengguna | null> {
    return this.sesi ? salin(this.sesi) : null;
  }

  async signIn(email: string, password: string): Promise<SesiPengguna> {
    const kunci = email.trim().toLowerCase();
    const penjaga = bacaPenjaga();
    const catatan = penjaga[kunci];

    if (catatan?.sampai && catatan.sampai > Date.now()) {
      const sisa = Math.ceil((catatan.sampai - Date.now()) / 1000);
      throw new RepoError(
        `Terlalu banyak percobaan masuk. Coba lagi dalam ${sisa} detik.`,
        'AUTH_LOCKED',
      );
    }

    const db = bacaDb();
    const akun = db.users.find((u) => u.email.toLowerCase() === kunci);

    // Pesan galat disengaja sama untuk email tidak dikenal maupun sandi salah,
    // agar tidak bisa dipakai menebak email mana yang terdaftar.
    const cocok = akun ? await cocokkanKataSandi(password, akun.password_hash) : false;

    if (!akun || !cocok) {
      const gagal = (catatan?.gagal ?? 0) + 1;
      penjaga[kunci] = {
        gagal: gagal >= MAKS_GAGAL ? 0 : gagal,
        sampai: gagal >= MAKS_GAGAL ? Date.now() + DURASI_KUNCI_MS : null,
      };
      tulisPenjaga(penjaga);
      throw new RepoError('Email atau kata sandi salah.', 'AUTH_INVALID');
    }

    delete penjaga[kunci];
    tulisPenjaga(penjaga);

    const anggota = db.farm_members.find((m) => m.user_id === akun.id);
    if (!anggota) {
      throw new RepoError(
        'Akun ini belum terdaftar pada peternakan mana pun. Hubungi admin peternakan.',
        'AUTH_NO_MEMBER',
      );
    }

    const sesi: SesiPengguna = {
      id: akun.id,
      email: akun.email,
      nama: akun.nama,
      peran: anggota.peran,
      farm_id: anggota.farm_id,
      expires_at: new Date(Date.now() + UMUR_SESI_MS).toISOString(),
    };
    this.sesi = sesi;
    localStorage.setItem(KUNCI_SESI, JSON.stringify(sesi));
    return salin(sesi);
  }

  async signOut(): Promise<void> {
    this.sesi = null;
    localStorage.removeItem(KUNCI_SESI);
  }

  /** Pindah peran tanpa keluar — khusus demo, untuk memperlihatkan RLS. */
  async gantiPeran(peran: Peran): Promise<SesiPengguna> {
    const sesi = this.butuhSesi();
    const db = bacaDb();
    const akun = db.users.find((u) => u.id === sesi.id);
    if (!akun) throw new RepoError('Akun demo tidak ditemukan.', 'AUTH_NO_MEMBER');
    const anggota = db.farm_members.find((m) => m.user_id === akun.id);
    if (!anggota) throw new RepoError('Anggota tidak ditemukan.', 'AUTH_NO_MEMBER');
    anggota.peran = peran;
    tulisDb(db);
    const baru: SesiPengguna = { ...sesi, peran };
    this.sesi = baru;
    localStorage.setItem(KUNCI_SESI, JSON.stringify(baru));
    return salin(baru);
  }

  // ---------------------------------------------------------------------- baca
  async listFarms() {
    return salin(bacaDb().farms);
  }

  async listMembers(farmId: string): Promise<FarmMember[]> {
    return salin(bacaDb().farm_members.filter((m) => m.farm_id === farmId));
  }

  async listAreas(farmId: string) {
    return salin(bacaDb().areas.filter((a) => a.farm_id === farmId));
  }

  async listPonds(farmId: string): Promise<Pond[]> {
    return salin(bacaDb().ponds.filter((p) => p.farm_id === farmId));
  }

  async listFeeders(farmId: string): Promise<Feeder[]> {
    return salin(bacaDb().feeders.filter((f) => f.farm_id === farmId));
  }

  async listSchedules(farmId: string): Promise<Schedule[]> {
    return salin(bacaDb().schedules.filter((s) => s.farm_id === farmId));
  }

  async listFeedStock(farmId: string): Promise<FeedStock[]> {
    const db = bacaDb();
    const idFeeder = new Set(db.feeders.filter((f) => f.farm_id === farmId).map((f) => f.id));
    return db.feed_stock
      .filter((s) => idFeeder.has(s.feeder_id))
      .map((s) => ({ ...s, persen: stockPercent(s.tinggi_wadah_cm, s.jarak_cm) }));
  }

  async listTransactions(farmId: string, batas = 50): Promise<FeedTransaction[]> {
    const db = bacaDb();
    return salin(
      db.feed_transactions
        .filter((t) => t.farm_id === farmId)
        .sort((a, b) => (a.executed_at < b.executed_at ? 1 : -1))
        .slice(0, batas),
    );
  }

  async listCommands(farmId: string, batas = 50): Promise<DeviceCommand[]> {
    const db = bacaDb();
    return salin(
      db.device_commands
        .filter((c) => c.farm_id === farmId)
        .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
        .slice(0, batas),
    );
  }

  // --------------------------------------------------------------------- tulis
  async createSchedule(input: InputJadwal): Promise<Schedule> {
    this.izin('schedules', 'insert');
    const db = bacaDb();
    if (!db.ponds.some((p) => p.id === input.pond_id)) {
      throw new RepoError('Kolam tidak ditemukan pada peternakan ini.', '23503');
    }
    const baris: Schedule = {
      id: idBaru('SCH', db.schedules.length),
      farm_id: input.farm_id,
      pond_id: input.pond_id,
      feeder_id: input.feeder_id,
      waktu: input.waktu,
      takaran_g: input.takaran_g,
      aktif: input.aktif,
    };
    db.schedules.push(baris);
    tulisDb(db);
    return salin(baris);
  }

  async updateSchedule(id: string, patch: Partial<InputJadwal>): Promise<Schedule> {
    this.izin('schedules', 'update');
    const db = bacaDb();
    const baris = db.schedules.find((s) => s.id === id);
    if (!baris) throw new RepoError('Jadwal tidak ditemukan.', 'PGRST116');
    Object.assign(baris, patch);
    tulisDb(db);
    return salin(baris);
  }

  async deleteSchedule(id: string): Promise<void> {
    this.izin('schedules', 'delete');
    const db = bacaDb();
    const sebelum = db.schedules.length;
    db.schedules = db.schedules.filter((s) => s.id !== id);
    if (db.schedules.length === sebelum) throw new RepoError('Jadwal tidak ditemukan.', 'PGRST116');
    tulisDb(db);
  }

  async updateFeedStock(feederId: string, jarakCm: number): Promise<FeedStock> {
    this.izin('feed_stock', 'update');
    const db = bacaDb();
    const baris = db.feed_stock.find((s) => s.feeder_id === feederId);
    if (!baris) throw new RepoError('Catatan persediaan tidak ditemukan.', 'PGRST116');
    if (jarakCm < 0 || jarakCm > baris.tinggi_wadah_cm) {
      throw new RepoError(
        `Jarak terbaca harus 0..${baris.tinggi_wadah_cm} cm untuk wadah ini.`,
        '22003',
      );
    }
    baris.jarak_cm = jarakCm;
    baris.persen = stockPercent(baris.tinggi_wadah_cm, jarakCm);
    baris.updated_at = sekarang();
    tulisDb(db);
    return salin(baris);
  }

  async createTransaction(input: InputTransaksi): Promise<FeedTransaction> {
    this.izin('feed_transactions', 'insert');
    const db = bacaDb();
    const baris: FeedTransaction = {
      id: idBaru('TRX', db.feed_transactions.length),
      farm_id: input.farm_id,
      pond_id: input.pond_id,
      feeder_id: input.feeder_id,
      scheduled_g: input.scheduled_g,
      measured_g: input.measured_g,
      error_pct: portionErrorPct(input.measured_g, input.scheduled_g),
      delay_s: input.delay_s,
      executed_at: sekarang(),
    };
    db.feed_transactions.push(baris);
    tulisDb(db);
    return salin(baris);
  }

  async enqueueCommand(input: InputPerintah): Promise<DeviceCommand> {
    this.izin('device_commands', 'insert');
    const db = bacaDb();

    // Satu jadwal hanya boleh menghasilkan satu perintah per hari.
    if (input.schedule_id && input.run_date) {
      const sudah = db.device_commands.some(
        (c) => c.schedule_id === input.schedule_id && c.run_date === input.run_date,
      );
      if (sudah) {
        throw new RepoError('Perintah untuk jadwal ini sudah ada hari ini.', '23505');
      }
    }

    const baris: DeviceCommand = {
      id: idBaru('CMD', db.device_commands.length),
      farm_id: input.farm_id,
      feeder_id: input.feeder_id,
      pond_id: input.pond_id,
      portion_g: input.portion_g,
      status: 'queued',
      sumber: input.sumber,
      schedule_id: input.schedule_id ?? null,
      run_date: input.run_date ?? null,
      attempts: 0,
      created_at: sekarang(),
      sent_at: null,
      finished_at: null,
      pesan: null,
    };
    db.device_commands.push(baris);
    tulisDb(db);
    return salin(baris);
  }

  async claimCommand(id: string): Promise<DeviceCommand | null> {
    this.izin('device_commands', 'update');
    const db = bacaDb();
    const baris = db.device_commands.find((c) => c.id === id);
    if (!baris || baris.status !== 'queued') return null;
    baris.status = 'sent';
    baris.sent_at = sekarang();
    baris.attempts = (baris.attempts ?? 0) + 1;
    tulisDb(db);
    return salin(baris);
  }

  async setCommandStatus(
    id: string,
    status: StatusPerintah,
    tambahan?: { pesan?: string | null; attempts?: number },
  ): Promise<DeviceCommand> {
    this.izin('device_commands', 'update');
    const db = bacaDb();
    const baris = db.device_commands.find((c) => c.id === id);
    if (!baris) throw new RepoError('Perintah tidak ditemukan.', 'PGRST116');
    baris.status = status;
    if (tambahan?.pesan !== undefined) baris.pesan = tambahan.pesan;
    if (tambahan?.attempts !== undefined) baris.attempts = tambahan.attempts;
    if (status === 'sent') baris.sent_at = sekarang();
    if (status === 'done' || status === 'failed' || status === 'cancelled') baris.finished_at = sekarang();
    tulisDb(db);
    return salin(baris);
  }

  async insertConfigSnapshot(input: InputSnapshot): Promise<void> {
    this.izin('config_history', 'insert');
    const db = bacaDb();
    const baris: ConfigHistoryRow = {
      id: idBaru('CFG', db.config_history.length),
      farm_id: input.farm_id,
      user_id: input.user_id,
      label: input.label,
      snapshot: input.snapshot,
      created_at: sekarang(),
    };
    db.config_history.push(baris);
    // Batasi riwayat agar localStorage tidak tumbuh tanpa batas.
    if (db.config_history.length > 100) db.config_history.shift();
    tulisDb(db);
  }


  // ------------------------------------------------------------- master data
  async createArea(input: InputArea): Promise<Area> {
    this.izin('areas', 'insert');
    const db = bacaDb();
    if (db.areas.some((a) => a.farm_id === input.farm_id && a.kode === input.kode)) {
      throw new RepoError(`Kode area "${input.kode}" sudah dipakai.`, '23505');
    }
    const baris: Area = {
      id: idUnik('AREA'),
      farm_id: input.farm_id,
      nama: input.nama,
      kode: input.kode,
    };
    db.areas.push(baris);
    tulisDb(db);
    return salin(baris);
  }

  async updateArea(id: string, patch: Partial<InputArea>): Promise<Area> {
    this.izin('areas', 'update');
    const db = bacaDb();
    const baris = db.areas.find((a) => a.id === id);
    if (!baris) throw new RepoError('Area tidak ditemukan.', 'PGRST116');
    Object.assign(baris, patch);
    tulisDb(db);
    return salin(baris);
  }

  async deleteArea(id: string): Promise<void> {
    this.izin('areas', 'delete');
    const db = bacaDb();
    if (!db.areas.some((a) => a.id === id)) throw new RepoError('Area tidak ditemukan.', 'PGRST116');
    db.areas = db.areas.filter((a) => a.id !== id);
    // Kolam pada area ini tidak dihapus, hanya kehilangan area.
    for (const k of db.ponds) if (k.area_id === id) k.area_id = null;
    tulisDb(db);
  }

  async createPond(input: InputPond): Promise<Pond> {
    this.izin('ponds', 'insert');
    const db = bacaDb();
    const baris: Pond = {
      id: idUnik('POND'),
      farm_id: input.farm_id,
      area_id: input.area_id,
      nama: input.nama,
      jumlah_ikan: input.jumlah_ikan,
    };
    db.ponds.push(baris);
    tulisDb(db);
    return salin(baris);
  }

  async updatePond(id: string, patch: Partial<InputPond>): Promise<Pond> {
    this.izin('ponds', 'update');
    const db = bacaDb();
    const baris = db.ponds.find((p) => p.id === id);
    if (!baris) throw new RepoError('Kolam tidak ditemukan.', 'PGRST116');
    Object.assign(baris, patch);
    tulisDb(db);
    return salin(baris);
  }

  async deletePond(id: string): Promise<void> {
    this.izin('ponds', 'delete');
    const db = bacaDb();
    const ada = db.ponds.some((p) => p.id === id);
    if (!ada) throw new RepoError('Kolam tidak ditemukan.', 'PGRST116');
    const idFeeder = db.feeders.filter((f) => f.pond_id === id).map((f) => f.id);
    db.feeders = db.feeders.filter((f) => f.pond_id !== id);
    db.ponds = db.ponds.filter((p) => p.id !== id);
    db.schedules = db.schedules.filter((s) => s.pond_id !== id);
    db.feed_stock = db.feed_stock.filter((s) => !idFeeder.includes(s.feeder_id));
    db.feed_transactions = db.feed_transactions.filter((t) => t.pond_id !== id);
    db.device_commands = db.device_commands.filter((c) => c.pond_id !== id);
    tulisDb(db);
  }

  async createFeeder(input: InputFeeder): Promise<Feeder> {
    this.izin('feeders', 'insert');
    const db = bacaDb();
    if (db.feeders.some((f) => f.device_key === input.device_key)) {
      throw new RepoError(`Kunci perangkat "${input.device_key}" sudah dipakai.`, '23505');
    }
    const baris: Feeder = {
      id: idUnik('FEED'),
      farm_id: input.farm_id,
      pond_id: input.pond_id,
      nama: input.nama,
      device_key: input.device_key,
    };
    db.feeders.push(baris);
    tulisDb(db);
    return salin(baris);
  }

  async updateFeeder(id: string, patch: Partial<InputFeeder>): Promise<Feeder> {
    this.izin('feeders', 'update');
    const db = bacaDb();
    const baris = db.feeders.find((f) => f.id === id);
    if (!baris) throw new RepoError('Feeder tidak ditemukan.', 'PGRST116');
    Object.assign(baris, patch);
    tulisDb(db);
    return salin(baris);
  }

  async deleteFeeder(id: string): Promise<void> {
    this.izin('feeders', 'delete');
    const db = bacaDb();
    if (!db.feeders.some((f) => f.id === id)) throw new RepoError('Feeder tidak ditemukan.', 'PGRST116');
    db.feeders = db.feeders.filter((f) => f.id !== id);
    db.schedules = db.schedules.filter((s) => s.feeder_id !== id);
    db.feed_stock = db.feed_stock.filter((s) => s.feeder_id !== id);
    db.device_commands = db.device_commands.filter((c) => c.feeder_id !== id);
    tulisDb(db);
  }

  async createFeedStock(input: InputPersediaan): Promise<FeedStock> {
    this.izin('feed_stock', 'insert');
    const db = bacaDb();
    if (db.feed_stock.some((s) => s.feeder_id === input.feeder_id)) {
      throw new RepoError('Feeder ini sudah punya catatan persediaan.', '23505');
    }
    const baris: FeedStock = {
      id: idUnik('STK'),
      feeder_id: input.feeder_id,
      tinggi_wadah_cm: input.tinggi_wadah_cm,
      jarak_cm: input.jarak_cm,
      persen: stockPercent(input.tinggi_wadah_cm, input.jarak_cm),
      updated_at: sekarang(),
    };
    db.feed_stock.push(baris);
    tulisDb(db);
    return salin(baris);
  }

  async deleteFeedStock(feederId: string): Promise<void> {
    this.izin('feed_stock', 'delete');
    const db = bacaDb();
    const sebelum = db.feed_stock.length;
    db.feed_stock = db.feed_stock.filter((s) => s.feeder_id !== feederId);
    if (db.feed_stock.length === sebelum) {
      throw new RepoError('Catatan persediaan tidak ditemukan.', 'PGRST116');
    }
    tulisDb(db);
  }

  async updateFarm(id: string, patch: InputFarm): Promise<Farm> {
    this.izin('farms', 'update');
    const db = bacaDb();
    const baris = db.farms.find((f) => f.id === id);
    if (!baris) throw new RepoError('Peternakan tidak ditemukan.', 'PGRST116');
    baris.nama = patch.nama;
    baris.lokasi = patch.lokasi;
    tulisDb(db);
    return salin(baris);
  }

  // ---------------------------------------------------------------- query khusus
  async relationalQuery(farmId: string): Promise<JadwalLengkap[]> {
    const db = bacaDb();
    return relationalQuery(
      db.schedules.filter((s) => s.farm_id === farmId),
      db.ponds,
      db.areas,
      db.feeders,
    );
  }

  async farmAggregate(farmId: string): Promise<AgregatPeternakan> {
    const db = bacaDb();
    const farm = db.farms.find((f) => f.id === farmId);
    if (!farm) throw new RepoError('Peternakan tidak ditemukan.', 'PGRST116');
    return agregatPeternakan(
      farm,
      db.ponds,
      db.feeders,
      db.schedules,
      db.feed_transactions.filter((t) => t.farm_id === farmId),
    );
  }

  async resetDemo(): Promise<void> {
    tulisDb(buatSeed());
  }
}
