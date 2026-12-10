import { beforeEach, describe, expect, it } from 'vitest';
import { LocalRepo } from './db/localRepo';
import { cocokkanKataSandi } from './password';

/**
 * Pendaftaran: akun baru harus benar-benar bisa masuk, mendapat peran viewer,
 * dan kata sandinya tersimpan sebagai hash bcrypt.
 */
describe('pendaftaran akun', () => {
  let repo: LocalRepo;

  beforeEach(async () => {
    localStorage.clear();
    repo = new LocalRepo();
    await repo.resetDemo();
  });

  it('membuat akun baru dengan peran viewer dan kata sandi ter-hash', async () => {
    const hasil = await repo.daftar({
      nama: 'Andi Saputra',
      email: 'andi@tambak.id',
      kataSandi: 'tambak2026',
    });

    expect(hasil.butuhKonfirmasi).toBe(false);
    const anggota = await repo.listMembers('FARM-1');
    const baris = anggota.find((a) => a.email === 'andi@tambak.id');
    expect(baris?.peran).toBe('viewer');

    const db = JSON.parse(localStorage.getItem('sf:demo-db:v2') ?? '{}');
    const pengguna = db.users.find((u: { email: string }) => u.email === 'andi@tambak.id');
    expect(pengguna.password_hash).toMatch(/^\$2[aby]\$/);
    expect(pengguna.password_hash).not.toContain('tambak2026');
    expect(await cocokkanKataSandi('tambak2026', pengguna.password_hash)).toBe(true);
  });

  it('akun yang baru daftar dapat masuk', async () => {
    await repo.daftar({ nama: 'Andi', email: 'andi@tambak.id', kataSandi: 'tambak2026' });
    const sesi = await repo.signIn('andi@tambak.id', 'tambak2026');
    expect(sesi.email).toBe('andi@tambak.id');
    expect(sesi.peran).toBe('viewer');
  });

  it('menolak email ganda dan email tidak valid', async () => {
    await expect(
      repo.daftar({ nama: 'Duplikat', email: 'ADMIN@TAMBAK.ID', kataSandi: 'tambak2026' }),
    ).rejects.toThrow(/sudah terdaftar/);
    await expect(
      repo.daftar({ nama: 'Salah', email: 'bukan-email', kataSandi: 'tambak2026' }),
    ).rejects.toThrow(/email tidak valid/i);
  });

  it('menolak kata sandi yang lemah', async () => {
    await expect(
      repo.daftar({ nama: 'Andi', email: 'andi@tambak.id', kataSandi: 'lemah' }),
    ).rejects.toThrow(/minimal 8/);
    await expect(
      repo.daftar({ nama: 'Andi', email: 'andi@tambak.id', kataSandi: 'hanyahuruf' }),
    ).rejects.toThrow(/huruf dan angka/);
  });
});

describe('pengelolaan peran', () => {
  let repo: LocalRepo;

  beforeEach(async () => {
    localStorage.clear();
    repo = new LocalRepo();
    await repo.resetDemo();
    await repo.signIn('admin@tambak.id', 'admin123');
  });

  it('admin dapat menaikkan peran viewer menjadi operator', async () => {
    const anggota = await repo.listMembers('FARM-1');
    const viewer = anggota.find((a) => a.peran === 'viewer');
    const ubah = await repo.ubahPeranAnggota(viewer!.id, 'operator');
    expect(ubah.peran).toBe('operator');
  });

  it('admin terakhir tidak dapat diturunkan atau dihapus', async () => {
    const anggota = await repo.listMembers('FARM-1');
    const admin = anggota.find((a) => a.peran === 'admin')!;
    await expect(repo.ubahPeranAnggota(admin.id, 'operator')).rejects.toThrow(/minimal harus ada satu admin/i);
    await expect(repo.hapusAnggota(admin.id)).rejects.toThrow(/admin terakhir/i);
  });

  it('operator tidak dapat mengubah peran', async () => {
    await repo.signIn('operator@tambak.id', 'operator123');
    const anggota = await repo.listMembers('FARM-1');
    const viewer = anggota.find((a) => a.peran === 'viewer')!;
    await expect(repo.ubahPeranAnggota(viewer.id, 'operator')).rejects.toThrow(/row-level security/i);
  });

  it('admin dapat menghapus akun lain', async () => {
    const anggota = await repo.listMembers('FARM-1');
    const viewer = anggota.find((a) => a.peran === 'viewer')!;
    await repo.hapusAnggota(viewer.id);
    expect((await repo.listMembers('FARM-1')).some((a) => a.id === viewer.id)).toBe(false);
  });
});
