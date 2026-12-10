/**
 * Graph — lokasi peternakan dan jalur distribusi pakan.
 *
 * Representasi: adjacency list, yaitu Map dari id titik ke daftar sisi
 * { to, weight }. Graf contoh bersifat tidak berarah (jalan tambak dua arah),
 * tetapi addEdge menyediakan opsi berarah.
 *
 * Algoritma:
 *  - BFS  : O(V + E)
 *  - DFS  : O(V + E)
 *  - Dijkstra dengan min-heap: O((V + E) log V)
 *
 * Setiap langkah relaksasi direkam agar dapat disorot pada visualisasi.
 */

export interface Edge {
  to: string;
  weight: number;
}

export interface RelaxStep {
  urutan: number;
  dari: string;
  ke: string;
  bobot: number;
  jarakLama: number;
  jarakBaru: number;
  diperbaiki: boolean;
  ukuranHeap: number;
}

export interface HasilDijkstra {
  jarak: number;
  jalur: string[];
  langkah: RelaxStep[];
  /** Titik yang sudah dikeluarkan dari heap (jarak final). */
  selesai: string[];
}

export class GraphError extends Error {
  constructor(pesan: string) {
    super(pesan);
    this.name = 'GraphError';
  }
}

/** Min-heap sederhana untuk pasangan (id, jarak). */
export class MinHeap {
  private data: { id: string; jarak: number }[] = [];

  get size(): number {
    return this.data.length;
  }

  push(id: string, jarak: number): void {
    this.data.push({ id, jarak });
    this.naik(this.data.length - 1);
  }

  pop(): { id: string; jarak: number } | undefined {
    if (this.data.length === 0) return undefined;
    const puncak = this.data[0];
    const akhir = this.data.pop();
    if (this.data.length > 0 && akhir) {
      this.data[0] = akhir;
      this.turun(0);
    }
    return puncak;
  }

  private naik(i: number): void {
    while (i > 0) {
      const induk = Math.floor((i - 1) / 2);
      const a = this.data[i];
      const b = this.data[induk];
      if (!a || !b || b.jarak <= a.jarak) break;
      this.data[i] = b;
      this.data[induk] = a;
      i = induk;
    }
  }

  private turun(i: number): void {
    const n = this.data.length;
    for (;;) {
      const kiri = 2 * i + 1;
      const kanan = 2 * i + 2;
      let kecil = i;
      const a = this.data[kecil];
      const b = this.data[kiri];
      const c = this.data[kanan];
      if (kiri < n && a && b && b.jarak < a.jarak) kecil = kiri;
      const d = this.data[kecil];
      if (kanan < n && d && c && c.jarak < d.jarak) kecil = kanan;
      if (kecil === i) break;
      const tmp = this.data[i];
      const ganti = this.data[kecil];
      if (!tmp || !ganti) break;
      this.data[i] = ganti;
      this.data[kecil] = tmp;
      i = kecil;
    }
  }
}

export class Graph {
  private adj = new Map<string, Edge[]>();

  addVertex(id: string): void {
    if (!this.adj.has(id)) this.adj.set(id, []);
  }

  hasVertex(id: string): boolean {
    return this.adj.has(id);
  }

  addEdge(a: string, b: string, weight: number, directed = false): void {
    if (!Number.isFinite(weight) || weight <= 0) {
      throw new GraphError('Bobot sisi harus bilangan positif (Dijkstra memerlukan bobot tak negatif).');
    }
    this.addVertex(a);
    this.addVertex(b);
    this.pasang(a, b, weight);
    if (!directed) this.pasang(b, a, weight);
  }

  private pasang(a: string, b: string, weight: number): void {
    const daftar = this.adj.get(a);
    if (!daftar) return;
    const ada = daftar.find((e) => e.to === b);
    if (ada) ada.weight = weight;
    else daftar.push({ to: b, weight });
  }

  removeEdge(a: string, b: string, directed = false): boolean {
    const hapus = (x: string, y: string): boolean => {
      const daftar = this.adj.get(x);
      if (!daftar) return false;
      const sebelum = daftar.length;
      const sisa = daftar.filter((e) => e.to !== y);
      this.adj.set(x, sisa);
      return sisa.length < sebelum;
    };
    const hasil = hapus(a, b);
    if (!directed) hapus(b, a);
    return hasil;
  }

  removeVertex(id: string): boolean {
    if (!this.adj.has(id)) return false;
    this.adj.delete(id);
    for (const [, daftar] of this.adj) {
      const sisa = daftar.filter((e) => e.to !== id);
      daftar.length = 0;
      daftar.push(...sisa);
    }
    return true;
  }

