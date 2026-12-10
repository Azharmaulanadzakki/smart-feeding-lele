import { useSyncExternalStore } from 'react';
import { simulasiPemberian, type HasilPemberian } from './deviceSimulator';
import type { Repo } from './db/repo';
import type { DeviceCommand } from './types';

/**
 * Perangkat virtual.
 *
 * Aplikasi ini dijalankan sepenuhnya sebagai simulasi: tidak ada perangkat
 * fisik yang perlu tersambung. Setiap perintah yang masuk antrean diambil oleh
 * perangkat virtual ini, "dijalankan" memakai simulasiPemberian, lalu ditulis
 * kembali sebagai transaksi dan pembacaan persediaan.
 *
 * Alur yang ditiru sama dengan sketch ESP32:
 *   queued -> sent (klaim) -> servo & timbangan -> done + feed_transactions
 *
 * Klaim memakai syarat status = 'queued' di sisi database, sehingga dua tab
 * yang berjalan bersamaan tidak akan menjalankan perintah yang sama dua kali.
 */

const KUNCI_AKTIF = 'sf:simulator-perangkat';

let aktif = true;
let terakhir: HasilProses | null = null;

const pendengarStatus = new Set<() => void>();
const pendengarHasil = new Set<() => void>();

export interface HasilProses {
  perintah: DeviceCommand;
  hasil: HasilPemberian;
  waktu: string;
}

function bacaAktif(): boolean {
  try {
    return localStorage.getItem(KUNCI_AKTIF) !== '0';
  } catch {
    return true;
  }
}

aktif = bacaAktif();

export function simulatorAktif(): boolean {
  return aktif;
}

export function setSimulatorAktif(nilai: boolean): void {
  aktif = nilai;
  try {
    localStorage.setItem(KUNCI_AKTIF, nilai ? '1' : '0');
  } catch {
    // Penyimpanan tidak tersedia: status tetap berlaku di sesi ini.
  }
  for (const fn of pendengarStatus) fn();
}

export function subscribeSimulator(fn: () => void): () => void {
  pendengarStatus.add(fn);
  return () => pendengarStatus.delete(fn);
}

export function hasilTerakhir(): HasilProses | null {
  return terakhir;
}

export function subscribeHasil(fn: () => void): () => void {
  pendengarHasil.add(fn);
  return () => pendengarHasil.delete(fn);
}

export function useSimulatorAktif(): boolean {
  return useSyncExternalStore(subscribeSimulator, simulatorAktif, () => true);
}

export function useHasilSimulator(): HasilProses | null {
  return useSyncExternalStore(subscribeHasil, hasilTerakhir, () => null);
}

/** Seed tetap per perintah agar angka simulasi dapat diulang. */
function seedDariId(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i += 1) {
    h = (h * 31 + id.charCodeAt(i)) % 2_000_000_000;
  }
  return h;
}

/**
 * Ambil dan jalankan satu perintah terdepan. Mengembalikan null bila antrean
 * kosong atau perintah sudah diklaim pihak lain.
 */
export async function prosesSatuPerintah(repo: Repo, farmId: string): Promise<HasilProses | null> {
  const daftar = await repo.listCommands(farmId, 50);
  const berikut = daftar
    .filter((c) => c.status === 'queued')
    // Waktu bisa sama persis bila dua perintah dibuat dalam milidetik yang sama;
    // id dipakai sebagai penentu urutan agar hasilnya tetap dapat diulang.
    .sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id))[0];

  if (!berikut) return null;

  const diklaim = await repo.claimCommand(berikut.id);
  if (!diklaim) return null;

  const hasil = simulasiPemberian(diklaim.portion_g, { seed: seedDariId(diklaim.id) });

  if (hasil.status === 'failed') {
    await repo.setCommandStatus(diklaim.id, 'failed', { attempts: 1, pesan: hasil.pesan });
    const gagal: HasilProses = { perintah: diklaim, hasil, waktu: new Date().toISOString() };
    terakhir = gagal;
    for (const fn of pendengarHasil) fn();
    return gagal;
  }

  // Transaksi dicatat lebih dulu, lalu status ditutup menjadi done: bila salah
  // satu langkah gagal, perintah tidak tampak "selesai" tanpa jejak.
  await repo.createTransaction({
    farm_id: diklaim.farm_id,
    pond_id: diklaim.pond_id,
    feeder_id: diklaim.feeder_id,
    scheduled_g: diklaim.portion_g,
    measured_g: hasil.measured_g,
    delay_s: hasil.delay_s,
  });

  try {
    await repo.updateFeedStock(diklaim.feeder_id, hasil.jarak_cm);
  } catch {
    // Peran viewer tidak boleh menulis feed_stock; alur tetap dianggap selesai.
  }

  await repo.setCommandStatus(diklaim.id, 'done', { attempts: 1, pesan: null });

  const sukses: HasilProses = { perintah: diklaim, hasil, waktu: new Date().toISOString() };
  terakhir = sukses;
  for (const fn of pendengarHasil) fn();
  return sukses;
}

/** Jeda antar pemeriksaan antrean, milidetik. */
export const JEDA_POLL_MS = 4000;
