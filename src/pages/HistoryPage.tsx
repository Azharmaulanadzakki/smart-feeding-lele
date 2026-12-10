import { useMemo, useState } from 'react';
import { Download, History } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { repo } from '@/lib/db';
import { useAsyncData } from '@/lib/useAsyncData';
import { formatGram, formatWaktu } from '@/lib/format';
import { unduh } from '@/lib/exportHasil';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { KepalaHalaman, Kosong, Nilai } from '@/components/ui';

const SEMUA = 'semua';

export function HistoryPage() {
  const { sesi } = useAuth();
  const farmId = sesi?.farm_id ?? 'FARM-1';

  const [kolamFilter, setKolamFilter] = useState(SEMUA);

  const { data: transaksi } = useAsyncData(() => repo.listTransactions(farmId, 200), [farmId]);
  const { data: kolam } = useAsyncData(() => repo.listPonds(farmId), [farmId]);
  const { data: feeder } = useAsyncData(() => repo.listFeeders(farmId), [farmId]);

  const namaKolam = (id: string) => kolam?.find((k) => k.id === id)?.nama ?? id;
  const namaFeeder = (id: string) => feeder?.find((f) => f.id === id)?.nama ?? id;

  const baris = useMemo(
    () => (transaksi ?? []).filter((t) => kolamFilter === SEMUA || t.pond_id === kolamFilter),
    [transaksi, kolamFilter],
  );

  const totalPakan = baris.reduce((n, t) => n + t.measured_g, 0);
  const rataGalat = baris.length === 0 ? 0 : baris.reduce((n, t) => n + t.error_pct, 0) / baris.length;

  function ekspor() {
    const kepala = ['waktu', 'kolam', 'feeder', 'target_g', 'terukur_g', 'galat_pct', 'delay_s'];
    const isi = baris.map((t) =>
      [
        t.executed_at,
        namaKolam(t.pond_id),
        namaFeeder(t.feeder_id),
        t.scheduled_g,
        t.measured_g,
        t.error_pct,
        t.delay_s,
      ].join(';'),
    );
    unduh('riwayat-pakan.csv', [kepala.join(';'), ...isi].join('\r\n'), 'text/csv');
  }

  return (
    <>
      <KepalaHalaman
        judul="Riwayat pakan"
        ringkas="Catatan setiap pemberian pakan: takaran target, takaran terukur, galat, dan keterlambatan."
        aksi={
          <Button variant="outline" onClick={ekspor} disabled={baris.length === 0}>
            <Download className="size-4" />
            Ekspor CSV
          </Button>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="pt-4">
            <Nilai label="Transaksi" nilai={baris.length} satuan="baris" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <Nilai label="Total pakan terukur" nilai={formatGram(Math.round(totalPakan * 10) / 10)} />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <Nilai
              label="Rata-rata galat"
              nilai={Math.round(rataGalat * 100) / 100}
              satuan="%"
              peringatan={rataGalat > 3}
              catatan="Batas toleransi 3%"
            />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Transaksi terbaru</CardTitle>
            <CardDescription className="mt-1">Maksimum 200 baris terakhir.</CardDescription>
          </div>
          <CardAction>
            <Select value={kolamFilter} onValueChange={setKolamFilter}>
              <SelectTrigger size="sm" className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={SEMUA}>Semua kolam</SelectItem>
                {(kolam ?? []).map((k) => (
                  <SelectItem key={k.id} value={k.id}>
                    {k.nama}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardAction>
        </CardHeader>
        <CardContent className="px-0 pb-0">
          {baris.length === 0 ? (
            <div className="px-4 pb-4">
              <Kosong
                ikon={<History className="size-5" />}
                judul="Belum ada transaksi"
                langkah="Transaksi tercatat otomatis setelah perangkat melaporkan pemberian selesai, atau setelah perintah manual dijalankan."
              />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Waktu</TableHead>
                  <TableHead>Kolam</TableHead>
                  <TableHead>Feeder</TableHead>
                  <TableHead className="text-right">Target</TableHead>
                  <TableHead className="text-right">Terukur</TableHead>
                  <TableHead className="text-right">Galat</TableHead>
                  <TableHead className="text-right">Delay</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {baris.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className="text-[12.5px] tabular-nums">{formatWaktu(t.executed_at)}</TableCell>
                    <TableCell className="font-medium">{namaKolam(t.pond_id)}</TableCell>
                    <TableCell className="text-muted-foreground">{namaFeeder(t.feeder_id)}</TableCell>
                    <TableCell className="text-right tabular-nums">{t.scheduled_g}</TableCell>
                    <TableCell className="text-right tabular-nums">{t.measured_g}</TableCell>
                    <TableCell className="text-right">
                      <Badge variant={t.error_pct > 3 ? 'warning' : 'success'}>{t.error_pct}%</Badge>
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground tabular-nums">{t.delay_s} s</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </>
  );
}
