/**
 * Queue — antrean perintah pemberian pakan (FIFO).
 *
 * Perintah dari jadwal maupun tombol manual masuk ke antrean. Worker mengambil
 * satu perintah terdepan, menuliskannya ke tabel device_commands, lalu menunggu
 * status selesai sebelum mengambil perintah berikutnya.
 *
 * Implementasi memakai penanda `head` agar dequeue tidak perlu menggeser seluruh
 * array (O(1) amortisasi), dengan pemadatan berkala supaya memori tidak tumbuh.
 *
 * Kompleksitas: enqueue O(1), dequeue O(1) amortisasi, front O(1), display O(n).
 */

export class Queue<T> {
  private items: T[] = [];
  private head = 0;

  /** Tambah elemen di belakang antrean. O(1). */
  enqueue(item: T): number {
    this.items.push(item);
    return this.size;
  }

  /** Ambil elemen terdepan. O(1) amortisasi. Kosong -> undefined. */
  dequeue(): T | undefined {
    if (this.isEmpty()) return undefined;
    const item = this.items[this.head];
    this.head += 1;
    this.padatkan();
    return item;
  }

  /** Lihat elemen terdepan tanpa mengeluarkan. O(1). */
  front(): T | undefined {
    if (this.isEmpty()) return undefined;
    return this.items[this.head];
  }

  /** Lihat elemen paling belakang tanpa mengeluarkan. O(1). */
  rear(): T | undefined {
    if (this.isEmpty()) return undefined;
    return this.items[this.items.length - 1];
  }

  isEmpty(): boolean {
    return this.size === 0;
  }

  get size(): number {
    return this.items.length - this.head;
  }

  /** Isi antrean dari depan ke belakang. O(n). */
  display(): T[] {
    return this.items.slice(this.head);
  }

  clear(): void {
    this.items = [];
    this.head = 0;
  }

  /** Buang sel-sel yang sudah keluar agar array tidak tumbuh tanpa batas. */
  private padatkan(): void {
    if (this.head > 32 && this.head * 2 >= this.items.length) {
      this.items = this.items.slice(this.head);
      this.head = 0;
    }
  }
}
