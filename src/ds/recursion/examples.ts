import type { Area, Farm, FeedTransaction, Pond } from '../../lib/types';
import type { SimpulPakan } from './Recursive';

/**
 * Membangun pohon pakan dari tabel: farm -> area -> pond.
 * Pakan tercatat tiap kolam = jumlah measured_g transaksinya.
 */
export function bangunPohonPakan(
  farm: Farm,
  areas: Area[],
  ponds: Pond[],
  transaksi: FeedTransaction[],
): SimpulPakan {
  const pakanPerKolam = new Map<string, number>();
  for (const t of transaksi) {
    pakanPerKolam.set(t.pond_id, (pakanPerKolam.get(t.pond_id) ?? 0) + t.measured_g);
  }

  return {
    id: farm.id,
    nama: farm.nama,
    tipe: 'farm',
    pakan_g: 0,
    children: areas.map((area) => ({
      id: area.id,
      nama: area.nama,
      tipe: 'area' as const,
      pakan_g: 0,
      children: ponds
        .filter((p) => p.area_id === area.id)
        .map((p) => ({
          id: p.id,
          nama: p.nama,
          tipe: 'pond' as const,
          pakan_g: Math.round((pakanPerKolam.get(p.id) ?? 0) * 10) / 10,
          children: [],
        })),
    })),
  };
}

/** Contoh pohon siap pakai bila data database belum dimuat. */
export const contohPohon: SimpulPakan = {
  id: 'FARM-1',
  nama: 'Tambak Lele Sumber Rejeki',
  tipe: 'farm',
  pakan_g: 0,
  children: [
    {
      id: 'AREA-U',
      nama: 'Area Utara',
      tipe: 'area',
      pakan_g: 0,
      children: [
        { id: 'POND-1', nama: 'Kolam A1', tipe: 'pond', pakan_g: 747.5, children: [] },
        { id: 'POND-2', nama: 'Kolam A2', tipe: 'pond', pakan_g: 668.2, children: [] },
        { id: 'POND-3', nama: 'Kolam A3', tipe: 'pond', pakan_g: 296.1, children: [] },
      ],
    },
    {
      id: 'AREA-S',
      nama: 'Area Selatan',
      tipe: 'area',
      pakan_g: 0,
      children: [
        { id: 'POND-4', nama: 'Kolam B1', tipe: 'pond', pakan_g: 563.4, children: [] },
        { id: 'POND-5', nama: 'Kolam B2', tipe: 'pond', pakan_g: 236.9, children: [] },
        { id: 'POND-6', nama: 'Kolam B3', tipe: 'pond', pakan_g: 198.4, children: [] },
      ],
    },
  ],
};
