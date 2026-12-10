import { butuhKlien } from '../supabase';
import { stockPercent } from '../formulas';
import { validasiKataSandi } from '../password';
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
import type {
  InputArea,
  HasilDaftar,
  InputDaftar,
  InputFarm,
  InputFeeder,
  InputJadwal,
  InputPerintah,
  InputPersediaan,
  InputPond,
  InputSnapshot,
  InputTransaksi,
  Repo,
} from './repo';
import { RepoError } from './repo';

/**
 * Implementasi lapisan data di atas Supabase (PostgreSQL + Auth + RLS).
 *
 * Catatan penting: klien TIDAK memfilter data berdasarkan peran. Penyaringan
 * dilakukan policy RLS di server; bila policy menolak, PostgREST mengembalikan
 * error dengan kode 42501 dan pesan "row-level security policy" — pesan itu
 * diteruskan apa adanya ke halaman /db supaya perilakunya dapat ditunjukkan.
 */

type Baris = Record<string, unknown>;

function gagal(pesan: string, code?: string): never {
  throw new RepoError(pesan, code ?? 'SUPABASE_ERROR');
}

function ambil<T>(hasil: { data: unknown; error: { message: string; code?: string } | null }, konteks: string): T {
  if (hasil.error) {
    gagal(`${konteks}: ${hasil.error.message}`, hasil.error.code);
  }
  return hasil.data as T;
}

export class SupabaseRepo implements Repo {
  readonly mode = 'supabase' as const;

  private async sesi(): Promise<SesiPengguna> {
    const klien = butuhKlien();
    const { data, error } = await klien.auth.getUser();
    if (error || !data.user) {
      throw new RepoError('Sesi Supabase tidak ditemukan. Masuk lewat /login.', 'NO_SESSION');
    }
    const anggota = ambil<FarmMember[]>(
      await klien.from('farm_members').select('*').eq('user_id', data.user.id).limit(1),
      'Gagal membaca keanggotaan',
    );
    const baris = anggota[0];
    if (!baris) {
      throw new RepoError(
        'Akun ini belum terdaftar di farm_members. Minta admin menambahkan Anda.',
        'AUTH_NO_MEMBER',
      );
    }
    const { data: sesiAuth } = await klien.auth.getSession();
    const kedaluwarsa = sesiAuth.session?.expires_at
      ? new Date(sesiAuth.session.expires_at * 1000).toISOString()
      : new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString();

    return {
      id: data.user.id,
      email: data.user.email ?? baris.email,
      nama: (data.user.user_metadata?.['nama'] as string | undefined) ?? (data.user.email ?? 'Pengguna'),
      peran: baris.peran,
      farm_id: baris.farm_id,
      expires_at: kedaluwarsa,
    };
  }


  // --------------------------------------------------------------------- akun
  async daftar(input: InputDaftar): Promise<HasilDaftar> {
    const email = input.email.trim().toLowerCase();
    const cek = validasiKataSandi(input.kataSandi);
    if (!cek.valid) throw new RepoError(cek.pesan ?? 'Kata sandi tidak memenuhi syarat.', 'VALIDASI');
    if (!input.nama.trim()) throw new RepoError('Nama wajib diisi.', 'VALIDASI');

    const klien = butuhKlien();
    const { data, error } = await klien.auth.signUp({
      email,
      password: input.kataSandi,
      options: { data: { nama: input.nama.trim() } },
    });
    if (error) {
      throw new RepoError(
        error.message.toLowerCase().includes('already registered')
          ? 'Email sudah terdaftar. Gunakan email lain atau masuk.'
          : error.message,
        error.code ?? 'AUTH_ERROR',
      );
    }
    return { email, butuhKonfirmasi: !data.session };
  }

  async ubahPeranAnggota(id: string, peran: Peran): Promise<FarmMember> {
    if (peran === 'admin') {
      throw new RepoError(
        'Peran admin tidak dapat diberikan lewat aplikasi. Gunakan dashboard Supabase.',
        'VALIDASI',
      );
    }
    const data = ambil<FarmMember[]>(
      await butuhKlien().from('farm_members').update({ peran }).eq('id', id).select('*'),
      'Gagal mengubah peran anggota',
    );
    const baris = data[0];
    if (!baris) gagal('Anggota tidak ditemukan atau ditolak policy RLS.', 'PGRST116');
    return baris;
  }

  async hapusAnggota(id: string): Promise<void> {
    const { error } = await butuhKlien().from('farm_members').delete().eq('id', id);
    if (error) gagal(`Gagal menghapus anggota: ${error.message}`, error.code);
  }

