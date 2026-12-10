import { describe, expect, it } from 'vitest';
import { Graph, GraphError, MinHeap } from './Graph';
import { buatGraf, sisiAwal, titikAwal } from './examples';

function grafContoh(): Graph {
  return buatGraf(titikAwal, sisiAwal);
}

describe('MinHeap', () => {
  it('mengeluarkan elemen dengan jarak terkecil lebih dulu', () => {
    const h = new MinHeap();
    h.push('a', 5);
    h.push('b', 1);
    h.push('c', 3);
    expect(h.pop()?.id).toBe('b');
    expect(h.pop()?.id).toBe('c');
    expect(h.pop()?.id).toBe('a');
    expect(h.pop()).toBeUndefined();
  });

  it('menjaga properti heap saat elemen masuk acak', () => {
    const h = new MinHeap();
    const nilai = [9, 4, 7, 1, 8, 2, 6, 3, 5];
    nilai.forEach((n) => h.push(`v${n}`, n));
    const keluar: number[] = [];
    for (let i = 0; i < nilai.length; i += 1) {
      const item = h.pop();
      if (item) keluar.push(item.jarak);
    }
    expect(keluar).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });
});

describe('Graph — titik dan sisi', () => {
  it('addEdge tidak berarah memasang sisi dua arah', () => {
    const g = new Graph();
    g.addEdge('A', 'B', 10);
    expect(g.neighbors('A')).toEqual([{ to: 'B', weight: 10 }]);
    expect(g.neighbors('B')).toEqual([{ to: 'A', weight: 10 }]);
  });

  it('addEdge berarah hanya memasang satu arah', () => {
    const g = new Graph();
    g.addEdge('A', 'B', 10, true);
    expect(g.neighbors('A')).toHaveLength(1);
    expect(g.neighbors('B')).toHaveLength(0);
  });

  it('menolak bobot nol atau negatif', () => {
    const g = new Graph();
    expect(() => g.addEdge('A', 'B', 0)).toThrow(GraphError);
    expect(() => g.addEdge('A', 'B', -5)).toThrow(GraphError);
  });

  it('removeEdge menghapus kedua arah', () => {
    const g = grafContoh();
    expect(g.removeEdge('G', 'K1')).toBe(true);
    expect(g.neighbors('G').some((e) => e.to === 'K1')).toBe(false);
    expect(g.neighbors('K1').some((e) => e.to === 'G')).toBe(false);
  });

  it('removeVertex membuang titik dan seluruh sisi yang menyentuhnya', () => {
    const g = grafContoh();
    expect(g.removeVertex('K3')).toBe(true);
    expect(g.hasVertex('K3')).toBe(false);
    expect(g.neighbors('K1').some((e) => e.to === 'K3')).toBe(false);
    expect(g.removeVertex('K3')).toBe(false);
  });
});

describe('Graph — BFS dan DFS', () => {
  it('BFS mengunjungi per tingkat dari gudang', () => {
    const g = grafContoh();
    expect(g.bfs('G')).toEqual(['G', 'K1', 'K2', 'K3', 'K5', 'K4', 'K6']);
  });

  it('BFS pada titik yang tidak ada mengembalikan daftar kosong', () => {
    expect(grafContoh().bfs('X')).toEqual([]);
  });

  it('DFS mengunjungi seluruh titik tepat sekali', () => {
    const g = grafContoh();
    const hasil = g.dfs('G');
    expect(hasil[0]).toBe('G');
    expect(hasil).toHaveLength(7);
    expect(new Set(hasil).size).toBe(7);
  });
});

describe('Graph — Dijkstra', () => {
  it('menemukan jalur terpendek gudang ke Kolam B3 (151 m)', () => {
    const g = grafContoh();
    const hasil = g.dijkstra('G', 'K6');
    expect(hasil.jarak).toBe(151);
    expect(hasil.jalur).toEqual(['G', 'K1', 'K3', 'K4', 'K6']);
  });

  it('merekam langkah relaksasi dan menandai yang memperbaiki jarak', () => {
    const g = grafContoh();
    const hasil = g.dijkstra('G', 'K6');
    expect(hasil.langkah.length).toBeGreaterThan(0);
    expect(hasil.langkah.some((l) => l.diperbaiki)).toBe(true);
    expect(hasil.langkah[0]?.dari).toBe('G');
    // Semua langkah memakai bobot positif.
    expect(hasil.langkah.every((l) => l.bobot > 0)).toBe(true);
  });

  it('jarak ke titik asal adalah 0', () => {
    const g = grafContoh();
    const hasil = g.dijkstra('G', 'G');
    expect(hasil.jarak).toBe(0);
    expect(hasil.jalur).toEqual(['G']);
  });

  it('titik terpisah menghasilkan jarak tak hingga dan jalur kosong', () => {
    const g = grafContoh();
    g.addVertex('PULAU');
    const hasil = g.dijkstra('G', 'PULAU');
    expect(hasil.jarak).toBe(Number.POSITIVE_INFINITY);
    expect(hasil.jalur).toEqual([]);
  });

  it('menolak titik yang tidak ada', () => {
    const g = grafContoh();
    expect(() => g.dijkstra('X', 'K6')).toThrow(GraphError);
    expect(() => g.dijkstra('G', 'X')).toThrow(GraphError);
  });

  it('membedakan jalur langsung dan jalur memutar', () => {
    // K4-K6 langsung 52 m, sedangkan K4-K5-K6 = 30 + 26 = 56 m.
    const g = grafContoh();
    const hasil = g.dijkstra('K4', 'K6');
    expect(hasil.jarak).toBe(52);
    expect(hasil.jalur).toEqual(['K4', 'K6']);
  });
});
