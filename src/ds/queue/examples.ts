/** Contoh perintah siap pakai untuk halaman demo /queue. */
export interface ContohPerintah {
  pond_id: string;
  feeder_id: string;
  kolam: string;
  portion_g: number;
  sumber: 'jadwal' | 'manual';
  catatan: string;
}

export const contohPerintah: ContohPerintah[] = [
  {
    pond_id: 'POND-1',
    feeder_id: 'FEED-1',
    kolam: 'Kolam A1',
    portion_g: 250,
    sumber: 'jadwal',
    catatan: 'jadwal 06:00 — bertabrakan dengan Kolam A2',
  },
  {
    pond_id: 'POND-2',
    feeder_id: 'FEED-2',
    kolam: 'Kolam A2',
    portion_g: 220,
    sumber: 'jadwal',
    catatan: 'jadwal 06:00 — masuk setelah Kolam A1',
  },
  {
    pond_id: 'POND-4',
    feeder_id: 'FEED-4',
    kolam: 'Kolam B1',
    portion_g: 280,
    sumber: 'manual',
    catatan: 'tombol manual operator',
  },
];