  async getSession(): Promise<SesiPengguna | null> {
    const klien = butuhKlien();
    const { data } = await klien.auth.getSession();
    if (!data.session) return null;
    try {
      return await this.sesi();
    } catch {
      return null;
    }
  }

  async signIn(email: string, password: string): Promise<SesiPengguna> {
    const klien = butuhKlien();
    const { error } = await klien.auth.signInWithPassword({ email, password });
    if (error) gagal(`Gagal masuk: ${error.message}`, 'AUTH_INVALID');
    return this.sesi();
  }

  async signOut(): Promise<void> {
    await butuhKlien().auth.signOut();
  }

  async listFarms(): Promise<Farm[]> {
    return ambil<Farm[]>(await butuhKlien().from('farms').select('*').order('nama'), 'Gagal membaca farms');
  }

  async listMembers(farmId: string): Promise<FarmMember[]> {
    return ambil<FarmMember[]>(
      await butuhKlien().from('farm_members').select('*').eq('farm_id', farmId).order('peran'),
      'Gagal membaca farm_members',
    );
  }

  async listAreas(farmId: string): Promise<Area[]> {
    return ambil<Area[]>(
      await butuhKlien().from('areas').select('*').eq('farm_id', farmId).order('kode'),
      'Gagal membaca areas',
    );
  }

  async listPonds(farmId: string): Promise<Pond[]> {
    return ambil<Pond[]>(
      await butuhKlien().from('ponds').select('*').eq('farm_id', farmId).order('nama'),
      'Gagal membaca ponds',
    );
  }

  async listFeeders(farmId: string): Promise<Feeder[]> {
    return ambil<Feeder[]>(
      await butuhKlien().from('feeders').select('*').eq('farm_id', farmId).order('nama'),
      'Gagal membaca feeders',
    );
  }

  async listSchedules(farmId: string): Promise<Schedule[]> {
    return ambil<Schedule[]>(
      await butuhKlien().from('schedules').select('*').eq('farm_id', farmId).order('waktu'),
      'Gagal membaca schedules',
    );
  }

  async listFeedStock(farmId: string): Promise<FeedStock[]> {
    const klien = butuhKlien();
    const feeder = await this.listFeeders(farmId);
    const idFeeder = feeder.map((f) => f.id);
    if (idFeeder.length === 0) return [];
    const stok = ambil<FeedStock[]>(
      await klien.from('feed_stock').select('*').in('feeder_id', idFeeder),
      'Gagal membaca feed_stock',
    );
    // Kolom persen dihitung ulang dari rumus yang sama agar UI tidak bergantung
    // pada nilai tersimpan bila baris diubah di luar aplikasi.
    return stok.map((s) => ({ ...s, persen: stockPercent(s.tinggi_wadah_cm, s.jarak_cm) }));
  }

  async listTransactions(farmId: string, batas = 50): Promise<FeedTransaction[]> {
    return ambil<FeedTransaction[]>(
      await butuhKlien()
        .from('feed_transactions')
        .select('*')
        .eq('farm_id', farmId)
        .order('executed_at', { ascending: false })
        .limit(batas),
      'Gagal membaca feed_transactions',
    );
  }

  async listCommands(farmId: string, batas = 50): Promise<DeviceCommand[]> {
    return ambil<DeviceCommand[]>(
      await butuhKlien()
        .from('device_commands')
        .select('*')
        .eq('farm_id', farmId)
        .order('created_at', { ascending: false })
        .limit(batas),
      'Gagal membaca device_commands',
    );
  }

  async createSchedule(input: InputJadwal): Promise<Schedule> {
    const data = ambil<Schedule[]>(
      await butuhKlien().from('schedules').insert(input).select('*'),
      'Gagal menambah jadwal',
    );
    const baris = data[0];
    if (!baris) gagal('Jadwal tidak terbuat.', 'PGRST116');
    return baris;
  }

  async updateSchedule(id: string, patch: Partial<InputJadwal>): Promise<Schedule> {
    const data = ambil<Schedule[]>(
      await butuhKlien().from('schedules').update(patch).eq('id', id).select('*'),
      'Gagal mengubah jadwal',
    );
    const baris = data[0];
    if (!baris) gagal('Jadwal tidak ditemukan atau ditolak policy RLS.', 'PGRST116');
    return baris;
  }

  async deleteSchedule(id: string): Promise<void> {
    const klien = butuhKlien();
    const { error } = await klien.from('schedules').delete().eq('id', id);
    if (error) gagal(`Gagal menghapus jadwal: ${error.message}`, error.code);
  }

