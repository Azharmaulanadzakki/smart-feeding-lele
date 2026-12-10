import { describe, expect, it } from 'vitest';
import { parseMarkdown, slug } from './markdown';

describe('parseMarkdown', () => {
  it('mengenali judul dengan level yang benar', () => {
    const blok = parseMarkdown('# Satu\n## Dua\n### Tiga');
    expect(blok).toEqual([
      { tipe: 'judul', level: 1, teks: 'Satu' },
      { tipe: 'judul', level: 2, teks: 'Dua' },
      { tipe: 'judul', level: 3, teks: 'Tiga' },
    ]);
  });

  it('menggabungkan baris berurutan menjadi satu paragraf', () => {
    const blok = parseMarkdown('baris pertama\nbaris kedua\n\nparagraf baru');
    expect(blok).toHaveLength(2);
    expect(blok[0]).toEqual({ tipe: 'paragraf', teks: 'baris pertama baris kedua' });
  });

  it('mengenali daftar tak berurut dan berurut', () => {
    const blok = parseMarkdown('- satu\n- dua\n\n1. pertama\n2. kedua');
    expect(blok[0]).toEqual({ tipe: 'daftar', berurut: false, item: ['satu', 'dua'] });
    expect(blok[1]).toEqual({ tipe: 'daftar', berurut: true, item: ['pertama', 'kedua'] });
  });

  it('mengenali blok kode beserta bahasanya', () => {
    const blok = parseMarkdown('```ts\nconst a = 1;\n```');
    expect(blok).toEqual([{ tipe: 'kode', bahasa: 'ts', isi: 'const a = 1;' }]);
  });

  it('mengenali tabel', () => {
    const blok = parseMarkdown('| A | B |\n| --- | --- |\n| 1 | 2 |\n| 3 | 4 |');
    expect(blok).toEqual([
      { tipe: 'tabel', kepala: ['A', 'B'], baris: [['1', '2'], ['3', '4']] },
    ]);
  });

  it('mengenali kutipan dan garis', () => {
    const blok = parseMarkdown('> catatan penting\n\n---');
    expect(blok[0]).toEqual({ tipe: 'kutipan', teks: 'catatan penting' });
    expect(blok[1]).toEqual({ tipe: 'garis' });
  });

  it('tidak macet pada input kosong', () => {
    expect(parseMarkdown('')).toEqual([]);
    expect(parseMarkdown('\n\n\n')).toEqual([]);
  });

  it('memisahkan blok kode dari paragraf sekitarnya', () => {
    const blok = parseMarkdown('sebelum\n```\nkode\n```\nsesudah');
    expect(blok.map((b) => b.tipe)).toEqual(['paragraf', 'kode', 'paragraf']);
  });
});

describe('slug', () => {
  it('membuat id dari judul', () => {
    expect(slug('Stack — riwayat konfigurasi')).toBe('stack-riwayat-konfigurasi');
    expect(slug('Analisis kompleksitas')).toBe('analisis-kompleksitas');
  });
});
