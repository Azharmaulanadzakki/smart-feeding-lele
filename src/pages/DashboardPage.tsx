import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, CalendarClock, Droplets, Package, TrendingDown } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { repo } from '@/lib/db';
import { useAsyncData } from '@/lib/useAsyncData';
import { formatGram, formatWaktu, tanggalPanjang } from '@/lib/format';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { KepalaHalaman, Kosong, Meter, Nilai } from '@/components/ui';

const AMBANG_MENIPIS = 20;

function menitDariJam(jam: string): number {
  const [h, m] = jam.split(':');
  return Number(h) * 60 + Number(m ?? 0);
}

export function DashboardPage() {
  const { sesi } = useAuth();
  const farmId = sesi?.farm_id ?? 'FARM-1';

  const { data: stok } = useAsyncData(() => repo.listFeedStock(farmId), [farmId]);
  const { data: feeder } = useAsyncData(() => repo.listFeeders(farmId), [farmId]);
  const { data: kolam } = useAsyncData(() => repo.listPonds(farmId), [farmId]);
  const { data: jadwal } = useAsyncData(() => repo.listSchedules(farmId), [farmId]);
  const { data: transaksi } = useAsyncData(() => repo.listTransactions(farmId, 6), [farmId]);
  const { data: agregat } = useAsyncData(() => repo.farmAggregate(farmId), [farmId]);

  const sekarang = new Date();
  const menitSekarang = sekarang.getHours() * 60 + sekarang.getMinutes();

  const aktif = (jadwal ?? []).filter((s) => s.aktif);
  const berikutnya = [...aktif].sort((a, b) => {
    const da = (menitDariJam(a.waktu) - menitSekarang + 1440) % 1440;
    const db = (menitDariJam(b.waktu) - menitSekarang + 1440) % 1440;
    return da - db;
  })[0];

  const namaKolam = (id: string) => kolam?.find((k) => k.id === id)?.nama ?? id;
  const namaFeeder = (id: string) => feeder?.find((f) => f.id === id)?.nama ?? id;

  const barisStok = (stok ?? []).map((s) => {
    const f = feeder?.find((x) => x.id === s.feeder_id);
    return { ...s, feederNama: f?.nama ?? s.feeder_id, kolamNama: f ? namaKolam(f.pond_id) : '-' };
  });
  const menipis = barisStok.filter((b) => b.persen < AMBANG_MENIPIS);

  const hariIni = sekarang.toISOString().slice(0, 10);
  const totalHariIni = (transaksi ?? [])
    .filter((t) => t.executed_at.slice(0, 10) === hariIni)
    .reduce((n, t) => n + t.measured_g, 0);

  return (
    <>
      <KepalaHalaman
        judul="Dashboard"
        ringkas={`Ringkasan operasional tambak, ${tanggalPanjang(sekarang)}.`}
        aksi={
          <>
            <Button variant="outline" asChild>
              <Link to="/feed-stock">
                <Package className="size-4" />
                Persediaan
              </Link>
            </Button>
            <Button asChild>
              <Link to="/schedules">
                <CalendarClock className="size-4" />
                Kelola jadwal
              </Link>
            </Button>
          </>
        }
      />

      {menipis.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#f3d3b0] bg-[var(--warn-soft)] px-3.5 py-2.5">
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-[var(--warn)]" />
            <p className="text-[12.5px] leading-relaxed text-[var(--warn)]">
              <span className="font-medium">{menipis.length} feeder</span> memiliki persediaan di
              bawah {AMBANG_MENIPIS}%: {menipis.map((m) => m.feederNama).join(', ')}.
            </p>
          </div>
          <Button size="sm" variant="outline" asChild className="border-[#e9c39a] text-[var(--warn)]">
            <Link to="/feed-stock">Periksa persediaan</Link>
          </Button>
        </div>
      )}

      <div className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Card>
          <CardContent className="pt-4">
            <Nilai
              label="Pakan hari ini"
              nilai={formatGram(totalHariIni)}
              catatan="Jumlah takaran terukur dari transaksi hari ini"
            />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <Nilai
              label="Jadwal aktif"
              nilai={aktif.length}
              satuan={`dari ${jadwal?.length ?? 0}`}
              catatan="Jadwal yang dijalankan perangkat"
            />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <Nilai
              label="Rata galat takaran"
              nilai={agregat?.rata_galat_persen ?? 0}
              satuan="%"
              catatan="Selisih takaran terukur terhadap target"
            />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <Nilai
              label="Feeder menipis"
              nilai={menipis.length}
              satuan="unit"
              peringatan={menipis.length > 0}
              catatan={`Ambang peringatan ${AMBANG_MENIPIS}%`}
            />
          </CardContent>
        </Card>
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Persediaan per feeder</CardTitle>
              <CardDescription className="mt-1">
                Persentase dihitung dari jarak sensor ultrasonik terhadap tinggi wadah.
              </CardDescription>
            </div>
            <CardAction>
              <Badge variant="outline">{barisStok.length} feeder</Badge>
            </CardAction>
          </CardHeader>
          <CardContent className="px-0 pb-0">
            {barisStok.length === 0 ? (
              <div className="px-4 pb-4">
                <Kosong
                  ikon={<Droplets className="size-5" />}
                  judul="Belum ada catatan persediaan"
                  langkah="Isi data feed_stock untuk setiap feeder, atau jalankan seed pada supabase/schema.sql."
                />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Feeder</TableHead>
                    <TableHead>Kolam</TableHead>
                    <TableHead className="w-40">Persediaan</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Terakhir dibaca</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {barisStok.map((b) => (
                    <TableRow key={b.id}>
                      <TableCell className="font-medium">{b.feederNama}</TableCell>
                      <TableCell className="text-muted-foreground">{b.kolamNama}</TableCell>
                      <TableCell>
                        <Meter persen={b.persen} ambang={AMBANG_MENIPIS} />
                      </TableCell>
                      <TableCell>
                        {b.persen < AMBANG_MENIPIS ? (
                          <Badge variant="warning">Isi ulang</Badge>
                        ) : (
                          <Badge variant="success">Cukup</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right text-[12px] text-muted-foreground">
                        {formatWaktu(b.updated_at)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <div className="grid gap-4">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Jadwal terdekat</CardTitle>
                <CardDescription className="mt-1">Berdasarkan jam perangkat.</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              {berikutnya ? (
                <>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[26px] font-semibold leading-none tabular-nums">
                      {berikutnya.waktu}
                    </span>
                    <Badge variant="info">{formatGram(berikutnya.takaran_g)}</Badge>
                  </div>
                  <p className="mt-2 text-[13px] font-medium">{namaKolam(berikutnya.pond_id)}</p>
                  <p className="text-[12px] text-muted-foreground">{namaFeeder(berikutnya.feeder_id)}</p>
                  <Button variant="outline" size="sm" className="mt-3 w-full" asChild>
                    <Link to="/schedules">
                      Lihat semua jadwal
                      <ArrowRight className="size-3.5" />
                    </Link>
                  </Button>
                </>
              ) : (
                <Kosong
                  judul="Tidak ada jadwal aktif"
                  langkah="Aktifkan minimal satu jadwal agar perangkat menerima perintah pakan."
                  aksi={
                    <Button size="sm" asChild>
                      <Link to="/schedules">Atur jadwal</Link>
                    </Button>
                  }
                />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Aktivitas terakhir</CardTitle>
                <CardDescription className="mt-1">Enam transaksi terbaru.</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="px-0 pb-1">
              {!transaksi || transaksi.length === 0 ? (
                <div className="px-4 pb-3">
                  <Kosong
                    ikon={<TrendingDown className="size-5" />}
                    judul="Belum ada transaksi"
                    langkah="Transaksi tercatat otomatis setelah perangkat melaporkan pemberian selesai."
                  />
                </div>
              ) : (
                <ul className="divide-y divide-border">
                  {transaksi.map((t) => (
                    <li key={t.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-[12.5px] font-medium">{namaKolam(t.pond_id)}</p>
                        <p className="text-[11px] text-muted-foreground tabular-nums">
                          {formatWaktu(t.executed_at)}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-[12.5px] tabular-nums">{formatGram(t.measured_g)}</p>
                        <p
                          className={
                            t.error_pct > 3
                              ? 'text-[11px] text-[var(--warn)] tabular-nums'
                              : 'text-[11px] text-muted-foreground tabular-nums'
                          }
                        >
                          galat {t.error_pct}%
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
