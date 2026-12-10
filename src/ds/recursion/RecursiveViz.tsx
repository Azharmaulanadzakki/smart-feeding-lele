import { formatGram } from '../../lib/format';
import type { JejakPanggilan } from './Recursive';

/**
 * Pohon pemanggilan: setiap baris satu pemanggilan fungsi, menjorok sesuai
 * kedalaman rekursi. Urutan tampil adalah urutan penyelesaian (post-order),
 * yaitu saat nilai dikembalikan ke pemanggil.
 */

interface RecursiveVizProps {
  jejak: JejakPanggilan[];
  kedalamanMaks: number;
  total: number;
}

const LABEL_TIPE: Record<string, string> = {
  farm: 'peternakan',
  area: 'area',
  pond: 'kolam',
  feeder: 'feeder',
};

export function RecursiveViz({ jejak, kedalamanMaks, total }: RecursiveVizProps) {
  if (jejak.length === 0) {
    return (
      <p className="px-1 py-3 text-[12.5px] text-muted-foreground">
        Belum ada pemanggilan. Tekan "Hitung total" untuk menjalankan rekursi dan merekam jejaknya.
      </p>
    );
  }

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-border pb-1.5">
        <span className="label">pohon pemanggilan</span>
        <span className="font-mono text-[11px] text-muted-foreground">
          {jejak.length} pemanggilan · kedalaman maks {kedalamanMaks} · total {formatGram(total)}
        </span>
      </div>
      <ol className="max-h-[380px] space-y-0 overflow-y-auto">
        {jejak.map((j) => (
          <li
            key={`${j.urutan}-${j.simpulId}`}
            className="flex items-baseline gap-2 border-b border-border/60 py-1 text-[12px] last:border-b-0"
            style={{ paddingLeft: `${(j.kedalaman - 1) * 18}px` }}
          >
            <span className="w-5 shrink-0 font-mono text-[10px] text-muted-foreground">{j.urutan}</span>
            <span className="w-6 shrink-0 font-mono text-[10px] text-muted-foreground">d{j.kedalaman}</span>
            <span
              className={`shrink-0 ${j.kasusDasar ? 'chip chip-aksen' : 'chip'}`}
              title={j.kasusDasar ? 'kasus dasar' : 'kasus rekursif'}
            >
              {j.kasusDasar ? 'dasar' : 'rekursif'}
            </span>
            <span className="min-w-0 flex-1 truncate">
              <span className="font-mono text-[11px]">{j.simpulId}</span>{' '}
              <span className="text-muted-foreground">({LABEL_TIPE[j.tipe] ?? j.tipe})</span> {j.nama}
            </span>
            <span className="shrink-0 font-mono text-[11px] tabular-nums">{formatGram(j.nilai)}</span>
          </li>
        ))}
      </ol>
      <p className="mt-2 border-t border-border pt-1.5 text-[11px] leading-snug text-muted-foreground">
        Baris menjorok lebih dalam berarti pemanggilan berada lebih dalam pada tumpukan rekursi.
        Nilai pada baris akar (paling bawah) adalah total akhir.
      </p>
    </div>
  );
}
