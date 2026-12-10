/**
 * Linked list — riwayat transaksi pemberian pakan.
 *
 * Simpul dan pointer `next` ditulis eksplisit; tidak ada array yang dipakai
 * sebagai pengganti daftar. Transaksi terbaru ditambahkan di awal daftar supaya
 * tampil paling atas, sesuai kebiasaan riwayat.
 *
 * Struktur ini adalah lapisan kerja di memori: isinya disinkronkan dengan tabel
 * feed_transactions, dan tidak bertahan setelah aplikasi ditutup.
 *
 * Kompleksitas: insert di head O(1); insertAt O(n); search O(n); delete O(n);
 * traverse O(n). Ruang O(n).
 */

export class ListNode<T> {
  value: T;
  next: ListNode<T> | null;

  constructor(value: T, next: ListNode<T> | null = null) {
    this.value = value;
    this.next = next;
  }
}

export type Pembanding<T> = (a: T, b: T) => boolean;

const samaPersis = <T,>(a: T, b: T): boolean => a === b;

export class LinkedList<T> {
  private headNode: ListNode<T> | null = null;
  private jumlah = 0;

  /** Simpul pertama — diekspos agar penelusuran manual bisa ditunjukkan. */
  get head(): ListNode<T> | null {
    return this.headNode;
  }

  get size(): number {
    return this.jumlah;
  }

  isEmpty(): boolean {
    return this.jumlah === 0;
  }

  /** Tambah simpul di awal. O(1). */
  insertHead(value: T): number {
    this.headNode = new ListNode(value, this.headNode);
    this.jumlah += 1;
    return this.jumlah;
  }

  /**
   * Tambah simpul pada posisi tertentu. Indeks 0 berarti di awal.
   * O(n) karena harus berjalan ke simpul sebelum posisi sisip.
   */
  insertAt(index: number, value: T): number {
    if (!Number.isInteger(index) || index < 0 || index > this.jumlah) {
      throw new RangeError(`Posisi ${index} di luar jangkauan 0..${this.jumlah}.`);
    }
    if (index === 0) return this.insertHead(value);

    let sebelumnya = this.headNode;
    for (let i = 0; i < index - 1; i += 1) {
      if (!sebelumnya) break;
      sebelumnya = sebelumnya.next;
    }
    if (!sebelumnya) throw new RangeError(`Posisi ${index} tidak dapat dijangkau.`);

    sebelumnya.next = new ListNode(value, sebelumnya.next);
    this.jumlah += 1;
    return this.jumlah;
  }

  /** Hapus simpul pertama yang nilainya cocok. O(n). */
  delete(value: T, samaDengan: Pembanding<T> = samaPersis): boolean {
    let sebelumnya: ListNode<T> | null = null;
    let kini = this.headNode;

    while (kini) {
      if (samaDengan(kini.value, value)) {
        if (sebelumnya) sebelumnya.next = kini.next;
        else this.headNode = kini.next;
        this.jumlah -= 1;
        return true;
      }
      sebelumnya = kini;
      kini = kini.next;
    }
    return false;
  }

  /** Hapus simpul pada posisi tertentu; mengembalikan nilainya. O(n). */
  deleteAt(index: number): T | undefined {
    if (index < 0 || index >= this.jumlah) return undefined;
    if (index === 0) {
      const nilai = this.headNode?.value;
      this.headNode = this.headNode?.next ?? null;
      this.jumlah -= 1;
      return nilai;
    }
    let sebelumnya = this.headNode;
    for (let i = 0; i < index - 1; i += 1) {
      if (!sebelumnya) return undefined;
      sebelumnya = sebelumnya.next;
    }
    const target = sebelumnya?.next;
    if (!sebelumnya || !target) return undefined;
    sebelumnya.next = target.next;
    this.jumlah -= 1;
    return target.value;
  }

  /** Cari posisi simpul; -1 bila tidak ada. O(n). */
  search(value: T, samaDengan: Pembanding<T> = samaPersis): number {
    let kini = this.headNode;
    let i = 0;
    while (kini) {
      if (samaDengan(kini.value, value)) return i;
      kini = kini.next;
      i += 1;
    }
    return -1;
  }

  /** Cari simpul pertama yang memenuhi predikat. O(n). */
  find(predikat: (value: T) => boolean): T | undefined {
    let kini = this.headNode;
    while (kini) {
      if (predikat(kini.value)) return kini.value;
      kini = kini.next;
    }
    return undefined;
  }

  /** Telusuri seluruh simpul dari head ke ekor. O(n). */
  traverse(): T[] {
    const keluaran: T[] = [];
    let kini = this.headNode;
    while (kini) {
      keluaran.push(kini.value);
      kini = kini.next;
    }
    return keluaran;
  }

  clear(): void {
    this.headNode = null;
    this.jumlah = 0;
  }
}