  async updateFeedStock(feederId: string, jarakCm: number): Promise<FeedStock> {
    const data = ambil<FeedStock[]>(
      await butuhKlien()
        .from('feed_stock')
        .update({ jarak_cm: jarakCm, updated_at: new Date().toISOString() })
        .eq('feeder_id', feederId)
        .select('*'),
      'Gagal memperbarui persediaan',
    );
    const baris = data[0];
    if (!baris) gagal('Catatan persediaan tidak ditemukan atau ditolak policy RLS.', 'PGRST116');
    return { ...baris, persen: stockPercent(baris.tinggi_wadah_cm, baris.jarak_cm) };
  }

  async createTransaction(input: InputTransaksi): Promise<FeedTransaction> {
    // error_pct adalah generated column di PostgreSQL; tidak dikirim dari klien.
    const data = ambil<FeedTransaction[]>(
      await butuhKlien().from('feed_transactions').insert(input).select('*'),
      'Gagal mencatat transaksi',
    );
    const baris = data[0];
    if (!baris) gagal('Transaksi tidak tercatat.', 'PGRST116');
    return baris;
  }

  async enqueueCommand(input: InputPerintah): Promise<DeviceCommand> {
    const data = ambil<DeviceCommand[]>(
      await butuhKlien()
        .from('device_commands')
        .insert({
          ...input,
          schedule_id: input.schedule_id ?? null,
          run_date: input.run_date ?? null,
          status: 'queued',
          attempts: 0,
        })
        .select('*'),
      'Gagal memasukkan perintah ke antrean',
    );
    const baris = data[0];
    if (!baris) gagal('Perintah tidak terbuat.', 'PGRST116');
    return baris;
  }

  async claimCommand(id: string): Promise<DeviceCommand | null> {
    // Filter status=queued membuat klaim bersifat atomik di sisi database:
    // bila dua tab mencoba bersamaan, hanya satu yang mendapat baris.
    const data = ambil<DeviceCommand[]>(
      await butuhKlien()
        .from('device_commands')
        .update({ status: 'sent', sent_at: new Date().toISOString(), attempts: 1 })
        .eq('id', id)
        .eq('status', 'queued')
        .select('*'),
      'Gagal mengklaim perintah',
    );
    return data[0] ?? null;
  }

  async setCommandStatus(
    id: string,
    status: StatusPerintah,
    tambahan?: { pesan?: string | null; attempts?: number },
  ): Promise<DeviceCommand> {
    const patch: Baris = { status };
    if (tambahan?.pesan !== undefined) patch['pesan'] = tambahan.pesan;
    if (tambahan?.attempts !== undefined) patch['attempts'] = tambahan.attempts;
    if (status === 'sent') patch['sent_at'] = new Date().toISOString();
    if (status === 'done' || status === 'failed' || status === 'cancelled')
      patch['finished_at'] = new Date().toISOString();

    const data = ambil<DeviceCommand[]>(
      await butuhKlien().from('device_commands').update(patch).eq('id', id).select('*'),
      'Gagal mengubah status perintah',
    );
    const baris = data[0];
    if (!baris) gagal('Perintah tidak ditemukan.', 'PGRST116');
    return baris;
  }

  async insertConfigSnapshot(input: InputSnapshot): Promise<void> {
    const { error } = await butuhKlien().from('config_history').insert(input);
    if (error) gagal(`Gagal menyimpan snapshot: ${error.message}`, error.code);
  }


  // ------------------------------------------------------------- master data
  async createArea(input: InputArea): Promise<Area> {
    const data = ambil<Area[]>(
      await butuhKlien().from('areas').insert(input).select('*'),
      'Gagal menambah area',
    );
    const baris = data[0];
    if (!baris) gagal('Area tidak terbuat.', 'PGRST116');
    return baris;
  }

  async updateArea(id: string, patch: Partial<InputArea>): Promise<Area> {
    const data = ambil<Area[]>(
      await butuhKlien().from('areas').update(patch).eq('id', id).select('*'),
      'Gagal mengubah area',
    );
    const baris = data[0];
    if (!baris) gagal('Area tidak ditemukan atau ditolak policy RLS.', 'PGRST116');
    return baris;
  }

  async deleteArea(id: string): Promise<void> {
    const { error } = await butuhKlien().from('areas').delete().eq('id', id);
    if (error) gagal(`Gagal menghapus area: ${error.message}`, error.code);
  }

  async createPond(input: InputPond): Promise<Pond> {
    const data = ambil<Pond[]>(
      await butuhKlien().from('ponds').insert(input).select('*'),
      'Gagal menambah kolam',
    );
    const baris = data[0];
    if (!baris) gagal('Kolam tidak terbuat.', 'PGRST116');
    return baris;
  }

