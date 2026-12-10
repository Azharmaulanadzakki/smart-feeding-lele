/**
 * Parser Markdown kecil untuk halaman /docs.
 *
 * Sengaja ditulis sendiri: hanya mendukung konstruksi yang dipakai pada berkas
 * dokumentasi (judul, paragraf, daftar, tabel, blok kode, kutipan, garis), tanpa
 * pustaka tambahan dan tanpa dangerouslySetInnerHTML.
 */

export type Blok =
  | { tipe: 'judul'; level: number; teks: string }
  | { tipe: 'paragraf'; teks: string }
  | { tipe: 'daftar'; berurut: boolean; item: string[] }
  | { tipe: 'kode'; bahasa: string; isi: string }
  | { tipe: 'tabel'; kepala: string[]; baris: string[][] }
  | { tipe: 'kutipan'; teks: string }
  | { tipe: 'garis' };

/** Ubah teks judul menjadi id yang stabil untuk tautan jangkar. */
export function slug(teks: string): string {
  return teks
    .toLowerCase()
    .replace(/[`*_[\]()]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
}

function pecahBarisTabel(baris: string): string[] {
  return baris
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((sel) => sel.trim());
}

const PEMISAH_TABEL = /^\|?[\s:-]*-[\s:|-]*\|?$/;

export function parseMarkdown(md: string): Blok[] {
  const baris = md.replace(/\r\n/g, '\n').split('\n');
  const keluaran: Blok[] = [];
  let i = 0;

  while (i < baris.length) {
    const kini = baris[i] ?? '';

    // Blok kode berpagar
    if (kini.trimStart().startsWith('```')) {
      const bahasa = kini.trim().slice(3).trim();
      const isi: string[] = [];
      i += 1;
      while (i < baris.length && !(baris[i] ?? '').trimStart().startsWith('```')) {
        isi.push(baris[i] ?? '');
        i += 1;
      }
      i += 1; // lewati pagar penutup
      keluaran.push({ tipe: 'kode', bahasa, isi: isi.join('\n') });
      continue;
    }

    // Garis pemisah
    if (/^\s*(---|\*\*\*|___)\s*$/.test(kini)) {
      keluaran.push({ tipe: 'garis' });
      i += 1;
      continue;
    }

    // Judul
    const judul = /^(#{1,6})\s+(.*)$/.exec(kini);
    if (judul) {
      keluaran.push({ tipe: 'judul', level: (judul[1] ?? '#').length, teks: (judul[2] ?? '').trim() });
      i += 1;
      continue;
    }

    // Tabel: baris berisi pipa dan baris berikutnya adalah pemisah
    if (kini.trim().startsWith('|') && PEMISAH_TABEL.test((baris[i + 1] ?? '').trim()) && (baris[i + 1] ?? '').includes('-')) {
      const kepala = pecahBarisTabel(kini);
      const isi: string[][] = [];
      i += 2;
      while (i < baris.length && (baris[i] ?? '').trim().startsWith('|')) {
        isi.push(pecahBarisTabel(baris[i] ?? ''));
        i += 1;
      }
      keluaran.push({ tipe: 'tabel', kepala, baris: isi });
      continue;
    }

    // Kutipan
    if (kini.trimStart().startsWith('>')) {
      const isi: string[] = [];
      while (i < baris.length && (baris[i] ?? '').trimStart().startsWith('>')) {
        isi.push((baris[i] ?? '').trimStart().replace(/^>\s?/, ''));
        i += 1;
      }
      keluaran.push({ tipe: 'kutipan', teks: isi.join(' ').trim() });
      continue;
    }

    // Daftar
    const butir = /^(\s*)([-*+]|\d+\.)\s+(.*)$/.exec(kini);
    if (butir) {
      const berurut = /\d+\./.test(butir[2] ?? '');
      const item: string[] = [];
      while (i < baris.length) {
        const cocok = /^(\s*)([-*+]|\d+\.)\s+(.*)$/.exec(baris[i] ?? '');
        if (!cocok) break;
        item.push((cocok[3] ?? '').trim());
        i += 1;
      }
      keluaran.push({ tipe: 'daftar', berurut, item });
      continue;
    }

    // Paragraf
    if (kini.trim() !== '') {
      const isi: string[] = [];
      while (i < baris.length) {
        const l = baris[i] ?? '';
        if (l.trim() === '') break;
        if (/^(#{1,6})\s+/.test(l)) break;
        if (l.trimStart().startsWith('```')) break;
        if (l.trim().startsWith('|')) break;
        if (/^(\s*)([-*+]|\d+\.)\s+/.test(l)) break;
        if (l.trimStart().startsWith('>')) break;
        isi.push(l.trim());
        i += 1;
      }
      keluaran.push({ tipe: 'paragraf', teks: isi.join(' ') });
      continue;
    }

    i += 1;
  }

  return keluaran;
}
