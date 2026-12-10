import type { BarisHasil } from './testing';

/**
 * Ekspor hasil pengujian ke CSV dan JSON.
 * CSV memakai pemisah titik koma agar aman dibuka di Excel berlokal Indonesia.
 */

export interface MetaEkspor {
  waktuEksekusi: string;
  ulangan: number;
  mode: string;
  jumlahLulus: number;
  jumlahGagal: number;
  durasiMs: number;
}

function amankan(nilai: string): string {
  const perluKutip = /[";\n\r]/.test(nilai);
  const bersih = nilai.replace(/"/g, '""');
  return perluKutip ? `"${bersih}"` : bersih;
}

export function keCsv(baris: BarisHasil[]): string {
  const kunciMetrik = [...new Set(baris.flatMap((b) => Object.keys(b.metrik)))].sort();
  const kepala = [
    'kelompok',
    'id',
    'skenario',
    'harapan',
    'aktual',
    'status',
    'ulangan',
    ...kunciMetrik,
  ];

  const isi = baris.map((b) => {
    const dasar = [
      b.kelompok,
      b.id,
      b.nama,
      b.harapan,
      b.aktual,
      b.lulus ? 'lulus' : 'gagal',
      String(b.ulangan),
    ];
    const metrik = kunciMetrik.map((k) => {
      const nilai = b.metrik[k];
      return nilai === undefined ? '' : String(nilai).replace('.', ',');
    });
    return [...dasar, ...metrik].map(amankan).join(';');
  });

  return [kepala.join(';'), ...isi].join('\r\n');
}

export function keJson(baris: BarisHasil[], meta: MetaEkspor): string {
  return JSON.stringify(
    {
      meta: {
        ...meta,
        keterangan:
          'Hasil pengujian fungsional Smart Feeding. Angka berlaku untuk lingkungan simulasi, bukan perangkat fisik atau kolam sesungguhnya.',
      },
      hasil: baris,
    },
    null,
    2,
  );
}

/** Picu unduhan berkas di peramban. */
export function unduh(namaBerkas: string, isi: string, mime: string): void {
  const blob = new Blob([isi], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = namaBerkas;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
