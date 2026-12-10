import { Graph } from './Graph';

/** Titik pada denah tambak; koordinat dipakai langsung oleh visualisasi SVG. */
export interface TitikPeta {
  id: string;
  label: string;
  x: number;
  y: number;
}

/** Sisi berbobot; bobot = jarak tempuh dalam meter. */
export interface SisiPeta {
  a: string;
  b: string;
  w: number;
}

export const titikAwal: TitikPeta[] = [
  { id: 'G', label: 'Gudang pakan', x: 62, y: 150 },
  { id: 'K1', label: 'Kolam A1', x: 186, y: 66 },
  { id: 'K2', label: 'Kolam A2', x: 186, y: 236 },
  { id: 'K3', label: 'Kolam A3', x: 306, y: 118 },
  { id: 'K4', label: 'Kolam B1', x: 404, y: 58 },
  { id: 'K5', label: 'Kolam B2', x: 306, y: 264 },
  { id: 'K6', label: 'Kolam B3', x: 496, y: 172 },
];

export const sisiAwal: SisiPeta[] = [
  { a: 'G', b: 'K1', w: 40 },
  { a: 'G', b: 'K2', w: 75 },
  { a: 'K1', b: 'K3', w: 35 },
  { a: 'K2', b: 'K3', w: 28 },
  { a: 'K1', b: 'K2', w: 50 },
  { a: 'K3', b: 'K4', w: 24 },
  { a: 'K2', b: 'K5', w: 60 },
  { a: 'K4', b: 'K5', w: 30 },
  { a: 'K4', b: 'K6', w: 52 },
  { a: 'K5', b: 'K6', w: 26 },
];

/** Bangun objek Graph dari daftar titik dan sisi. */
export function buatGraf(titik: TitikPeta[], sisi: SisiPeta[]): Graph {
  const g = new Graph();
  for (const t of titik) g.addVertex(t.id);
  for (const s of sisi) {
    if (!g.hasVertex(s.a) || !g.hasVertex(s.b)) continue;
    g.addEdge(s.a, s.b, s.w);
  }
  return g;
}

/** Jalur manual untuk pembanding hasil Dijkstra (dihitung tangan). */
export const jalurManual = {
  dari: 'G',
  ke: 'K6',
  jalur: ['G', 'K1', 'K3', 'K4', 'K6'],
  jarak: 151,
  catatan: 'G→K1 40 + K1→K3 35 + K3→K4 24 + K4→K6 52 = 151 m',
};
