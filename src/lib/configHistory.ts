import { useSyncExternalStore } from 'react';
import { Stack } from '../ds/stack/Stack';

/**
 * Riwayat konfigurasi bersama (stack) yang dipakai dua tempat:
 *  - /schedules : setiap penyimpanan perubahan mendorong snapshot LAMA ke stack
 *  - /stack     : tombol undo melakukan pop lalu menerapkan snapshot ke database
 *
 * Stack disimpan sebagai singleton modul agar kedua halaman melihat riwayat yang
 * sama, dan dicerminkan ke localStorage supaya tidak hilang saat halaman dimuat
 * ulang. Pemulihan ke database tetap ditulis eksplisit di pemanggil (lihat
 * StackPage) — pop sendiri tidak membatalkan apa pun.
 */

export interface KonfigurasiJadwal {
  scheduleId: string;
  pondNama: string;
  waktu: string;
  takaran_g: number;
  aktif: boolean;
  diubahPada: string;
  diubahOleh: string;
}

const KUNCI_SIMPAN = 'sf:config-history:v1';
const BATAS_AWAL = 20;

function muatAwal(): KonfigurasiJadwal[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const mentah = localStorage.getItem(KUNCI_SIMPAN);
    if (!mentah) return [];
    const data: unknown = JSON.parse(mentah);
    if (!Array.isArray(data)) return [];
    return data.filter((x): x is KonfigurasiJadwal => {
      if (typeof x !== 'object' || x === null) return false;
      const k = x as Partial<KonfigurasiJadwal>;
      return typeof k.scheduleId === 'string' && typeof k.waktu === 'string';
    });
  } catch {
    return [];
  }
}

class ConfigHistoryStore {
  private stack = new Stack<KonfigurasiJadwal>({ maxSize: BATAS_AWAL });
  private pendengar = new Set<() => void>();
  private cache: KonfigurasiJadwal[] = [];

  constructor() {
    const awal = muatAwal();
    for (const k of awal.slice(-BATAS_AWAL)) {
      try {
        this.stack.push(k);
      } catch {
        break;
      }
    }
    this.cache = this.stack.display();
  }

  subscribe = (fn: () => void): (() => void) => {
    this.pendengar.add(fn);
    return () => {
      this.pendengar.delete(fn);
    };
  };

  getSnapshot = (): KonfigurasiJadwal[] => this.cache;

  get batas(): number {
    return this.stack.batas;
  }

  get ukuran(): number {
    return this.stack.size;
  }

  push(k: KonfigurasiJadwal): void {
    this.stack.push(k);
    this.simpan();
  }

  pop(): KonfigurasiJadwal | undefined {
    const hasil = this.stack.pop();
    this.simpan();
    return hasil;
  }

  peek(): KonfigurasiJadwal | undefined {
    return this.stack.peek();
  }

  clear(): void {
    this.stack.clear();
    this.simpan();
  }

  setMaxSize(batas: number): number {
    const dibuang = this.stack.setMaxSize(batas);
    this.simpan();
    return dibuang;
  }

  private simpan(): void {
    this.cache = this.stack.display();
    try {
      localStorage.setItem(KUNCI_SIMPAN, JSON.stringify(this.stack.toArray()));
    } catch {
      // Kuota penuh atau mode privat: riwayat tetap jalan di memori.
    }
    for (const fn of this.pendengar) fn();
  }
}

export const configHistory = new ConfigHistoryStore();

/** Hook React: daftar snapshot dari puncak ke dasar. */
export function useConfigHistory(): KonfigurasiJadwal[] {
  return useSyncExternalStore(configHistory.subscribe, configHistory.getSnapshot, configHistory.getSnapshot);
}

/** Ringkasan untuk ditampilkan di kepala panel. */
export function ringkasKonfigurasi(k: KonfigurasiJadwal): string {
  return `${k.pondNama} · ${k.waktu} · ${k.takaran_g} g`;
}
