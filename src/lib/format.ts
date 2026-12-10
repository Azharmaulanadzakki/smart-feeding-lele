/**
 * Pemformatan angka dan waktu dengan lokal Indonesia.
 * Angka memakai koma desimal (mis. 79,17) mengikuti kebiasaan naskah.
 */

export function formatAngka(nilai: number, desimal = 0): string {
  if (!Number.isFinite(nilai)) return '—';
  return nilai.toLocaleString('id-ID', {
    minimumFractionDigits: desimal,
    maximumFractionDigits: desimal,
  });
}

export function formatGram(nilai: number): string {
  const desimal = Number.isInteger(nilai) ? 0 : 1;
  return `${formatAngka(nilai, desimal)} g`;
}

export function formatPersen(nilai: number, desimal = 2): string {
  return `${formatAngka(nilai, desimal)}%`;
}

export function formatDetik(nilai: number, desimal = 1): string {
  return `${formatAngka(nilai, desimal)} s`;
}

export function formatTanggal(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatWaktu(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatJam(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString('id-ID', { hour12: false });
}

/** Tanggal hari ini dalam bentuk "9 Desember 2026" untuk kepala dokumen. */
export function tanggalPanjang(d = new Date()): string {
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}
