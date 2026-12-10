import { useState } from 'react';
import type { TreeNode } from './Tree';

/**
 * Visualisasi pohon n-ary sebagai SVG, dengan cabang yang bisa dibuka-tutup.
 * Tata letak dihitung sendiri: daun diberi posisi mendatar berurutan, simpul
 * dalam berada di tengah anak-anaknya.
 */

const LEBAR_SIMPUL = 112;
const JARAK = 126;
const TINGGI_TINGKAT = 68;
const TINGGI_KOTAK = 30;

interface Posisi {
  x: number;
  y: number;
}

function hitungTataLetak(akar: TreeNode, tertutup: Set<string>) {
  const posisi = new Map<string, Posisi>();
  const sisi: { dari: string; ke: string }[] = [];
  let urutanDaun = 0;

  function jalan(n: TreeNode, tingkat: number): number {
    const y = tingkat * TINGGI_TINGKAT + 16;
    const anakTampil = tertutup.has(n.id) ? [] : n.children;
    let x: number;

    if (anakTampil.length === 0) {
      x = urutanDaun * JARAK + 56;
      urutanDaun += 1;
    } else {
      const xs = anakTampil.map((anak) => jalan(anak, tingkat + 1));
      x = (Math.min(...xs) + Math.max(...xs)) / 2;
      for (const anak of anakTampil) sisi.push({ dari: n.id, ke: anak.id });
    }

    posisi.set(n.id, { x, y });
    return x;
  }

  jalan(akar, 0);
  return { posisi, sisi, lebar: Math.max(urutanDaun * JARAK + 56, 320) };
}

interface TreeVizProps {
  akar: TreeNode;
  /** Simpul yang baru berubah, diberi sorotan. */
  sorot?: string | null;
}

export function TreeViz({ akar, sorot = null }: TreeVizProps) {
  const [tertutup, setTertutup] = useState<Set<string>>(new Set());

  const { posisi, sisi, lebar } = hitungTataLetak(akar, tertutup);
  const tinggi = Math.max(...[...posisi.values()].map((p) => p.y)) + TINGGI_KOTAK + 24;

  function toggle(id: string) {
    setTertutup((lama) => {
      const baru = new Set(lama);
      if (baru.has(id)) baru.delete(id);
      else baru.add(id);
      return baru;
    });
  }

  const semua = (() => {
    const daftar: TreeNode[] = [];
    const jalan = (n: TreeNode) => {
      daftar.push(n);
      for (const anak of n.children) jalan(anak);
    };
    jalan(akar);
    return daftar;
  })();

  return (
    <figure className="m-0">
      <div className="mb-2 flex flex-wrap gap-1.5">
        <button
          type="button"
          className="btn btn-kecil"
          onClick={() => setTertutup(new Set(semua.filter((n) => n.children.length > 0).map((n) => n.id)))}
        >
          Tutup semua cabang
        </button>
        <button type="button" className="btn btn-kecil" onClick={() => setTertutup(new Set())}>
          Buka semua
        </button>
      </div>

      <div className="min-w-0 overflow-x-auto">
        <svg
          viewBox={`0 0 ${lebar} ${tinggi}`}
          role="tree"
          aria-label={`Hierarki peternakan, ${semua.length} simpul`}
          className="block"
          style={{ fontFamily: 'var(--font-sans)', width: `${lebar}px`, minWidth: `${lebar}px` }}
        >
          {sisi.map(({ dari, ke }) => {
            const a = posisi.get(dari);
            const b = posisi.get(ke);
            if (!a || !b) return null;
            const y1 = a.y + TINGGI_KOTAK;
            const y2 = b.y;
            const tengah = (y1 + y2) / 2;
            return (
              <path
                key={`${dari}-${ke}`}
                d={`M ${a.x} ${y1} V ${tengah} H ${b.x} V ${y2}`}
                fill="none"
                stroke="var(--rule-strong)"
                strokeWidth="1"
              />
            );
          })}

          {[...posisi.entries()].map(([id, p]) => {
            const node = semua.find((n) => n.id === id);
            if (!node) return null;
            const punyaAnak = node.children.length > 0;
            const ditutup = tertutup.has(id);
            const disorot = sorot === id;
            const warna =
              node.type === 'farm'
                ? 'var(--accent)'
                : node.type === 'area'
                  ? 'var(--ink)'
                  : node.type === 'pond'
                    ? 'var(--rule-strong)'
                    : 'var(--muted)';

            return (
              <g
                key={id}
                role="treeitem"
                aria-expanded={punyaAnak ? !ditutup : undefined}
                aria-label={`${node.type} ${node.nama}`}
                onClick={() => punyaAnak && toggle(id)}
                style={{ cursor: punyaAnak ? 'pointer' : 'default' }}
              >
                <rect
                  x={p.x - LEBAR_SIMPUL / 2}
                  y={p.y}
                  width={LEBAR_SIMPUL}
                  height={TINGGI_KOTAK}
                  rx={3}
                  fill={disorot ? 'var(--accent-soft)' : 'var(--surface)'}
                  stroke={disorot ? 'var(--accent)' : warna}
                  strokeWidth={disorot ? 1.8 : 1}
                  className={disorot ? 'sorot-langkah' : undefined}
                />
                <text
                  x={p.x - LEBAR_SIMPUL / 2 + 6}
                  y={p.y + 12}
                  fontSize="8.5"
                  letterSpacing="0.6"
                  fill="var(--muted)"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  {node.type.toUpperCase()}
                  {punyaAnak ? (ditutup ? ` +${node.children.length}` : '') : ''}
                </text>
                <text x={p.x - LEBAR_SIMPUL / 2 + 6} y={p.y + 23} fontSize="10.5" fill="var(--ink)">
                  {node.nama.length > 17 ? `${node.nama.slice(0, 16)}…` : node.nama}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <figcaption className="label mt-1 block">
        Klik simpul untuk membuka atau menutup cabang · {posisi.size} dari {semua.length} simpul tampil
      </figcaption>
    </figure>
  );
}
