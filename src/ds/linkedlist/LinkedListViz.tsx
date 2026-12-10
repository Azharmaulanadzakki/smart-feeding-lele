/**
 * Visualisasi linked list: rantai simpul dengan pointer next eksplisit.
 * Simpul terakhir menunjuk ke null.
 */

interface LinkedListVizProps {
  /** Label tiap simpul, urut dari head. */
  items: string[];
  /** Indeks simpul yang baru berubah. */
  sorot?: number | null;
  /** Indeks simpul hasil pencarian. */
  temukan?: number | null;
}

const LEBAR_SIMPUL = 96;
const TINGGI = 96;

export function LinkedListViz({ items, sorot = null, temukan = null }: LinkedListVizProps) {
  const tampil = items.slice(0, 7);
  const terpotong = items.length > tampil.length;
  const jumlahKotak = tampil.length + 1; // +1 untuk null
  const lebar = Math.max(320, jumlahKotak * LEBAR_SIMPUL + 16);

  return (
    <figure className="m-0 overflow-x-auto">
      <svg
        viewBox={`0 0 ${lebar} ${TINGGI}`}
        role="img"
        aria-label={`Linked list berisi ${items.length} simpul`}
        className="min-w-[320px] w-full"
        style={{ fontFamily: 'var(--font-mono)' }}
      >
        <defs>
          <marker id="panah-next" markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto">
            <path d="M0,0 L6,3 L0,6 z" fill="var(--rule-strong)" />
          </marker>
        </defs>

        <text x={4} y={11} fontSize="9" letterSpacing="1" className="fill-[var(--muted)]">
          HEAD
        </text>

        {items.length === 0 ? (
          <text x={4} y={40} fontSize="11" className="fill-[var(--muted)]">
            head → null (daftar kosong)
          </text>
        ) : null}

        {tampil.map((label, i) => {
          const x = 8 + i * LEBAR_SIMPUL;
          const disorot = sorot === i;
          const ketemu = temukan === i;
          return (
            <g key={`${label}-${i}`}>
              {/* pointer next */}
              <line
                x1={x + LEBAR_SIMPUL - 16}
                y1={44}
                x2={x + LEBAR_SIMPUL + 2}
                y2={44}
                stroke="var(--rule-strong)"
                strokeWidth="1"
                markerEnd="url(#panah-next)"
              />
              <rect
                x={x}
                y={20}
                width={LEBAR_SIMPUL - 20}
                height={48}
                rx={3}
                fill={disorot ? 'var(--accent-soft)' : ketemu ? 'var(--ok-soft)' : 'var(--surface)'}
                stroke={disorot ? 'var(--accent)' : ketemu ? 'var(--ok)' : 'var(--rule-strong)'}
                strokeWidth={disorot || ketemu ? 1.6 : 1}
                className={disorot ? 'sorot-langkah' : undefined}
              />
              <text x={x + 7} y={35} fontSize="8.5" className="fill-[var(--muted)]">
                {i === 0 ? 'head' : `node ${i}`}
              </text>
              <text x={x + 7} y={50} fontSize="10" className="fill-[var(--ink)]">
                {label.length > 14 ? `${label.slice(0, 13)}…` : label}
              </text>
              <text x={x + 7} y={63} fontSize="8" className="fill-[var(--muted)]">
                next ↓
              </text>
            </g>
          );
        })}

        {items.length > 0 && (
          <g>
            <line
              x1={8 + tampil.length * LEBAR_SIMPUL - 16}
              y1={44}
              x2={8 + tampil.length * LEBAR_SIMPUL + 2}
              y2={44}
              stroke="var(--rule-strong)"
              strokeWidth="1"
              markerEnd="url(#panah-next)"
            />
            <text x={8 + tampil.length * LEBAR_SIMPUL} y={48} fontSize="10" className="fill-[var(--muted)]">
              null
            </text>
          </g>
        )}

        <text x={4} y={84} fontSize="9" className="fill-[var(--muted)]">
          {terpotong ? `menampilkan 7 dari ${items.length} simpul` : `${items.length} simpul`}
        </text>
      </svg>
      <figcaption className="label mt-1 block">
        insert di head O(1) · search & delete O(n)
      </figcaption>
    </figure>
  );
}
