import { describe, expect, it } from 'vitest';
import { BCRYPT_ROUNDS, cocokkanKataSandi, hashKataSandi, validasiKataSandi } from './password';

/**
 * Uji penanganan kata sandi. Hash yang dipakai seed harus benar-benar cocok
 * dengan kata sandi demo, dan tidak boleh ada kata sandi yang tersimpan apa adanya.
 */
describe('bcrypt', () => {
  it('hash lalu cocokkan mengembalikan true untuk kata sandi yang sama', async () => {
    const hash = await hashKataSandi('rahasia123');
    expect(hash.startsWith('$2')).toBe(true);
    expect(await cocokkanKataSandi('rahasia123', hash)).toBe(true);
  });

  it('menolak kata sandi yang salah', async () => {
    const hash = await hashKataSandi('rahasia123');
    expect(await cocokkanKataSandi('rahasia124', hash)).toBe(false);
    expect(await cocokkanKataSandi('', hash)).toBe(false);
  });

  it('menghasilkan salt berbeda untuk kata sandi yang sama', async () => {
    const a = await hashKataSandi('rahasia123');
    const b = await hashKataSandi('rahasia123');
    expect(a).not.toBe(b);
    expect(await cocokkanKataSandi('rahasia123', a)).toBe(true);
    expect(await cocokkanKataSandi('rahasia123', b)).toBe(true);
  });

  it('tidak melempar untuk hash yang rusak, cukup mengembalikan false', async () => {
    expect(await cocokkanKataSandi('apa pun', 'bukan-hash')).toBe(false);
  });

  it('memakai cost 10 sesuai BCRYPT_ROUNDS', () => {
    expect(BCRYPT_ROUNDS).toBe(10);
  });
});

describe('hash pada data seed', () => {
  const SEED: { email: string; kataSandi: string; hash: string }[] = [
    {
      email: 'admin@tambak.id',
      kataSandi: 'admin123',
      hash: '$2b$10$85baKX069warCUaUvUUKb..Q7wTZbCdS8JXPDia9I/Ck63ttW7nJK',
    },
    {
      email: 'operator@tambak.id',
      kataSandi: 'operator123',
      hash: '$2b$10$6/kVY6fSCNGlOWZVXbpLSuuzfdRUTvTJz.pQ7xWwz92S9nQQd.rr.',
    },
    {
      email: 'viewer@tambak.id',
      kataSandi: 'viewer123',
      hash: '$2b$10$vz754kH9VLHNyFMDcOrozus1JSpNwWRkB00Wzl6Sm3HIfa80yugYm',
    },
  ];

  it.each(SEED)('hash $email cocok dengan kata sandi demonya', async ({ kataSandi, hash }) => {
    expect(await cocokkanKataSandi(kataSandi, hash)).toBe(true);
  });

  it.each(SEED)('hash $email tidak menyimpan kata sandi apa adanya', ({ kataSandi, hash }) => {
    expect(hash).not.toContain(kataSandi);
    expect(hash.startsWith('$2b$10$')).toBe(true);
  });
});

describe('kebijakan kata sandi', () => {
  it('menerima kata sandi yang memuat huruf dan angka, minimal 8 karakter', () => {
    expect(validasiKataSandi('tambak2026').valid).toBe(true);
  });

  it('menolak kata sandi terlalu pendek', () => {
    const hasil = validasiKataSandi('lele1');
    expect(hasil.valid).toBe(false);
    expect(hasil.pesan).toMatch(/minimal 8/);
  });

  it('menolak kata sandi tanpa angka atau tanpa huruf', () => {
    expect(validasiKataSandi('hanyahuruf').valid).toBe(false);
    expect(validasiKataSandi('12345678').valid).toBe(false);
  });
});
