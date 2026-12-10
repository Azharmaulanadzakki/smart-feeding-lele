import type { FeedTransaction } from '../../lib/types';

/** Contoh transaksi siap pakai untuk halaman demo /history. */
export const contohTransaksi: FeedTransaction[] = [
  {
    id: 'TRX-101',
    farm_id: 'FARM-1',
    pond_id: 'POND-1',
    feeder_id: 'FEED-1',
    scheduled_g: 250,
    measured_g: 247.5,
    error_pct: 1,
    delay_s: 1.2,
    executed_at: '2026-12-09T06:00:01+07:00',
  },
  {
    id: 'TRX-102',
    farm_id: 'FARM-1',
    pond_id: 'POND-2',
    feeder_id: 'FEED-2',
    scheduled_g: 220,
    measured_g: 221.8,
    error_pct: 0.82,
    delay_s: 2.4,
    executed_at: '2026-12-09T06:00:04+07:00',
  },
  {
    id: 'TRX-103',
    farm_id: 'FARM-1',
    pond_id: 'POND-4',
    feeder_id: 'FEED-4',
    scheduled_g: 280,
    measured_g: 283.4,
    error_pct: 1.21,
    delay_s: 3.1,
    executed_at: '2026-12-09T12:00:05+07:00',
  },
];

/** Label ringkas satu simpul. */
export function labelTransaksi(t: FeedTransaction): string {
  return `${t.id} · ${t.measured_g} g`;
}
