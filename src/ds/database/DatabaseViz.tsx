import { MATRIKS_AKSES, type Aksi, type Tabel } from './Database';
import type { Peran } from '../../lib/types';

/**
 * Visualisasi struktur database: relasi antartabel (SVG) dan matriks hak akses
 * per peran. Matriks ini adalah ringkasan policy Row Level Security yang
 * dijalankan di server.
 */

interface Kotak {
  id: string;
  label: string;
  x: number;
  y: number;
}

const LEBAR_KOTAK = 148;
const TINGGI_KOTAK = 34;

const KOTAK: Kotak[] = [
  { id: 'farms', label: 'farms', x: 12, y: 12 },
  { id: 'farm_members', label: 'farm_members', x: 12, y: 82 },
  { id: 'areas', label: 'areas', x: 196, y: 12 },
  { id: 'ponds', label: 'ponds', x: 196, y: 82 },
  { id: 'feeders', label: 'feeders', x: 380, y: 12 },
  { id: 'schedules', label: 'schedules', x: 380, y: 82 },
  { id: 'feed_stock', label: 'feed_stock', x: 380, y: 152 },
  { id: 'feed_transactions', label: 'feed_transactions', x: 380, y: 222 },
  { id: 'device_commands', label: 'device_commands', x: 380, y: 292 },
  { id: 'config_history', label: 'config_history', x: 380, y: 362 },
];

const RELASI: { dari: string; ke: string }[] = [
  { dari: 'farms', ke: 'farm_members' },
  { dari: 'farms', ke: 'areas' },
  { dari: 'farms', ke: 'ponds' },
  { dari: 'areas', ke: 'ponds' },
  { dari: 'ponds', ke: 'feeders' },
  { dari: 'feeders', ke: 'schedules' },
  { dari: 'ponds', ke: 'schedules' },
  { dari: 'feeders', ke: 'feed_stock' },
  { dari: 'ponds', ke: 'feed_transactions' },
  { dari: 'feeders', ke: 'device_commands' },
  { dari: 'farms', ke: 'config_history' },
];

const LABEL_AKSI: Record<Aksi, string> = {
  select: 'baca',
  insert: 'tambah',
  update: 'ubah',
  delete: 'hapus',
};

const TABEL_URUT: Tabel[] = [
  'farms',
  'farm_members',
  'areas',
  'ponds',
  'feeders',
  'schedules',
  'feed_stock',
  'feed_transactions',
  'device_commands',
  'config_history',
];

export function DatabaseViz() {
  const posisi = new Map(KOTAK.map((k) => [k.id, k]));

  return (
    <div className="grid gap-4">
      <div className="overflow-x-auto">
        <svg
          viewBox="0 0 560 412"
          role="img"
          aria-label="Diagram relasi tabel database Smart Feeding"
          className="min-w-[420px] w-full"
          style={{ fontFamily: 'var(--font-mono)' }}
        >
          {RELASI.map(({ dari, ke }) => {
            const a = posisi.get(dari);
            const b = posisi.get(ke);
            if (!a || !b) return null;

            const samaKolom = a.x === b.x;
            const d = samaKolom
              ? `M ${a.x + 26} ${a.y + TINGGI_KOTAK} V ${b.y}`
              : `M ${a.x + LEBAR_KOTAK} ${a.y + TINGGI_KOTAK / 2} C ${a.x + LEBAR_KOTAK + 26} ${
                  a.y + TINGGI_KOTAK / 2
                }, ${b.x - 26} ${b.y + TINGGI_KOTAK / 2}, ${b.x} ${b.y + TINGGI_KOTAK / 2}`;

            return (
              <path
                key={`${dari}-${ke}`}
                d={d}
                fill="none"
                stroke="var(--rule-strong)"
                strokeWidth="0.9"
                markerEnd="url(#ujung-relasi)"
              />
            );
          })}

          <defs>
            <marker id="ujung-relasi" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
              <path d="M0,0 L5,3 L0,6 z" fill="var(--rule-strong)" />
            </marker>
          </defs>

          {KOTAK.map((k) => (
            <g key={k.id}>
              <rect
                x={k.x}
                y={k.y}
                width={LEBAR_KOTAK}
                height={TINGGI_KOTAK}
                rx={3}
                fill="var(--surface)"
                stroke="var(--rule-strong)"
                strokeWidth="1"
              />
              <text x={k.x + 8} y={k.y + 21} fontSize="10" fill="var(--ink)">
                {k.label}
              </text>
              <circle cx={k.x + LEBAR_KOTAK - 8} cy={k.y + 8} r={2} fill="var(--accent)" />
            </g>
          ))}
        </svg>
      </div>

      <div>
        <div className="label mb-1">Matriks hak akses per peran</div>
        <div className="overflow-x-auto">
          <table className="tabel">
            <thead>
              <tr>
                <th>Tabel</th>
                <th>viewer</th>
                <th>operator</th>
                <th>admin</th>
              </tr>
            </thead>
            <tbody>
              {TABEL_URUT.map((t) => (
                <tr key={t}>
                  <td className="font-mono text-[11.5px]">{t}</td>
                  {(['viewer', 'operator', 'admin'] as Peran[]).map((p) => (
                    <td key={p} className="text-[11px]">
                      {MATRIKS_AKSES[p][t].map((a) => LABEL_AKSI[a]).join(', ')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">
          Matriks ini harus sama dengan policy pada supabase/schema.sql. Perubahan di salah satu
          tempat menuntut perubahan di tempat lain.
        </p>
      </div>
    </div>
  );
}
