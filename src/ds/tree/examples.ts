import type { Area, Farm, Feeder, Pond } from '../../lib/types';
import { buatNode, FarmTree } from './Tree';

/**
 * Bangun pohon hierarki dari tabel: farm -> area -> pond -> feeder.
 * Urutan anak mengikuti urutan baris pada tabel (diurutkan berdasarkan nama).
 */
export function bangunPohon(
  farm: Farm,
  areas: Area[],
  ponds: Pond[],
  feeders: Feeder[],
): FarmTree {
  const pohon = new FarmTree(buatNode(farm.id, 'farm', farm.nama));

  for (const area of areas) {
    pohon.insert(farm.id, buatNode(area.id, 'area', area.nama));
    for (const kolam of ponds.filter((p) => p.area_id === area.id)) {
      pohon.insert(area.id, buatNode(kolam.id, 'pond', kolam.nama));
      for (const f of feeders.filter((x) => x.pond_id === kolam.id)) {
        pohon.insert(kolam.id, buatNode(f.id, 'feeder', f.nama));
      }
    }
  }

  // Kolam yang tidak punya area (data tidak lengkap) tetap ditampilkan.
  const areaIds = new Set(areas.map((a) => a.id));
  for (const kolam of ponds.filter((p) => !p.area_id || !areaIds.has(p.area_id))) {
    pohon.insert(farm.id, buatNode(kolam.id, 'pond', kolam.nama));
  }

  return pohon;
}
