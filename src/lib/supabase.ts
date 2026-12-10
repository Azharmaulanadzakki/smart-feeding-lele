import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Klien Supabase untuk frontend.
 *
 * Kunci yang dipakai HANYA kunci publik (publishable key, dahulu disebut anon
 * key). Kunci ini memang dirancang untuk dikirim ke peramban; keamanan data
 * dijaga oleh Row Level Security di server, bukan oleh kerahasiaan kunci.
 *
 * Kunci rahasia (secret key / service_role) TIDAK BOLEH ada di berkas ini,
 * di .env, maupun di bundel frontend: kunci itu melewati seluruh policy RLS.
 */

const url = (import.meta.env.VITE_SUPABASE_URL ?? '').trim().replace(/\/+$/, '');

/** Nama baru (publishable) diutamakan, dengan cadangan nama lama (anon). */
const kunciPublik = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ??
  import.meta.env.VITE_SUPABASE_ANON_KEY ??
  ''
).trim();

export const supabaseTerkonfigurasi: boolean = Boolean(url && kunciPublik);

export const supabase: SupabaseClient | null = supabaseTerkonfigurasi
  ? createClient(url, kunciPublik, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export function butuhKlien(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      'Supabase belum dikonfigurasi. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_PUBLISHABLE_KEY pada .env.',
    );
  }
  return supabase;
}
