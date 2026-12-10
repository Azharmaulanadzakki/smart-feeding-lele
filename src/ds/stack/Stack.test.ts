import { describe, expect, it } from 'vitest';
import { Stack, StackPenuhError } from './Stack';

describe('Stack — operasi dasar', () => {
  it('mulai dalam keadaan kosong', () => {
    const s = new Stack<number>();
    expect(s.isEmpty()).toBe(true);
    expect(s.size).toBe(0);
    expect(s.peek()).toBeUndefined();
    expect(s.pop()).toBeUndefined();
  });

  it('push menambah di puncak dan mengembalikan ukuran baru', () => {
    const s = new Stack<string>();
    expect(s.push('a')).toBe(1);
    expect(s.push('b')).toBe(2);
    expect(s.size).toBe(2);
    expect(s.peek()).toBe('b');
  });

  it('pop mengikuti LIFO', () => {
    const s = new Stack<number>();
    s.push(1);
    s.push(2);
    s.push(3);
    expect(s.pop()).toBe(3);
    expect(s.pop()).toBe(2);
    expect(s.pop()).toBe(1);
    expect(s.isEmpty()).toBe(true);
  });

  it('peek tidak mengubah isi', () => {
    const s = new Stack<string>();
    s.push('konfigurasi-1');
    expect(s.peek()).toBe('konfigurasi-1');
    expect(s.size).toBe(1);
  });

  it('display menampilkan puncak lebih dulu', () => {
    const s = new Stack<number>();
    s.push(1);
    s.push(2);
    s.push(3);
    expect(s.display()).toEqual([3, 2, 1]);
    expect(s.toArray()).toEqual([1, 2, 3]);
  });

  it('display mengembalikan salinan, bukan referensi internal', () => {
    const s = new Stack<number>();
    s.push(1);
    const tampilan = s.display();
    tampilan.push(99);
    expect(s.size).toBe(1);
  });
});

describe('Stack — batas kedalaman (maxSize)', () => {
  it('menolak push saat penuh', () => {
    const s = new Stack<number>({ maxSize: 2 });
    s.push(1);
    s.push(2);
    expect(s.isFull()).toBe(true);
    expect(() => s.push(3)).toThrow(StackPenuhError);
    expect(s.size).toBe(2);
  });

  it('pesan galat menyebut batas yang dipakai', () => {
    const s = new Stack<number>({ maxSize: 3 });
    s.push(1);
    s.push(2);
    s.push(3);
    expect(() => s.push(4)).toThrow(/batas kedalaman 3/);
  });

  it('menolak maxSize yang tidak masuk akal', () => {
    expect(() => new Stack<number>({ maxSize: 0 })).toThrow(RangeError);
    expect(() => new Stack<number>({ maxSize: -1 })).toThrow(RangeError);
    expect(() => new Stack<number>({ maxSize: 2.5 })).toThrow(RangeError);
  });

  it('memperkecil batas membuang elemen teratas', () => {
    const s = new Stack<number>({ maxSize: 5 });
    s.push(1);
    s.push(2);
    s.push(3);
    s.push(4);
    const dibuang = s.setMaxSize(2);
    expect(dibuang).toBe(2);
    expect(s.toArray()).toEqual([1, 2]);
  });

  it('memperbesar batas mengizinkan push lagi', () => {
    const s = new Stack<number>({ maxSize: 1 });
    s.push(1);
    s.setMaxSize(2);
    expect(s.push(2)).toBe(2);
  });
});

describe('Stack — skenario undo pada naskah (Tabel 4)', () => {
  interface Konfigurasi {
    jadwal: string;
    takaran: number;
  }

  it('dua perubahan lalu satu undo mengembalikan versi sebelum perubahan terakhir', () => {
    const riwayat = new Stack<Konfigurasi>({ maxSize: 20 });
    const awal: Konfigurasi = { jadwal: '06:00', takaran: 250 };

    // Perubahan 1: 06:00 -> 07:00, snapshot lama masuk stack.
    riwayat.push({ ...awal });
    let aktif: Konfigurasi = { jadwal: '07:00', takaran: 250 };

    // Perubahan 2: takaran 250 -> 300, snapshot sebelum perubahan masuk stack.
    riwayat.push({ ...aktif });
    aktif = { jadwal: '07:00', takaran: 300 };

    // Undo sekali: pop lalu terapkan eksplisit.
    const dipulihkan = riwayat.pop();
    expect(dipulihkan).toBeDefined();
    aktif = dipulihkan as Konfigurasi;

    expect(aktif).toEqual({ jadwal: '07:00', takaran: 250 });
    expect(riwayat.size).toBe(1);
    expect(riwayat.peek()).toEqual({ jadwal: '06:00', takaran: 250 });
  });

  it('undo pada stack kosong tidak mengubah apa pun', () => {
    const riwayat = new Stack<Konfigurasi>();
    expect(riwayat.pop()).toBeUndefined();
    expect(riwayat.size).toBe(0);
  });

  it('clear mengosongkan riwayat', () => {
    const s = new Stack<number>();
    s.push(1);
    s.push(2);
    s.clear();
    expect(s.isEmpty()).toBe(true);
  });
});
