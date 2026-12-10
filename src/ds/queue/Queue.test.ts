import { describe, expect, it } from 'vitest';
import { Queue } from './Queue';

describe('Queue — operasi dasar', () => {
  it('mulai kosong', () => {
    const q = new Queue<number>();
    expect(q.isEmpty()).toBe(true);
    expect(q.size).toBe(0);
    expect(q.front()).toBeUndefined();
    expect(q.dequeue()).toBeUndefined();
  });

  it('enqueue menambah di belakang dan mengembalikan ukuran', () => {
    const q = new Queue<string>();
    expect(q.enqueue('a')).toBe(1);
    expect(q.enqueue('b')).toBe(2);
    expect(q.front()).toBe('a');
    expect(q.rear()).toBe('b');
  });

  it('dequeue mengikuti FIFO', () => {
    const q = new Queue<number>();
    q.enqueue(1);
    q.enqueue(2);
    q.enqueue(3);
    expect(q.dequeue()).toBe(1);
    expect(q.dequeue()).toBe(2);
    expect(q.dequeue()).toBe(3);
    expect(q.isEmpty()).toBe(true);
  });

  it('front tidak mengeluarkan elemen', () => {
    const q = new Queue<string>();
    q.enqueue('perintah-1');
    expect(q.front()).toBe('perintah-1');
    expect(q.size).toBe(1);
  });

  it('display mengembalikan urutan depan ke belakang', () => {
    const q = new Queue<string>();
    q.enqueue('a');
    q.enqueue('b');
    q.enqueue('c');
    expect(q.display()).toEqual(['a', 'b', 'c']);
  });

  it('display mengembalikan salinan', () => {
    const q = new Queue<number>();
    q.enqueue(1);
    const tampil = q.display();
    tampil.push(9);
    expect(q.size).toBe(1);
  });

  it('memadatkan array saat elemen depan sudah banyak keluar', () => {
    const q = new Queue<number>();
    for (let i = 0; i < 100; i += 1) q.enqueue(i);
    for (let i = 0; i < 70; i += 1) expect(q.dequeue()).toBe(i);
    expect(q.size).toBe(30);
    expect(q.front()).toBe(70);
    expect(q.display()).toEqual(Array.from({ length: 30 }, (_, i) => i + 70));
  });

  it('clear mengosongkan antrean', () => {
    const q = new Queue<number>();
    q.enqueue(1);
    q.enqueue(2);
    q.clear();
    expect(q.isEmpty()).toBe(true);
    expect(q.size).toBe(0);
  });
});

describe('Queue — skenario Tabel 4 (tiga perintah berbeda kolam)', () => {
  interface Perintah {
    id: string;
    kolam: string;
    takaran: number;
  }

  it('dilaksanakan sesuai urutan masuk', () => {
    const q = new Queue<Perintah>();
    q.enqueue({ id: 'CMD-1', kolam: 'Kolam A1', takaran: 250 });
    q.enqueue({ id: 'CMD-2', kolam: 'Kolam A2', takaran: 220 });
    q.enqueue({ id: 'CMD-3', kolam: 'Kolam B1', takaran: 280 });

    const urutan: string[] = [];
    while (!q.isEmpty()) {
      const p = q.dequeue();
      if (p) urutan.push(p.kolam);
    }

    expect(urutan).toEqual(['Kolam A1', 'Kolam A2', 'Kolam B1']);
  });

  it('perintah yang masuk saat antrean berjalan tetap di belakang', () => {
    const q = new Queue<string>();
    q.enqueue('A');
    q.enqueue('B');
    expect(q.dequeue()).toBe('A');
    q.enqueue('C');
    expect(q.display()).toEqual(['B', 'C']);
  });
});
