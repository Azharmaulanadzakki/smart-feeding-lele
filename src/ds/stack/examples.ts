import type { KonfigurasiJadwal } from '../../lib/configHistory';

/** Contoh snapshot konfigurasi yang siap dipakai pada halaman demo /stack. */
export const contohKonfigurasi: KonfigurasiJadwal[] = [
  {
    scheduleId: 'SCH-001',
    pondNama: 'Kolam A1',
    waktu: '06:00',
    takaran_g: 250,
    aktif: true,
    diubahPada: '2026-12-01T05:10:00+07:00',
    diubahOleh: 'operator@tambak.id',
  },
  {
    scheduleId: 'SCH-001',
    pondNama: 'Kolam A1',
    waktu: '06:30',
    takaran_g: 250,
    aktif: true,
    diubahPada: '2026-12-03T19:42:00+07:00',
    diubahOleh: 'operator@tambak.id',
  },
  {
    scheduleId: 'SCH-003',
    pondNama: 'Kolam A3',
    waktu: '12:00',
    takaran_g: 300,
    aktif: true,
    diubahPada: '2026-12-05T11:05:00+07:00',
    diubahOleh: 'admin@tambak.id',
  },
  {
    scheduleId: 'SCH-004',
    pondNama: 'Kolam B1',
    waktu: '17:00',
    takaran_g: 280,
    aktif: false,
    diubahPada: '2026-12-07T16:20:00+07:00',
    diubahOleh: 'admin@tambak.id',
  },
];

/** Label pendek untuk satu sel stack. */
export function labelKonfigurasi(k: KonfigurasiJadwal): string {
  return `${k.pondNama} · ${k.waktu} · ${k.takaran_g} g`;
}