  async updatePond(id: string, patch: Partial<InputPond>): Promise<Pond> {
    const data = ambil<Pond[]>(
      await butuhKlien().from('ponds').update(patch).eq('id', id).select('*'),
      'Gagal mengubah kolam',
    );
    const baris = data[0];
    if (!baris) gagal('Kolam tidak ditemukan atau ditolak policy RLS.', 'PGRST116');
    return baris;
  }

  async deletePond(id: string): Promise<void> {
    const { error } = await butuhKlien().from('ponds').delete().eq('id', id);
    if (error) gagal(`Gagal menghapus kolam: ${error.message}`, error.code);
  }

  async createFeeder(input: InputFeeder): Promise<Feeder> {
    const data = ambil<Feeder[]>(
      await butuhKlien().from('feeders').insert(input).select('*'),
      'Gagal menambah feeder',
    );
    const baris = data[0];
    if (!baris) gagal('Feeder tidak terbuat.', 'PGRST116');
    return baris;
  }

  async updateFeeder(id: string, patch: Partial<InputFeeder>): Promise<Feeder> {
    const data = ambil<Feeder[]>(
      await butuhKlien().from('feeders').update(patch).eq('id', id).select('*'),
      'Gagal mengubah feeder',
    );
    const baris = data[0];
    if (!baris) gagal('Feeder tidak ditemukan atau ditolak policy RLS.', 'PGRST116');
    return baris;
  }

  async deleteFeeder(id: string): Promise<void> {
    const { error } = await butuhKlien().from('feeders').delete().eq('id', id);
    if (error) gagal(`Gagal menghapus feeder: ${error.message}`, error.code);
  }

  async createFeedStock(input: InputPersediaan): Promise<FeedStock> {
    const data = ambil<FeedStock[]>(
      await butuhKlien().from('feed_stock').insert(input).select('*'),
      'Gagal menambah catatan persediaan',
    );
    const baris = data[0];
    if (!baris) gagal('Catatan persediaan tidak terbuat.', 'PGRST116');
    return { ...baris, persen: stockPercent(baris.tinggi_wadah_cm, baris.jarak_cm) };
  }

  async deleteFeedStock(feederId: string): Promise<void> {
    const { error } = await butuhKlien().from('feed_stock').delete().eq('feeder_id', feederId);
    if (error) gagal(`Gagal menghapus catatan persediaan: ${error.message}`, error.code);
  }

  async updateFarm(id: string, patch: InputFarm): Promise<Farm> {
    const data = ambil<Farm[]>(
      await butuhKlien().from('farms').update(patch).eq('id', id).select('*'),
      'Gagal mengubah peternakan',
    );
    const baris = data[0];
    if (!baris) gagal('Peternakan tidak ditemukan atau ditolak policy RLS.', 'PGRST116');
    return baris;
  }

  async relationalQuery(farmId: string): Promise<JadwalLengkap[]> {
    const mentah = ambil<Baris[]>(
      await butuhKlien()
        .from('schedules')
        .select('id,waktu,takaran_g,aktif,pond_id,ponds(nama,areas(nama)),feeders(nama,device_key)')
        .eq('farm_id', farmId)
        .order('waktu'),
      'Gagal menjalankan relational query',
    );

    return mentah.map((b) => {
      const kolam = (b['ponds'] ?? {}) as { nama?: string; areas?: { nama?: string } };
      const feeder = (b['feeders'] ?? {}) as { nama?: string; device_key?: string };
      return {
        schedule_id: String(b['id']),
        waktu: String(b['waktu']).slice(0, 5),
        takaran_g: Number(b['takaran_g']),
        aktif: Boolean(b['aktif']),
        pond_id: String(b['pond_id']),
        pond_nama: kolam.nama ?? '(kolam terhapus)',
        area_nama: kolam.areas?.nama ?? '(area terhapus)',
        feeder_nama: feeder.nama ?? '(feeder terhapus)',
        device_key: feeder.device_key ?? '-',
      };
    });
  }

  async farmAggregate(farmId: string): Promise<AgregatPeternakan> {
    const data = ambil<AgregatPeternakan[]>(
      await butuhKlien().rpc('agregat_peternakan', { p_farm_id: farmId }),
      'Gagal menjalankan agregasi peternakan',
    );
    const baris = data[0];
    if (!baris) gagal('Agregasi tidak mengembalikan baris.', 'PGRST116');
    return baris;
  }

  async resetDemo(): Promise<void> {
    throw new RepoError(
      'Reset data demo hanya tersedia pada mode demo (tanpa Supabase).',
      'DEMO_ONLY',
    );
  }
}
