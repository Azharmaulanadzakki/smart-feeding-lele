import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from './App';
import { AuthProvider } from './lib/auth';
import { repo } from './lib/db';

/**
 * Uji asap antarmuka: alur masuk, dashboard, dan konfirmasi hapus jadwal.
 * Semua berjalan pada mode demo (localStorage), tanpa jaringan.
 */
function renderAplikasi(ruteAwal = '/') {
  return render(
    <MemoryRouter initialEntries={[ruteAwal]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  );
}

async function masukSebagaiOperator() {
  const user = userEvent.setup();
  renderAplikasi('/');
  const tombol = await screen.findByRole('button', { name: /^Masuk$/i });
  await user.click(tombol);
  await screen.findByRole('heading', { name: /^Dashboard$/i });
  return user;
}

describe('Alur masuk dan dashboard', () => {
  beforeEach(async () => {
    localStorage.clear();
    await repo.signOut();
    await repo.resetDemo();
  });

  it('mengarahkan pengunjung tanpa sesi ke halaman masuk', async () => {
    renderAplikasi('/');
    expect(await screen.findByRole('heading', { name: /Masuk ke akun Anda/i })).toBeInTheDocument();
  });

  it('masuk sebagai operator lalu menampilkan ringkasan tambak', async () => {
    await masukSebagaiOperator();
    expect(await screen.findByText(/Persediaan per feeder/i)).toBeInTheDocument();
    // Data seed: 6 feeder.
    expect(await screen.findByText(/6 feeder/i)).toBeInTheDocument();
  });

  it('menolak kata sandi yang salah dengan pesan yang tidak membocorkan akun', async () => {
    const user = userEvent.setup();
    renderAplikasi('/login');

    const sandi = document.querySelector('input[type="password"]');
    expect(sandi).toBeInstanceOf(HTMLInputElement);
    await user.clear(sandi as HTMLInputElement);
    await user.type(sandi as HTMLInputElement, 'salah-sekali');
    await user.click(screen.getByRole('button', { name: /^Masuk$/i }));

    const galat = await screen.findByRole('alert');
    expect(galat).toHaveTextContent(/Email atau kata sandi salah/i);
  });
});

describe('Konfirmasi tindakan berbahaya', () => {
  beforeEach(async () => {
    localStorage.clear();
    await repo.signOut();
    await repo.resetDemo();
  });

  it('meminta konfirmasi sebelum menghapus jadwal, dan batal tidak menghapus apa pun', async () => {
    const user = await masukSebagaiOperator();

    await user.click(screen.getByRole('link', { name: /Jadwal pakan/i }));
    expect(await screen.findByText(/Daftar jadwal/i)).toBeInTheDocument();

    const sebelum = await repo.listSchedules('FARM-1');

    // Buka menu aksi baris pertama, pilih hapus.
    const tombolAksi = await screen.findAllByRole('button', { name: /Aksi untuk jadwal/i });
    await user.click(tombolAksi[0] as HTMLElement);
    await user.click(await screen.findByRole('menuitem', { name: /Hapus jadwal/i }));

    // Dialog konfirmasi wajib muncul sebelum data dihapus.
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText(/Hapus jadwal ini\?/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/tidak dapat dibatalkan/i)).toBeInTheDocument();

    const sesudahBatal = await repo.listSchedules('FARM-1');
    expect(sesudahBatal).toHaveLength(sebelum.length);

    await user.click(within(dialog).getByRole('button', { name: /Batal/i }));
    const sesudah = await repo.listSchedules('FARM-1');
    expect(sesudah).toHaveLength(sebelum.length);
  });
});

describe('Laboratorium terpisah dari operasional', () => {
  beforeEach(async () => {
    localStorage.clear();
    await repo.signOut();
    await repo.resetDemo();
  });

  it('menu laboratorium membuka ikhtisar tujuh struktur data', async () => {
    const user = await masukSebagaiOperator();
    await user.click(screen.getByRole('link', { name: /Data Structure Lab/i }));
    expect(await screen.findByRole('heading', { name: /Data Structure Lab/i })).toBeInTheDocument();
    expect(await screen.findByText(/Laboratorium struktur data/i)).toBeInTheDocument();
  });

  it('alamat lama /stack dialihkan ke /lab/stack', async () => {
    await masukSebagaiOperator();
    const { unmount } = render(
      <MemoryRouter initialEntries={['/stack']}>
        <AuthProvider>
          <App />
        </AuthProvider>
      </MemoryRouter>,
    );
    expect(await screen.findByRole('heading', { name: /Stack/i })).toBeInTheDocument();
    unmount();
  });
});
