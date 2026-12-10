import { useCallback, useEffect, useMemo, useState } from 'react';
import { Gauge, Package, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/lib/auth';
import { repo } from '@/lib/db';
import { persediaanAman, stockPercent } from '@/lib/formulas';
import { formatPersen, formatWaktu } from '@/lib/format';
import type { FeedStock, Feeder, Pond } from '@/lib/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { KepalaHalaman, Kosong, Meter, Nilai } from '@/components/ui';

const AMBANG = 20;

export function FeedStockPage() {
  const { sesi } = useAuth();
  const farmId = sesi?.farm_id ?? 'FARM-1';

  const [stok, setStok] = useState<FeedStock[]>([]);
  const [feeder, setFeeder] = useState<Feeder[]>([]);
  const [kolam, setKolam] = useState<Pond[]>([]);
  const [memuat, setMemuat] = useState(true);
  const [sibuk, setSibuk] = useState(false);
  const bisaTulis = sesi?.peran !== 'viewer';

  const [target, setTarget] = useState<FeedStock | null>(null);
  const [jarak, setJarak] = useState(0);
  const [galat, setGalat] = useState<string | null>(null);

  const [dialogTambah, setDialogTambah] = useState(false);
  const [formTambah, setFormTambah] = useState({ feeder_id: '', tinggi_wadah_cm: 60, jarak_cm: 0 });
  const [hapusTarget, setHapusTarget] = useState<FeedStock | null>(null);

  const muat = useCallback(async () => {
    setMemuat(true);
    try {
      const [s, f, k] = await Promise.all([
        repo.listFeedStock(farmId),
        repo.listFeeders(farmId),
        repo.listPonds(farmId),
      ]);
      setStok(s);
      setFeeder(f);
      setKolam(k);
    } catch (e) {
      toast.error('Gagal memuat persediaan', { description: e instanceof Error ? e.message : undefined });
    } finally {
      setMemuat(false);
    }
  }, [farmId]);

  useEffect(() => {
    void muat();
  }, [muat]);

  const namaFeeder = (id: string) => feeder.find((f) => f.id === id)?.nama ?? id;
  const kolamDariFeeder = (id: string) => {
    const f = feeder.find((x) => x.id === id);
    return f ? (kolam.find((k) => k.id === f.pond_id)?.nama ?? f.pond_id) : '-';
  };

  /** Feeder yang belum punya catatan persediaan. */
  const tanpaStok = useMemo(
    () => feeder.filter((f) => !stok.some((s) => s.feeder_id === f.id)),
    [feeder, stok],
  );

  /** Semua feeder dapat dipilih; yang sudah punya catatan akan diperbarui. */
  const opsiFeeder = useMemo(
    () =>
      feeder.map((f) => ({
        feeder: f,
        persen: stok.find((s) => s.feeder_id === f.id)?.persen ?? null,
      })),
    [feeder, stok],
  );

  const sudahAdaCatatan = (feederId: string) => stok.some((s) => s.feeder_id === feederId);

  const ringkasan = useMemo(() => {
    const menipis = stok.filter((s) => s.persen < AMBANG).length;
    const rata = stok.length === 0 ? 0 : stok.reduce((n, s) => n + s.persen, 0) / stok.length;
    return { menipis, rata: Math.round(rata * 10) / 10 };
  }, [stok]);

  function buka(targetBaru: FeedStock) {
    setTarget(targetBaru);
    setJarak(targetBaru.jarak_cm);
    setGalat(null);
  }

  function bukaTambah() {
    // Utamakan feeder yang belum punya catatan, tetapi semua feeder tetap bisa dipilih.
    const awal = tanpaStok[0] ?? feeder[0];
    const stokAwal = stok.find((s) => s.feeder_id === awal?.id);
    setFormTambah({
      feeder_id: awal?.id ?? '',
      tinggi_wadah_cm: stokAwal?.tinggi_wadah_cm ?? 60,
      jarak_cm: stokAwal?.jarak_cm ?? 0,
    });
    setDialogTambah(true);
  }

  async function simpanBaru(e: React.FormEvent) {
    e.preventDefault();
    if (!formTambah.feeder_id) {
      toast.error('Pilih feeder terlebih dahulu.');
      return;
    }
    if (formTambah.tinggi_wadah_cm <= 0 || formTambah.jarak_cm < 0) {
      toast.error('Tinggi wadah harus lebih dari 0 dan jarak tidak boleh negatif.');
      return;
    }
    const sudah = sudahAdaCatatan(formTambah.feeder_id);
    setSibuk(true);
    try {
      if (sudah) {
        await repo.updateFeedStock(formTambah.feeder_id, formTambah.jarak_cm);
        toast.success('Catatan persediaan diperbarui', {
          description: `${namaFeeder(formTambah.feeder_id)} · ${formatPersen(stockPercent(formTambah.tinggi_wadah_cm, formTambah.jarak_cm))}`,
        });
      } else {
        await repo.createFeedStock({
          feeder_id: formTambah.feeder_id,
          tinggi_wadah_cm: formTambah.tinggi_wadah_cm,
          jarak_cm: formTambah.jarak_cm,
        });
        toast.success('Catatan persediaan ditambahkan', {
          description: namaFeeder(formTambah.feeder_id),
        });
      }
      setDialogTambah(false);
      await muat();
    } catch (err) {
      toast.error('Gagal menambah persediaan', {
        description: err instanceof Error ? err.message : 'Terjadi kesalahan.',
      });
    } finally {
      setSibuk(false);
    }
  }

  async function konfirmasiHapus() {
    if (!hapusTarget) return;
    setSibuk(true);
    try {
      await repo.deleteFeedStock(hapusTarget.feeder_id);
      toast.success('Catatan persediaan dihapus', { description: namaFeeder(hapusTarget.feeder_id) });
      setHapusTarget(null);
      await muat();
    } catch (err) {
      toast.error('Gagal menghapus', {
        description: err instanceof Error ? err.message : 'Terjadi kesalahan.',
      });
    } finally {
      setSibuk(false);
    }
  }

  async function simpan(e: React.FormEvent) {
    e.preventDefault();
    if (!target) return;
    if (!Number.isFinite(jarak) || jarak < 0 || jarak > target.tinggi_wadah_cm) {
      setGalat(`Jarak harus antara 0 dan ${target.tinggi_wadah_cm} cm.`);
      return;
    }
    setSibuk(true);
    try {
      await repo.updateFeedStock(target.feeder_id, jarak);
      toast.success('Pembacaan diperbarui', {
        description: `${namaFeeder(target.feeder_id)} · ${formatPersen(stockPercent(target.tinggi_wadah_cm, jarak))}`,
      });
      setTarget(null);
      await muat();
    } catch (err) {
      toast.error('Pembaruan ditolak', {
        description: err instanceof Error ? err.message : 'Terjadi kesalahan.',
      });
    } finally {
      setSibuk(false);
    }
  }

  const pratinjau = target ? persediaanAman(target.tinggi_wadah_cm, jarak) : null;

  return (
    <>
      <KepalaHalaman
        judul="Persediaan pakan"
        ringkas="Perkiraan persediaan tiap feeder dari jarak permukaan pakan yang dibaca sensor ultrasonik."
        aksi={
          <>
            <Button variant="outline" onClick={() => void muat()} disabled={memuat}>
              <RefreshCw className={memuat ? 'size-4 animate-spin' : 'size-4'} />
              Muat ulang
            </Button>
            <Button
              onClick={bukaTambah}
              disabled={feeder.length === 0 || !bisaTulis}
              title={
                feeder.length === 0
                  ? 'Belum ada feeder. Tambahkan feeder terlebih dahulu di halaman Perangkat.'
                  : undefined
              }
            >
              <Plus className="size-4" />
              Tambah persediaan
            </Button>
          </>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="pt-4">
            <Nilai label="Feeder terpantau" nilai={stok.length} satuan="unit" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <Nilai
              label="Perlu diisi ulang"
              nilai={ringkasan.menipis}
              satuan="unit"
              peringatan={ringkasan.menipis > 0}
              catatan={`Ambang ${AMBANG}%`}
            />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <Nilai label="Rata-rata persediaan" nilai={ringkasan.rata} satuan="%" />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Catatan per feeder</CardTitle>
            <CardDescription className="mt-1">
              H = jarak sensor ke dasar wadah saat kosong; d = jarak yang terbaca sekarang.
            </CardDescription>
          </div>
          <CardAction>
            <Badge variant="outline">{stok.length} feeder</Badge>
          </CardAction>
        </CardHeader>
        <CardContent className="px-0 pb-0">
          {stok.length === 0 ? (
            <div className="px-4 pb-4">
              <Kosong
                ikon={<Package className="size-5" />}
                judul="Belum ada catatan persediaan"
                langkah="Jalankan seed pada supabase/schema.sql atau tambahkan baris feed_stock untuk setiap feeder."
              />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Feeder</TableHead>
                  <TableHead>Kolam</TableHead>
                  <TableHead className="text-right">H (cm)</TableHead>
                  <TableHead className="text-right">d (cm)</TableHead>
                  <TableHead className="w-44">Persediaan</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Terakhir dibaca</TableHead>
                  <TableHead className="w-24" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {stok.map((s) => {
                  const rendah = s.persen < AMBANG;
                  return (
                    <TableRow key={s.id}>
                      <TableCell className="font-medium">{namaFeeder(s.feeder_id)}</TableCell>
                      <TableCell className="text-muted-foreground">{kolamDariFeeder(s.feeder_id)}</TableCell>
                      <TableCell className="text-right text-muted-foreground tabular-nums">
                        {s.tinggi_wadah_cm}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{s.jarak_cm}</TableCell>
                      <TableCell>
                        <Meter persen={s.persen} ambang={AMBANG} />
                      </TableCell>
                      <TableCell>
                        {rendah ? <Badge variant="warning">Isi ulang</Badge> : <Badge variant="success">Cukup</Badge>}
                      </TableCell>
                      <TableCell className="text-right text-[12px] text-muted-foreground">
                        {formatWaktu(s.updated_at)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="ghost" size="xs" onClick={() => buka(s)}>
                            <Gauge className="size-3.5" />
                            Perbarui
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Hapus catatan ${namaFeeder(s.feeder_id)}`}
                            className="text-muted-foreground hover:text-destructive"
                            onClick={() => setHapusTarget(s)}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogTambah} onOpenChange={setDialogTambah}>
        <DialogContent>
          <form onSubmit={simpanBaru} className="grid gap-4">
            <DialogHeader>
              <DialogTitle>
                {sudahAdaCatatan(formTambah.feeder_id) ? 'Perbarui catatan persediaan' : 'Tambah catatan persediaan'}
              </DialogTitle>
              <DialogDescription>
                {sudahAdaCatatan(formTambah.feeder_id)
                  ? 'Feeder ini sudah punya catatan. Menyimpan akan memperbarui jarak terbaca pada catatan tersebut.'
                  : 'Feeder ini belum punya catatan persediaan. Catatan baru akan dibuat dengan nilai di bawah.'}
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="stok-feeder">Feeder</Label>
                <Select
                  value={formTambah.feeder_id}
                  onValueChange={(v) => setFormTambah((f) => ({ ...f, feeder_id: v }))}
                >
                  <SelectTrigger id="stok-feeder">
                    <SelectValue placeholder="Pilih feeder" />
                  </SelectTrigger>
                  <SelectContent>
                    {opsiFeeder.map(({ feeder: f, persen }) => (
                      <SelectItem key={f.id} value={f.id}>
                        {f.nama} · {kolamDariFeeder(f.id)}
                        {persen === null ? ' · belum ada catatan' : ` · ${persen.toFixed(1)}%`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="stok-h">Tinggi wadah H (cm)</Label>
                  <Input
                    id="stok-h"
                    type="number"
                    min={1}
                    step={1}
                    value={formTambah.tinggi_wadah_cm}
                    onChange={(e) =>
                      setFormTambah((f) => ({ ...f, tinggi_wadah_cm: Number(e.target.value) }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="stok-d">Jarak terbaca d (cm)</Label>
                  <Input
                    id="stok-d"
                    type="number"
                    min={0}
                    step={0.1}
                    value={formTambah.jarak_cm}
                    onChange={(e) => setFormTambah((f) => ({ ...f, jarak_cm: Number(e.target.value) }))}
                  />
                </div>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Hasil:{' '}
                {(() => {
                  const pratinjau = persediaanAman(
                    formTambah.tinggi_wadah_cm,
                    formTambah.jarak_cm,
                  );
                  return pratinjau === null ? 'isi tinggi wadah lebih dari 0 cm' : formatPersen(pratinjau);
                })()}{' '}
                · d = 0 berarti wadah penuh.
              </p>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogTambah(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={sibuk}>
                {sibuk ? 'Menyimpan…' : sudahAdaCatatan(formTambah.feeder_id) ? 'Simpan perubahan' : 'Tambah catatan'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={Boolean(hapusTarget)} onOpenChange={(b) => !b && setHapusTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus catatan persediaan?</AlertDialogTitle>
            <AlertDialogDescription>
              Catatan persediaan {hapusTarget ? namaFeeder(hapusTarget.feeder_id) : ''} akan dihapus.
              Feeder, jadwal, dan riwayat transaksi tidak terpengaruh. Persediaan dapat ditambahkan
              lagi kapan saja.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={sibuk}>Batal</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-[#951d13]"
              disabled={sibuk}
              onClick={(e) => {
                e.preventDefault();
                void konfirmasiHapus();
              }}
            >
              {sibuk ? 'Menghapus…' : 'Ya, hapus'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={Boolean(target)} onOpenChange={(b) => !b && setTarget(null)}>
        <DialogContent>
          <form onSubmit={simpan} className="grid gap-4">
            <DialogHeader>
              <DialogTitle>Perbarui pembacaan sensor</DialogTitle>
              <DialogDescription>
                Masukkan jarak yang terbaca sensor untuk {target ? namaFeeder(target.feeder_id) : ''}.
                Persentase dihitung otomatis dengan rumus S = ((H − d) / H) × 100%.
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="jarak">Jarak terbaca d (cm)</Label>
                <Input
                  id="jarak"
                  type="number"
                  min={0}
                  max={target?.tinggi_wadah_cm ?? 60}
                  step={0.1}
                  value={jarak}
                  onChange={(e) => setJarak(Number(e.target.value))}
                  autoFocus
                />
                <p className="text-[11px] text-muted-foreground">
                  Tinggi wadah H = {target?.tinggi_wadah_cm ?? 60} cm. Nilai 0 berarti penuh.
                </p>
              </div>

              <div className="rounded-md border border-border bg-[#fafcfe] px-3 py-2.5">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Persediaan</p>
                <p className="mt-0.5 text-[20px] font-semibold tabular-nums">
                  {pratinjau === null ? '—' : formatPersen(pratinjau)}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {pratinjau === null
                    ? 'Masukkan jarak yang valid.'
                    : pratinjau < AMBANG
                      ? 'Di bawah ambang — perlu diisi ulang.'
                      : 'Di atas ambang aman.'}
                </p>
              </div>

              {galat && (
                <p role="alert" className="text-[12px] text-destructive">
                  {galat}
                </p>
              )}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setTarget(null)}>
                Batal
              </Button>
              <Button type="submit" disabled={sibuk}>
                {sibuk ? 'Menyimpan…' : 'Simpan pembacaan'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
