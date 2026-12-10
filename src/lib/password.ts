import { compare, hash } from 'bcryptjs';

/**
 * Penanganan kata sandi.
 *
 * Produksi (Supabase): kata sandi dikirim lewat HTTPS ke Supabase Auth dan
 * di-hash dengan bcrypt di server (GoTrue). Frontend tidak pernah melihat hash.
 *
 * Mode demo (tanpa backend): verifikasi bcrypt dilakukan di peramban terhadap
 * hash yang tersimpan pada data demo. Ini hanya untuk memperagakan alur, BUKAN
 * pengganti hashing di server — hash di peramban dapat dibaca siapa pun yang
 * membuka DevTools.
 */

export const BCRYPT_ROUNDS = 10;

/** Panjang minimum kata sandi yang diterima aplikasi. */
export const PANJANG_MINIMAL = 8;

export interface HasilValidasi {
  valid: boolean;
  pesan?: string;
}

/** Aturan kata sandi minimum sebelum dikirim ke server. */
export function validasiKataSandi(kataSandi: string): HasilValidasi {
  if (kataSandi.length < PANJANG_MINIMAL) {
    return { valid: false, pesan: `Kata sandi minimal ${PANJANG_MINIMAL} karakter.` };
  }
  if (!/[a-zA-Z]/.test(kataSandi) || !/[0-9]/.test(kataSandi)) {
    return { valid: false, pesan: 'Kata sandi harus memuat huruf dan angka.' };
  }
  return { valid: true };
}

/** Buat hash bcrypt. Dipakai untuk seed data demo dan pembuatan akun. */
export async function hashKataSandi(kataSandi: string): Promise<string> {
  return hash(kataSandi, BCRYPT_ROUNDS);
}

/**
 * Bandingkan kata sandi dengan hash bcrypt.
 * Selalu mengembalikan boolean; galat internal tidak membocorkan detail.
 */
export async function cocokkanKataSandi(kataSandi: string, hashTersimpan: string): Promise<boolean> {
  try {
    return await compare(kataSandi, hashTersimpan);
  } catch {
    return false;
  }
}
