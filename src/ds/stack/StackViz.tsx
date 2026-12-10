/**
 * Visualisasi stack: tumpukan sel dari dasar ke puncak.
 * Hanya memakai SVG buatan sendiri, tanpa pustaka chart.
 */

interface StackVizProps {
  /** Isi stack, puncak lebih dulu (hasil Stack.display()). */
  items: string[];
  /** Batas kedalaman, dipakai menggambar slot kosong. */
  maxSize: number;
  /** Indeks (dari puncak) yang baru berubah — diberi sorotan singkat. */
  sorot?: number | null;
  /** Tinggi satu sel dalam satuan viewBox. */
  tinggiSel?: number;
}

const LEBAR = 320;
const GUTTER = 34;

export function StackViz({ items, maxSize, sorot = null, tinggiSel = 30 }: StackVizProps) {
  const slotTampil = Math.max(Math.min(maxSize, 8), Math.min(items.length, 8));
  const jumlahSlot = Math.max(slotTampil, 1);
  const tinggi = jumlahSlot * tinggiSel + 26;

  return (
    <figure className="m-0">
      <svg
        viewBox={`0 0 ${LEBAR} ${tinggi}`}
        role="img"
        aria-label={`Stack berisi ${items.length} dari maksimum ${maxSize} elemen`}
        className="w-full" style={{ fontFamily: 'var(--font-mono)' }}
      >
        {/* Label puncak */}
        <text x={GUTTER} y={12} className="fill-[var(--muted)]" fontSize="9" letterSpacing="1">
          PUNCAK
        </text>

        {Array.from({ length: jumlahSlot }, (_, i) => {
          const y = tinggi - (i + 1) * tinggiSel - 8;
          const isi = items[i];
          const terisi = isi !== undefined;
          const disorot = sorot === i;
          return (
            <g key={i}>
              <text
                x={GUTTER - 8}
                y={y + tinggiSel / 2 + 3}
                textAnchor="end"
                fontSize="9"
               
                className="fill-[var(--muted)]"
              >
                {i}
              </text>
              <rect
                x={GUTTER}
                y={y}
                width={LEBAR - GUTTER - 8}
                height={tinggiSel}
                rx={3}
                fill={disorot ? 'var(--accent-soft)' : terisi ? 'var(--surface)' : 'transparent'}
                stroke={disorot ? 'var(--accent)' : terisi ? 'var(--rule-strong)' : 'var(--rule)'}
                strokeWidth={disorot ? 1.6 : 1}
                strokeDasharray={terisi ? undefined : '3 3'}
                className={disorot ? 'sorot-langkah' : undefined}
              />
              {terisi ? (
                <text
                  x={GUTTER + 9}
                  y={y + tinggiSel / 2 + 4}
                  fontSize="11"
                 
                  className="fill-[var(--ink)]"
                >
                  {isi.length > 34 ? `${isi.slice(0, 33)}…` : isi}
                </text>
              ) : (
                <text
                  x={GUTTER + 9}
                  y={y + tinggiSel / 2 + 4}
                  fontSize="9.5"
                 
                  className="fill-[var(--muted)]"
                >
                  kosong
                </text>
              )}
            </g>
          );
        })}

        {/* Penanda puncak aktif */}
        {items.length > 0 && (
          <g>
            <path
              d={`M ${GUTTER - 3} ${tinggi - items.length * tinggiSel - 8 + tinggiSel / 2} l -7 -4 l 0 8 z`}
              fill="var(--accent)"
            />
          </g>
        )}
      </svg>
      <figcaption className="label mt-1 block">
        {items.length}/{maxSize} slot terpakai · operasi O(1)
      </figcaption>
    </figure>
  );
}
