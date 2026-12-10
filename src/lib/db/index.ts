import { supabaseTerkonfigurasi } from '../supabase';
import { LocalRepo } from './localRepo';
import { SupabaseRepo } from './supabaseRepo';
import type { Repo } from './repo';

/**
 * Satu-satunya pintu masuk lapisan data.
 *
 * Bila kredensial Supabase terisi, aplikasi memakai Supabase. Bila tidak,
 * aplikasi berjalan dalam mode demo lokal.
 *
 * Saat unit test, repositori SELALU lokal: suite tidak boleh menyentuh jaringan
 * atau data sungguhan, meskipun .env berisi kredensial proyek.
 */
const sedangDiuji = import.meta.env.MODE === 'test';

export const repo: Repo = supabaseTerkonfigurasi && !sedangDiuji ? new SupabaseRepo() : new LocalRepo();

export { AKUN_DEMO } from './localRepo';
export { RepoError } from './repo';
export type { Repo, InputJadwal, InputPerintah, InputSnapshot, InputTransaksi } from './repo';
export { RlsError, MATRIKS_AKSES, boleh, relationalQuery, agregatPeternakan } from '../../ds/database/Database';
