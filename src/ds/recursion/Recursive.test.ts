import { describe, expect, it } from 'vitest';
import {
  recursiveCount,
  recursiveDepth,
  recursiveTotal,
  recursiveTotalTrace,
  totalPerAnak,
  type SimpulPakan,
} from './Recursive';

/**
 * Pohon uji:
 * farm (akar)
 * ├── Area Utara
 * │   ├── Kolam A1 (250 g)
 * │   └── Kolam A2 (220 g)
 * └── Area Selatan
 *     └── Kolam B1 (280 g)
 */
function pohonUji(): SimpulPakan {
  return {
    id: 'FARM-1',
    nama: 'Tambak Sumber Rejeki',
    tipe: 'farm',
    pakan_g: 0,
    children: [
      {
        id: 'AREA-U',
        nama: 'Area Utara',
        tipe: 'area',
        pakan_g: 0,
        children: [
          { id: 'POND-1', nama: 'Kolam A1', tipe: 'pond', pakan_g: 250, children: [] },
          { id: 'POND-2', nama: 'Kolam A2', tipe: 'pond', pakan_g: 220, children: [] },
        ],
      },
      {
        id: 'AREA-S',
        nama: 'Area Selatan',
        tipe: 'area',
        pakan_g: 0,
        children: [{ id: 'POND-4', nama: 'Kolam B1', tipe: 'pond', pakan_g: 280, children: [] }],
      },
    ],
  };
}

describe('recursiveTotal — Persamaan (3)', () => {
  it('kasus dasar: kolam mengembalikan pakan tercatat', () => {
    const kolam: SimpulPakan = { id: 'P1', nama: 'Kolam', tipe: 'pond', pakan_g: 250, children: [] };
    expect(recursiveTotal(kolam)).toBe(250);
  });

  it('kolam tanpa pakan tercatat mengembalikan 0', () => {
    const kolam: SimpulPakan = { id: 'P1', nama: 'Kolam', tipe: 'pond', pakan_g: 0, children: [] };
    expect(recursiveTotal(kolam)).toBe(0);
  });

  it('total area sama dengan jumlah total kolam anaknya', () => {
    const pohon = pohonUji();
    const areaUtara = pohon.children[0] as SimpulPakan;
    expect(recursiveTotal(areaUtara)).toBe(250 + 220);
  });

  it('total peternakan sama dengan jumlah total seluruh area', () => {
    const pohon = pohonUji();
    expect(recursiveTotal(pohon)).toBe(250 + 220 + 280);
  });

  it('area tanpa kolam mengembalikan 0', () => {
    const area: SimpulPakan = { id: 'A', nama: 'Kosong', tipe: 'area', pakan_g: 0, children: [] };
    expect(recursiveTotal(area)).toBe(0);
  });

  it('totalPerAnak menghitung setiap anak langsung', () => {
    const pohon = pohonUji();
    const rincian = totalPerAnak(pohon);
    expect(rincian.map((r) => r.total)).toEqual([470, 280]);
    expect(rincian[0]?.anak.nama).toBe('Area Utara');
  });
});

describe('recursiveTotalTrace', () => {
  it('merekam setiap pemanggilan, termasuk kasus dasar', () => {
    const { total, jejak, kedalamanMaks } = recursiveTotalTrace(pohonUji());
    expect(total).toBe(750);
    // 3 kolam + 2 area + 1 farm = 6 pemanggilan
    expect(jejak).toHaveLength(6);
    expect(jejak.filter((j) => j.kasusDasar)).toHaveLength(3);
    expect(kedalamanMaks).toBe(3);
  });

  it('jejak disusun sesuai urutan penyelesaian (post-order)', () => {
    const { jejak } = recursiveTotalTrace(pohonUji());
    expect(jejak.map((j) => j.simpulId)).toEqual([
      'POND-1',
      'POND-2',
      'AREA-U',
      'POND-4',
      'AREA-S',
      'FARM-1',
    ]);
  });

  it('nilai pada frame akar sama dengan total', () => {
    const { total, jejak } = recursiveTotalTrace(pohonUji());
    expect(jejak.at(-1)?.nilai).toBe(total);
  });

  it('kedalaman simpul akar adalah 1', () => {
    const { jejak } = recursiveTotalTrace(pohonUji());
    expect(jejak.at(-1)?.kedalaman).toBe(1);
    expect(jejak[0]?.kedalaman).toBe(3);
  });
});

describe('recursiveCount dan recursiveDepth', () => {
  it('menghitung jumlah simpul per tipe', () => {
    expect(recursiveCount(pohonUji())).toEqual({ farm: 1, area: 2, pond: 3, feeder: 0 });
  });

  it('menghitung kedalaman pohon', () => {
    expect(recursiveDepth(pohonUji())).toBe(3);
  });

  it('pohon satu simpul berkedalaman 1', () => {
    const tunggal: SimpulPakan = { id: 'X', nama: 'X', tipe: 'farm', pakan_g: 0, children: [] };
    expect(recursiveDepth(tunggal)).toBe(1);
    expect(recursiveTotal(tunggal)).toBe(0);
  });
});
