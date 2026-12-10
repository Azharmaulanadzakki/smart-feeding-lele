import { describe, expect, it } from 'vitest';
import { LinkedList } from './LinkedList';

interface Transaksi {
  id: string;
  kolam: string;
  gram: number;
}

const trx = (id: string, kolam: string, gram: number): Transaksi => ({ id, kolam, gram });

describe('LinkedList — simpul dan pointer', () => {
  it('mulai kosong dengan head null', () => {
    const l = new LinkedList<Transaksi>();
    expect(l.isEmpty()).toBe(true);
    expect(l.head).toBeNull();
    expect(l.size).toBe(0);
    expect(l.traverse()).toEqual([]);
  });

  it('insertHead membentuk rantai simpul yang benar', () => {
    const l = new LinkedList<Transaksi>();
    l.insertHead(trx('T1', 'Kolam A1', 250));
    l.insertHead(trx('T2', 'Kolam A2', 220));

    expect(l.size).toBe(2);
    expect(l.head?.value.id).toBe('T2');
    expect(l.head?.next?.value.id).toBe('T1');
    expect(l.head?.next?.next).toBeNull();
  });

  it('transaksi terbaru tampil pertama', () => {
    const l = new LinkedList<Transaksi>();
    l.insertHead(trx('T1', 'Kolam A1', 250));
    l.insertHead(trx('T2', 'Kolam A2', 220));
    l.insertHead(trx('T3', 'Kolam B1', 280));
    expect(l.traverse().map((t) => t.id)).toEqual(['T3', 'T2', 'T1']);
  });

  it('insertAt menyisipkan pada posisi yang diminta', () => {
    const l = new LinkedList<Transaksi>();
    l.insertHead(trx('T1', 'Kolam A1', 250));
    l.insertHead(trx('T3', 'Kolam B1', 280));
    l.insertAt(1, trx('T2', 'Kolam A2', 220));
    expect(l.traverse().map((t) => t.id)).toEqual(['T3', 'T2', 'T1']);
  });

  it('insertAt di akhir menambah di ekor', () => {
    const l = new LinkedList<Transaksi>();
    l.insertHead(trx('T1', 'Kolam A1', 250));
    l.insertAt(1, trx('T2', 'Kolam A2', 220));
    expect(l.traverse().map((t) => t.id)).toEqual(['T1', 'T2']);
  });

  it('insertAt menolak posisi di luar jangkauan', () => {
    const l = new LinkedList<Transaksi>();
    expect(() => l.insertAt(1, trx('X', 'Kolam X', 1))).toThrow(RangeError);
    l.insertHead(trx('T1', 'Kolam A1', 250));
    expect(() => l.insertAt(5, trx('X', 'Kolam X', 1))).toThrow(RangeError);
    expect(() => l.insertAt(-1, trx('X', 'Kolam X', 1))).toThrow(RangeError);
  });
});

describe('LinkedList — pencarian dan penghapusan', () => {
  function daftarTiga() {
    const l = new LinkedList<Transaksi>();
    l.insertHead(trx('T1', 'Kolam A1', 250));
    l.insertHead(trx('T2', 'Kolam A2', 220));
    l.insertHead(trx('T3', 'Kolam B1', 280));
    return l;
  }

  it('search mengembalikan posisi atau -1', () => {
    const l = daftarTiga();
    expect(l.search(trx('T2', 'Kolam A2', 220), (a, b) => a.id === b.id)).toBe(1);
    expect(l.search(trx('T9', '-', 0), (a, b) => a.id === b.id)).toBe(-1);
  });

  it('delete menghapus simpul di tengah dan menyambung ulang pointer', () => {
    const l = daftarTiga();
    const terhapus = l.delete(trx('T2', 'Kolam A2', 220), (a, b) => a.id === b.id);
    expect(terhapus).toBe(true);
    expect(l.traverse().map((t) => t.id)).toEqual(['T3', 'T1']);
    expect(l.head?.next?.value.id).toBe('T1');
    expect(l.size).toBe(2);
  });

  it('delete di head memindahkan head ke simpul berikutnya', () => {
    const l = daftarTiga();
    l.delete(trx('T3', 'Kolam B1', 280), (a, b) => a.id === b.id);
    expect(l.head?.value.id).toBe('T2');
    expect(l.size).toBe(2);
  });

  it('delete nilai yang tidak ada mengembalikan false tanpa mengubah isi', () => {
    const l = daftarTiga();
    expect(l.delete(trx('T9', '-', 0), (a, b) => a.id === b.id)).toBe(false);
    expect(l.size).toBe(3);
  });

  it('deleteAt mengembalikan nilai dan memperbarui ukuran', () => {
    const l = daftarTiga();
    expect(l.deleteAt(0)?.id).toBe('T3');
    expect(l.deleteAt(1)?.id).toBe('T1');
    expect(l.traverse().map((t) => t.id)).toEqual(['T2']);
  });

  it('deleteAt di luar jangkauan mengembalikan undefined', () => {
    const l = daftarTiga();
    expect(l.deleteAt(5)).toBeUndefined();
    expect(l.size).toBe(3);
  });

  it('find memakai predikat, bukan kesamaan referensi', () => {
    const l = daftarTiga();
    expect(l.find((t) => t.gram > 250)?.id).toBe('T3');
    expect(l.find((t) => t.gram > 999)).toBeUndefined();
  });

  it('clear mengosongkan daftar', () => {
    const l = daftarTiga();
    l.clear();
    expect(l.isEmpty()).toBe(true);
    expect(l.head).toBeNull();
  });
});

describe('LinkedList — skenario Tabel 4', () => {
  it('tiga transaksi ditambah, satu dihapus, lalu ditelusuri', () => {
    const l = new LinkedList<Transaksi>();
    l.insertHead(trx('TRX-001', 'Kolam A1', 250));
    l.insertHead(trx('TRX-002', 'Kolam A2', 220));
    l.insertHead(trx('TRX-003', 'Kolam B1', 280));

    // Transaksi terbaru tampil pertama.
    expect(l.traverse()[0]?.id).toBe('TRX-003');

    l.delete(trx('TRX-002', 'Kolam A2', 220), (a, b) => a.id === b.id);

    const akhir = l.traverse().map((t) => t.id);
    expect(akhir).toEqual(['TRX-003', 'TRX-001']);
    expect(akhir).not.toContain('TRX-002');
  });
});
