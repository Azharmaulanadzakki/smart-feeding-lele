/**
 * Rekursif — total penggunaan pakan pada hierarki peternakan.
 *
 * Kasus dasar : simpul bertipe kolam mengembalikan pakan yang tercatat (u(n)).
 * Kasus rekursif: peternakan/area menjumlahkan total seluruh anaknya.
 *
 *   T(n) = u(n)                 jika n adalah kolam
 *   T(n) = Σ T(c), c ∈ anak(n)  jika bukan kolam
 *
 * Kompleksitas waktu O(n) untuk n simpul; ruang O(h) untuk kedalaman h
 * (tumpukan pemanggilan).
 */

export type TipeSimpul = 'farm' | 'area' | 'pond' | 'feeder';

export interface SimpulPakan {
  id: string;
  nama: string;
  tipe: TipeSimpul;
  /** Pakan tercatat dalam gram. Hanya bermakna pada simpul kolam. */
  pakan_g: number;
  children: SimpulPakan[];
}

export interface JejakPanggilan {
  urutan: number;
  kedalaman: number;
  simpulId: string;
  nama: string;
  tipe: TipeSimpul;
  /** Nilai yang dikembalikan pemanggilan ini. */
  nilai: number;
  kasusDasar: boolean;
  keterangan: string;
}

/**
 * Total penggunaan pakan pada satu simpul (Persamaan 3).
 */
export function recursiveTotal(node: SimpulPakan): number {
  // Kasus dasar: kolam mengembalikan pakan yang tercatat.
  if (node.tipe === 'pond') {
    return node.pakan_g;
  }
  // Kasus rekursif: jumlahkan total seluruh anak.
  let total = 0;
  for (const anak of node.children) {
    total += recursiveTotal(anak);
  }
  return total;
}

/**
 * Sama dengan recursiveTotal, tetapi merekam setiap pemanggilan sehingga pohon
 * pemanggilan dan kedalamannya dapat ditampilkan di halaman demo.
 */
export function recursiveTotalTrace(node: SimpulPakan): {
  total: number;
  jejak: JejakPanggilan[];
  kedalamanMaks: number;
} {
  const jejak: JejakPanggilan[] = [];
  let kedalamanMaks = 0;

  function kunjungi(kini: SimpulPakan, kedalaman: number): number {
    kedalamanMaks = Math.max(kedalamanMaks, kedalaman);

    if (kini.tipe === 'pond') {
      jejak.push({
        urutan: jejak.length + 1,
        kedalaman,
        simpulId: kini.id,
        nama: kini.nama,
        tipe: kini.tipe,
        nilai: kini.pakan_g,
        kasusDasar: true,
        keterangan: `kasus dasar: u(${kini.id}) = ${kini.pakan_g} g`,
      });
      return kini.pakan_g;
    }

    let total = 0;
    for (const anak of kini.children) {
      total += kunjungi(anak, kedalaman + 1);
    }

    jejak.push({
      urutan: jejak.length + 1,
      kedalaman,
      simpulId: kini.id,
      nama: kini.nama,
      tipe: kini.tipe,
      nilai: total,
      kasusDasar: false,
      keterangan: `kasus rekursif: Σ T(anak) = ${total} g dari ${kini.children.length} anak`,
    });
    return total;
  }

  const total = kunjungi(node, 1);
  return { total, jejak, kedalamanMaks };
}

/** Hitung jumlah simpul per tipe dengan rekursi. */
export function recursiveCount(node: SimpulPakan): Record<TipeSimpul, number> {
  const hitung: Record<TipeSimpul, number> = { farm: 0, area: 0, pond: 0, feeder: 0 };
  hitung[node.tipe] += 1;
  for (const anak of node.children) {
    const anakHitung = recursiveCount(anak);
    hitung.farm += anakHitung.farm;
    hitung.area += anakHitung.area;
    hitung.pond += anakHitung.pond;
    hitung.feeder += anakHitung.feeder;
  }
  return hitung;
}

/** Kedalaman pohon: simpul akar bernilai 1. */
export function recursiveDepth(node: SimpulPakan): number {
  if (node.children.length === 0) return 1;
  let maks = 0;
  for (const anak of node.children) {
    maks = Math.max(maks, recursiveDepth(anak));
  }
  return maks + 1;
}

/** Total pakan per anak langsung — dipakai tabel rincian di halaman demo. */
export function totalPerAnak(node: SimpulPakan): { anak: SimpulPakan; total: number }[] {
  return node.children.map((anak) => ({ anak, total: recursiveTotal(anak) }));
}
