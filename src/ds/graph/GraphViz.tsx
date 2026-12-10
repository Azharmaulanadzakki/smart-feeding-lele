import type { SisiPeta, TitikPeta } from './examples';

/**
 * Visualisasi graph berbobot pada denah tambak.
 * Jalur hasil Dijkstra ditebalkan; titik yang sudah final diberi cincin.
 */

interface GraphVizProps {
  titik: TitikPeta[];
  sisi: SisiPeta[];
  /** Urutan titik pada jalur hasil Dijkstra. */
  jalur?: string[];
  /** Titik yang sudah dikeluarkan dari heap. */
  selesai?: string[];
  /** Titik awal dan tujuan, untuk penanda. */
  asal?: string;
  tujuan?: string;
}

const LEBAR = 560;
const TINGGI = 320;
const R = 15;

function kunci(a: string, b: string): string {
  return [a, b].sort().join('|');
}

export function GraphViz({ titik, sisi, jalur = [], selesai = [], asal, tujuan }: GraphVizProps) {
  const posisi = new Map(titik.map((t) => [t.id, t]));
  const sisiJalur = new Set<string>();
  for (let i = 0; i < jalur.length - 1; i += 1) {
    const a = jalur[i];
    const b = jalur[i + 1];
    if (a && b) sisiJalur.add(kunci(a, b));
  }
  const titikJalur = new Set(jalur);
  const titikSelesai = new Set(selesai);

  return (
    <figure className="m-0 overflow-x-auto">
      <svg
        viewBox={`0 0 ${LEBAR} ${TINGGI}`}
        role="img"
        aria-label={`Graf ${titik.length} titik dan ${sisi.length} sisi`}
        className="min-w-[420px] w-full"
        style={{ fontFamily: 'var(--font-sans)' }}
      >
        {sisi.map((s) => {
          const a = posisi.get(s.a);
          const b = posisi.get(s.b);
          if (!a || !b) return null;
          const aktif = sisiJalur.has(kunci(s.a, s.b));
          const mx = (a.x + b.x) / 2;
          const my = (a.y + b.y) / 2;
          return (
            <g key={`${s.a}-${s.b}`}>
              <line
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke={aktif ? 'var(--accent)' : 'var(--rule-strong)'}
                strokeWidth={aktif ? 2.4 : 1}
                strokeDasharray={aktif ? undefined : undefined}
              />
              <rect
                x={mx - 13}
                y={my - 7}
                width={26}
                height={13}
                rx={2}
                fill="var(--paper)"
                stroke="var(--rule)"
                strokeWidth="0.8"
              />
              <text
                x={mx}
                y={my + 3}
                textAnchor="middle"
                fontSize="8.5"
                fill={aktif ? 'var(--accent)' : 'var(--muted)'}
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                {s.w}
              </text>
            </g>
          );
        })}

        {titik.map((t) => {
          const diJalur = titikJalur.has(t.id);
          const final = titikSelesai.has(t.id);
          const isAsal = asal === t.id;
          const isTujuan = tujuan === t.id;
          return (
            <g key={t.id}>
              {final && !diJalur && (
                <circle cx={t.x} cy={t.y} r={R + 4} fill="none" stroke="var(--rule-strong)" strokeWidth="0.8" />
              )}
              <circle
                cx={t.x}
                cy={t.y}
                r={R}
                fill={diJalur ? 'var(--accent)' : isAsal || isTujuan ? 'var(--accent-soft)' : 'var(--surface)'}
                stroke={diJalur ? 'var(--accent)' : isAsal || isTujuan ? 'var(--accent)' : 'var(--rule-strong)'}
                strokeWidth={isAsal || isTujuan ? 2 : 1}
              />
              <text
                x={t.x}
                y={t.y + 3.5}
                textAnchor="middle"
                fontSize="9"
                fill={diJalur ? 'var(--accent-ink)' : 'var(--ink)'}
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                {t.id}
              </text>
              <text
                x={t.x}
                y={t.y + R + 11}
                textAnchor="middle"
                fontSize="8.5"
                fill="var(--muted)"
              >
                {t.label}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="label mt-1 block">
        {titik.length} titik · {sisi.length} sisi · bobot dalam meter
      </figcaption>
    </figure>
  );
}
