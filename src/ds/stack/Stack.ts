/**
 * Stack — riwayat konfigurasi dan pembatalan perubahan (undo).
 *
 * Dipakai pada sistem ini untuk menyimpan salinan konfigurasi jadwal/takaran
 * SEBELUM diubah. Saat pengguna memilih undo, salinan teratas di-pop lalu
 * diterapkan kembali ke database. Operasi pop sendiri hanya mengeluarkan
 * elemen dari struktur; pemulihan ke database ditulis eksplisit di
 * src/ds/stack/StackPage.tsx (lihat juga stack.md).
 *
 * Kompleksitas: push, pop, peek O(1); display O(n).
 */

export class StackPenuhError extends Error {
  constructor(batas: number) {
    super(`Stack sudah mencapai batas kedalaman ${batas}.`);
    this.name = 'StackPenuhError';
  }
}

export interface StackOptions {
  /** Kedalaman maksimum. Bila terlampaui, push melempar StackPenuhError. */
  maxSize?: number;
}

export class Stack<T> {
  private readonly items: T[] = [];
  private maxSize: number;

  constructor(options: StackOptions = {}) {
    const batas = options.maxSize ?? 50;
    if (!Number.isInteger(batas) || batas <= 0) {
      throw new RangeError('maxSize harus bilangan bulat positif.');
    }
    this.maxSize = batas;
  }

  /** Tambah elemen di puncak. O(1). */
  push(item: T): number {
    if (this.isFull()) {
      throw new StackPenuhError(this.maxSize);
    }
    this.items.push(item);
    return this.items.length;
  }

  /** Ambil dan hapus elemen puncak. O(1). Kosong -> undefined. */
  pop(): T | undefined {
    return this.items.pop();
  }

  /** Lihat elemen puncak tanpa menghapus. O(1). */
  peek(): T | undefined {
    return this.items[this.items.length - 1];
  }

  isEmpty(): boolean {
    return this.items.length === 0;
  }

  isFull(): boolean {
    return this.items.length >= this.maxSize;
  }

  get size(): number {
    return this.items.length;
  }

  get batas(): number {
    return this.maxSize;
  }

  /** Ubah batas kedalaman. Bila batas baru < ukuran sekarang, elemen teratas dibuang. */
  setMaxSize(batas: number): number {
    if (!Number.isInteger(batas) || batas <= 0) {
      throw new RangeError('maxSize harus bilangan bulat positif.');
    }
    this.maxSize = batas;    let dibuang = 0;
    while (this.items.length > batas) {
      this.items.pop();
      dibuang += 1;
    }
    return dibuang;
  }

  /** Daftar isi dari puncak ke dasar — urutan yang dilihat pengguna. O(n). */
  display(): T[] {
    return [...this.items].reverse();
  }

  /** Daftar isi dari dasar ke puncak — urutan penyimpanan internal. O(n). */
  toArray(): T[] {
    return [...this.items];
  }

  clear(): void {
    this.items.length = 0;
  }
}