  neighbors(id: string): Edge[] {
    return [...(this.adj.get(id) ?? [])].sort((a, b) => a.to.localeCompare(b.to));
  }

  vertices(): string[] {
    return [...this.adj.keys()].sort();
  }

  get edgeCount(): number {
    let n = 0;
    for (const [, daftar] of this.adj) n += daftar.length;
    return n;
  }

  /** BFS: kunjungi per tingkat. O(V + E). */
  bfs(mulai: string): string[] {
    if (!this.adj.has(mulai)) return [];
    const hasil: string[] = [];
    const dilihat = new Set<string>([mulai]);
    const antrean: string[] = [mulai];
    let kepala = 0;

    while (kepala < antrean.length) {
      const kini = antrean[kepala];
      kepala += 1;
      if (!kini) continue;
      hasil.push(kini);
      for (const e of this.neighbors(kini)) {
        if (!dilihat.has(e.to)) {
          dilihat.add(e.to);
          antrean.push(e.to);
        }
      }
    }
    return hasil;
  }

  /** DFS: menelusuri sedalam mungkin lebih dulu. O(V + E). */
  dfs(mulai: string): string[] {
    if (!this.adj.has(mulai)) return [];
    const hasil: string[] = [];
    const dilihat = new Set<string>();
    const tumpukan: string[] = [mulai];

    while (tumpukan.length > 0) {
      const kini = tumpukan.pop();
      if (!kini || dilihat.has(kini)) continue;
      dilihat.add(kini);
      hasil.push(kini);
      const tetangga = this.neighbors(kini);
      // Dorong terbalik agar tetangga berurut abjad dikunjungi lebih dulu.
      for (let i = tetangga.length - 1; i >= 0; i -= 1) {
        const t = tetangga[i];
        if (t && !dilihat.has(t.to)) tumpukan.push(t.to);
      }
    }
    return hasil;
  }

  /**
   * Dijkstra dari `mulai` ke `tujuan`. Bila tujuan tidak diberikan, hitung
   * jarak ke semua titik.
   */
  dijkstra(mulai: string, tujuan?: string): HasilDijkstra {
    if (!this.adj.has(mulai)) throw new GraphError(`Titik "${mulai}" tidak ada pada graf.`);
    if (tujuan && !this.adj.has(tujuan)) throw new GraphError(`Titik "${tujuan}" tidak ada pada graf.`);

    const jarak = new Map<string, number>();
    const sebelumnya = new Map<string, string | null>();
    for (const v of this.adj.keys()) {
      jarak.set(v, Number.POSITIVE_INFINITY);
      sebelumnya.set(v, null);
    }
    jarak.set(mulai, 0);

    const heap = new MinHeap();
    heap.push(mulai, 0);
    const selesai = new Set<string>();
    const langkah: RelaxStep[] = [];
    let urutan = 0;

    while (heap.size > 0) {
      const kini = heap.pop();
      if (!kini) break;
      if (selesai.has(kini.id)) continue;
      selesai.add(kini.id);

      if (tujuan && kini.id === tujuan) break;

      for (const sisi of this.neighbors(kini.id)) {
        const jarakLama = jarak.get(sisi.to) ?? Number.POSITIVE_INFINITY;
        const kandidat = kini.jarak + sisi.weight;
        const diperbaiki = kandidat < jarakLama;

        urutan += 1;
        if (diperbaiki) {
          jarak.set(sisi.to, kandidat);
          sebelumnya.set(sisi.to, kini.id);
          heap.push(sisi.to, kandidat);
        }
        langkah.push({
          urutan,
          dari: kini.id,
          ke: sisi.to,
          bobot: sisi.weight,
          jarakLama,
          jarakBaru: diperbaiki ? kandidat : jarakLama,
          diperbaiki,
          ukuranHeap: heap.size,
        });
      }
    }

    const jarakAkhir = jarak.get(tujuan ?? mulai) ?? Number.POSITIVE_INFINITY;

    let jalur: string[] = [];
    if (tujuan) {
      if (!Number.isFinite(jarak.get(tujuan) ?? Number.POSITIVE_INFINITY)) {
        jalur = [];
      } else {
        let kini: string | null = tujuan;
        while (kini) {
          jalur.unshift(kini);
          kini = sebelumnya.get(kini) ?? null;
        }
      }
    }

    return { jarak: jarakAkhir, jalur, langkah, selesai: [...selesai] };
  }
}
