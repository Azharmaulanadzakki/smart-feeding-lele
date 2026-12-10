/**
 * Visualisasi queue: deretan sel mendatar dari depan (kiri) ke belakang (kanan).
 * Panah menandai arah keluar perintah.
 */

interface QueueVizProps {
  items: string[];
  /** Indeks (dari depan) yang sedang diproses. */
  aktif?: number | null;
  labelDepan?: string;
}

const LEBAR_SEL = 108;
const TINGGI = 86;

export function QueueViz({ items, aktif = null, labelDepan = 'depan' }: QueueVizProps) {
  const jumlah = Math.max(items.length, 3);
  const lebar = Math.min(720, jumlah * LEBAR_SEL + 40);

  return (
    <figure className="m-0 overflow-x-auto">
      <svg
        viewBox={`0 0 ${lebar} ${TINGGI}`}
        role="img"
        aria-label={`Antrean berisi ${items.length} perintah`}
        className="min-w-[320px] w-full"
        style={{ fontFamily: 'var(--font-mono)' }}
      >
        <defs>
          <marker id="panah-keluar" markerWidth="7" markerHeight="7" refX="5" refY="3" orient="auto">
            <path d="M0,0 L6,3 L0,6 z" fill="var(--accent)" />
          </marker>
        </defs>

        <text x={8} y={12} fontSize="9" letterSpacing="1" className="fill-[var(--muted)]">
          {labelDepan.toUpperCase()}
        </text>
        <text x={lebar - 8} y={12} textAnchor="end" fontSize="9" letterSpacing="1" className="fill-[var(--muted)]">
          BELAKANG
        </text>

        {/* Jalur keluar */}
        <line x1={0} y1={TINGGI - 20} x2={lebar - 4} y2={TINGGI - 20} stroke="var(--rule)" strokeWidth="1" />
        <path
          d={`M 2 ${TINGGI - 20} l 10 0`}
          stroke="var(--accent)"
          strokeWidth="1.4"
          markerEnd="url(#panah-keluar)"
        />

        {Array.from({ length: jumlah }, (_, i) => {
          const isi = items[i];
          const x = 8 + i * LEBAR_SEL;
          const disorot = aktif === i;
          const terisi = isi !== undefined;
          return (
            <g key={i}>
              <rect
                x={x}
                y={20}
                width={LEBAR_SEL - 8}
                height={38}
                rx={3}
                fill={disorot ? 'var(--accent-soft)' : terisi ? 'var(--surface)' : 'transparent'}
                stroke={disorot ? 'var(--accent)' : terisi ? 'var(--rule-strong)' : 'var(--rule)'}
                strokeDasharray={terisi ? undefined : '3 3'}
                strokeWidth={disorot ? 1.6 : 1}
                className={disorot ? 'sorot-langkah' : undefined}
              />
              <text x={x + 7} y={34} fontSize="9" className="fill-[var(--muted)]">
                {i === 0 ? 'front' : `+${i}`}
              </text>
              <text x={x + 7} y={49} fontSize="10.5" className="fill-[var(--ink)]">
                {terisi ? (isi.length > 16 ? `${isi.slice(0, 15)}…` : isi) : 'kosong'}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="label mt-1 block">
        {items.length} perintah menunggu · enqueue & dequeue O(1)
      </figcaption>
    </figure>
  );
}
