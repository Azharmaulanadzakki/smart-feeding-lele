import type { ReactNode } from 'react';
import { parseMarkdown, slug, type Blok } from '../lib/markdown';

/**
 * Renderer Markdown untuk halaman /docs.
 * Semua gaya diambil dari kelas .dokumen pada index.css.
 */

function inline(teks: string, kunciAwalan: string): ReactNode[] {
  const pola = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\)|\*[^*]+\*)/g;
  const bagian = teks.split(pola).filter((b) => b !== '');
  return bagian.map((b, i) => {
    const kunci = `${kunciAwalan}-${i}`;

    if (b.startsWith('**') && b.endsWith('**')) {
      return <strong key={kunci}>{b.slice(2, -2)}</strong>;
    }
    if (b.startsWith('`') && b.endsWith('`')) {
      return <code key={kunci}>{b.slice(1, -1)}</code>;
    }
    if (b.startsWith('*') && b.endsWith('*') && b.length > 2) {
      return <em key={kunci}>{b.slice(1, -1)}</em>;
    }
    const tautan = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(b);
    if (tautan) {
      const href = tautan[2] ?? '#';
      const luar = href.startsWith('http');
      return (
        <a
          key={kunci}
          href={href}
          className="tautan"
          {...(luar ? { target: '_blank', rel: 'noreferrer noopener' } : {})}
        >
          {tautan[1]}
        </a>
      );
    }
    return <span key={kunci}>{b}</span>;
  });
}

function renderBlok(blok: Blok, i: number): ReactNode {
  switch (blok.tipe) {
    case 'judul': {
      // Judul level 1 dilewati: judul dokumen sudah tampil pada kepala halaman.
      if (blok.level === 1) return null;
      const isi = inline(blok.teks, `h${i}`);
      const id = slug(blok.teks);
      if (blok.level === 2) return <h2 key={i} id={id}>{isi}</h2>;
      if (blok.level === 3) return <h3 key={i} id={id}>{isi}</h3>;
      return <h4 key={i} id={id}>{isi}</h4>;
    }
    case 'paragraf':
      return <p key={i}>{inline(blok.teks, `p${i}`)}</p>;
    case 'daftar': {
      const Tag = blok.berurut ? 'ol' : 'ul';
      return (
        <Tag key={i}>
          {blok.item.map((it, j) => (
            <li key={j}>{inline(it, `l${i}-${j}`)}</li>
          ))}
        </Tag>
      );
    }
    case 'kode':
      return (
        <pre key={i} data-bahasa={blok.bahasa || undefined}>
          <code>{blok.isi}</code>
        </pre>
      );
    case 'tabel':
      return (
        <table key={i}>
          <thead>
            <tr>
              {blok.kepala.map((h, j) => (
                <th key={j}>{inline(h, `th${i}-${j}`)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {blok.baris.map((r, j) => (
              <tr key={j}>
                {r.map((c, k) => (
                  <td key={k}>{inline(c, `td${i}-${j}-${k}`)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      );
    case 'kutipan':
      return <blockquote key={i}>{inline(blok.teks, `q${i}`)}</blockquote>;
    case 'garis':
      return <hr key={i} />;
    default:
      return null;
  }
}

export function Markdown({ isi }: { isi: string }) {
  const blok = parseMarkdown(isi);
  return <div className="dokumen">{blok.map(renderBlok)}</div>;
}

/** Daftar judul level 2/3 untuk daftar isi samping. */
export function daftarIsi(isi: string): { level: number; teks: string; id: string }[] {
  return parseMarkdown(isi)
    .filter((b): b is Extract<Blok, { tipe: 'judul' }> => b.tipe === 'judul' && b.level >= 2 && b.level <= 3)
    .map((b) => ({ level: b.level, teks: b.teks.replace(/[*`]/g, ''), id: slug(b.teks) }));
}
