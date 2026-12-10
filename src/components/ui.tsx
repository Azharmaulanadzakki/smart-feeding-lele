import type { ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { StatusPerintah } from '../lib/types';

/** Komponen penyajian bersama untuk halaman operasional dan laboratorium. */

interface PanelProps {
  judul: string;
  keterangan?: ReactNode;
  aksi?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function Panel({ judul, keterangan, aksi, children, className }: PanelProps) {
  return (
    <Card className={cn('min-w-0', className)}>
      <CardHeader>
        <div className="min-w-0">
          <CardTitle>{judul}</CardTitle>
          {keterangan ? <CardDescription className="mt-1">{keterangan}</CardDescription> : null}
        </div>
        {aksi ? <CardAction>{aksi}</CardAction> : null}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

interface NilaiProps {
  label: string;
  nilai: ReactNode;
  satuan?: string;
  catatan?: ReactNode;
  peringatan?: boolean;
}

export function Nilai({ label, nilai, satuan, catatan, peringatan = false }: NilaiProps) {
  return (
    <div>
      <div className="text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">{label}</div>
      <div
        className={cn(
          'mt-1 text-[20px] font-semibold leading-none tracking-tight tabular-nums',
          peringatan ? 'text-[var(--warn)]' : 'text-foreground',
        )}
      >
        {nilai}
        {satuan ? <span className="ml-1 text-[11px] font-normal text-muted-foreground">{satuan}</span> : null}
      </div>
      {catatan ? <div className="mt-1 text-[11px] leading-snug text-muted-foreground">{catatan}</div> : null}
    </div>
  );
}

interface MeterProps {
  persen: number;
  ambang?: number;
}

export function Meter({ persen, ambang = 20 }: MeterProps) {
  const rendah = persen < ambang;
  const lebar = Math.max(0, Math.min(100, persen));
  return (
    <div className="flex items-center gap-2">
      <div
        className="h-1.5 w-full min-w-16 overflow-hidden rounded-full bg-secondary"
        role="meter"
        aria-valuenow={persen}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Persediaan ${persen} persen`}
      >
        <div
          className={cn('h-full rounded-full', rendah ? 'bg-[var(--warn)]' : 'bg-primary')}
          style={{ width: `${lebar}%` }}
        />
      </div>
      <span
        className={cn(
          'w-12 shrink-0 text-right text-[12px] font-medium tabular-nums',
          rendah ? 'text-[var(--warn)]' : 'text-foreground',
        )}
      >
        {persen.toFixed(1)}%
      </span>
    </div>
  );
}

interface KosongProps {
  judul: string;
  langkah: string;
  aksi?: ReactNode;
  ikon?: ReactNode;
}

export function Kosong({ judul, langkah, aksi, ikon }: KosongProps) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-[#cbd9e5] bg-[#fbfdff] px-5 py-8 text-center">
      {ikon ? <div className="text-muted-foreground/70">{ikon}</div> : null}
      <p className="text-[13.5px] font-medium">{judul}</p>
      <p className="max-w-sm text-[12.5px] leading-relaxed text-muted-foreground">{langkah}</p>
      {aksi ? <div className="mt-1 flex justify-center">{aksi}</div> : null}
    </div>
  );
}

const LABEL_STATUS: Record<StatusPerintah, string> = {
  queued: 'Menunggu',
  sent: 'Dikirim',
  done: 'Selesai',
  failed: 'Gagal',
  cancelled: 'Dibatalkan',
};

export function StatusChip({ status }: { status: StatusPerintah }) {
  const varian =
    status === 'done'
      ? 'success'
      : status === 'failed'
        ? 'destructive'
        : status === 'sent'
          ? 'info'
          : 'outline';
  return <Badge variant={varian}>{LABEL_STATUS[status]}</Badge>;
}

export interface Langkah {
  no: number;
  operasi: string;
  keterangan: string;
  waktu: string;
}

export function DaftarLangkah({ langkah, tinggi = 'max-h-72' }: { langkah: Langkah[]; tinggi?: string }) {
  if (langkah.length === 0) {
    return (
      <p className="py-3 text-[12.5px] leading-relaxed text-muted-foreground">
        Belum ada langkah. Jalankan satu operasi; setiap operasi dicatat di sini beserta keadaan
        struktur setelahnya.
      </p>
    );
  }
  return (
    <ol className={cn('divide-y divide-border overflow-y-auto', tinggi)}>
      {langkah.map((l) => (
        <li key={l.no} className="flex items-start gap-2.5 py-2 text-[12.5px]">
          <span className="w-5 shrink-0 pt-0.5 text-[11px] text-muted-foreground tabular-nums">
            {String(l.no).padStart(2, '0')}
          </span>
          <span className="w-20 shrink-0 text-[12px] font-medium">{l.operasi}</span>
          <span className="min-w-0 flex-1 leading-snug text-muted-foreground">{l.keterangan}</span>
          <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">{l.waktu}</span>
        </li>
      ))}
    </ol>
  );
}

export function Pesan({ jenis, children }: { jenis: 'galat' | 'info' | 'sukses'; children: ReactNode }) {
  const gaya =
    jenis === 'galat'
      ? 'border-[#f0c9c4] bg-[#fdf3f2] text-destructive'
      : jenis === 'sukses'
        ? 'border-[#bfe0cd] bg-[var(--ok-soft)] text-[var(--ok)]'
        : 'border-[#bfdcf0] bg-accent text-accent-foreground';
  const Ikon = jenis === 'galat' ? AlertCircle : jenis === 'sukses' ? CheckCircle2 : Info;

  return (
    <div
      className={cn('flex items-start gap-2 rounded-md border px-3 py-2 text-[12.5px] leading-relaxed', gaya)}
      role={jenis === 'galat' ? 'alert' : undefined}
    >
      <Ikon className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function CatatanKompleksitas({ children }: { children: ReactNode }) {
  return (
    <div className="mt-3 border-t border-border pt-2.5 text-[11.5px] leading-relaxed text-muted-foreground">
      {children}
    </div>
  );
}

interface KepalaProps {
  judul: string;
  ringkas: ReactNode;
  kode?: string;
  aksi?: ReactNode;
}

export function KepalaHalaman({ judul, ringkas, aksi }: KepalaProps) {
  return (
    <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-[20px] font-semibold leading-tight tracking-tight sm:text-[22px]">{judul}</h1>
        <p className="mt-1 max-w-2xl text-[12.5px] leading-relaxed text-muted-foreground">{ringkas}</p>
      </div>
      {aksi ? <div className="flex flex-wrap items-center gap-2">{aksi}</div> : null}
    </header>
  );
}
