import { useCallback, useEffect, useState } from 'react';
import { Building2, Fish, Layers, MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/lib/auth';
import { repo } from '@/lib/db';
import { useAsyncData } from '@/lib/useAsyncData';
import { formatAngka } from '@/lib/format';
import type { Area, Farm, Pond, Schedule } from '@/lib/types';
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { KepalaHalaman, Kosong } from '@/components/ui';

const TANPA_AREA = 'tanpa-area';

export function KolamPage() {
  const { sesi } = useAuth();
  const farmId = sesi?.farm_id ?? '';

  const { data: farms, muatUlang: muatFarm } = useAsyncData(() => repo.listFarms(), []);
  const { data: areas, muatUlang: muatArea } = useAsyncData(() => repo.listAreas(farmId), [farmId]);
  const { data: ponds, muatUlang: muatPond } = useAsyncData(() => repo.listPonds(farmId), [farmId]);
  const { data: feeders, muatUlang: muatFeeder } = useAsyncData(() => repo.listFeeders(farmId), [farmId]);
  const { data: jadwal } = useAsyncData(() => repo.listSchedules(farmId), [farmId]);

  const [sibuk, setSibuk] = useState(false);

  // Viewer hanya membaca; mengubah identitas peternakan khusus admin (sesuai policy RLS).
  const bisaTulis = sesi?.peran !== 'viewer';
  const bisaUbahFarm = sesi?.peran === 'admin';

  const [dialogFarm, setDialogFarm] = useState(false);
  const [formFarm, setFormFarm] = useState({ nama: '', lokasi: '' });

  const [dialogArea, setDialogArea] = useState(false);
  const [editArea, setEditArea] = useState<Area | null>(null);
  const [formArea, setFormArea] = useState({ nama: '', kode: '' });

  const [dialogKolam, setDialogKolam] = useState(false);
  const [editKolam, setEditKolam] = useState<Pond | null>(null);
  const [formKolam, setFormKolam] = useState({ nama: '', area_id: TANPA_AREA, jumlah_ikan: 2000 });

  const [hapusArea, setHapusArea] = useState<Area | null>(null);
  const [hapusKolam, setHapusKolam] = useState<Pond | null>(null);

  const farm: Farm | undefined = farms?.[0];

  const segarkan = useCallback(() => {
    muatFarm();
    muatArea();
    muatPond();
    muatFeeder();
  }, [muatFarm, muatArea, muatPond, muatFeeder]);

  useEffect(() => {
    if (farm) setFormFarm({ nama: farm.nama, lokasi: farm.lokasi });
  }, [farm]);

  const namaArea = (id: string | null) => areas?.find((a) => a.id === id)?.nama ?? 'Tanpa area';
  const feederDiKolam = (id: string) => (feeders ?? []).filter((f) => f.pond_id === id);
  const jadwalDiKolam = (id: string) => (jadwal ?? []).filter((s: Schedule) => s.pond_id === id);

  async function jalankan(aksi: () => Promise<unknown>, sukses: string) {
    setSibuk(true);
    try {
      await aksi();
      toast.success(sukses);
      segarkan();
      return true;
    } catch (e) {
      toast.error('Gagal menyimpan', {
        description: e instanceof Error ? e.message : 'Terjadi kesalahan.',
      });
      return false;
    } finally {
      setSibuk(false);
    }
  }

  // ------------------------------------------------------------------ peternakan
  async function simpanFarm(e: React.FormEvent) {
    e.preventDefault();
    if (!farm) return;
    if (!formFarm.nama.trim()) {
      toast.error('Nama peternakan tidak boleh kosong.');
      return;
    }
    const ok = await jalankan(
      () => repo.updateFarm(farm.id, { nama: formFarm.nama.trim(), lokasi: formFarm.lokasi.trim() }),
      'Identitas peternakan diperbarui.',
    );
    if (ok) setDialogFarm(false);
  }

  // ------------------------------------------------------------------------ area
  function bukaArea(a?: Area) {
    setEditArea(a ?? null);
    setFormArea({ nama: a?.nama ?? '', kode: a?.kode ?? '' });
    setDialogArea(true);
  }

  async function simpanArea(e: React.FormEvent) {
    e.preventDefault();
    if (!formArea.nama.trim() || !formArea.kode.trim()) {
      toast.error('Nama dan kode area wajib diisi.');
      return;
    }
    const ok = await jalankan(
      () =>
        editArea
          ? repo.updateArea(editArea.id, { nama: formArea.nama.trim(), kode: formArea.kode.trim() })
          : repo.createArea({ farm_id: farmId, nama: formArea.nama.trim(), kode: formArea.kode.trim() }),
      editArea ? 'Area diperbarui.' : 'Area ditambahkan.',
    );
    if (ok) setDialogArea(false);
  }

  async function konfirmasiHapusArea() {
    if (!hapusArea) return;
    const ok = await jalankan(() => repo.deleteArea(hapusArea.id), `Area ${hapusArea.nama} dihapus.`);
    if (ok) setHapusArea(null);
  }

  // ----------------------------------------------------------------------- kolam
  function bukaKolam(k?: Pond) {
    setEditKolam(k ?? null);
    setFormKolam({
      nama: k?.nama ?? '',
      area_id: k?.area_id ?? TANPA_AREA,
      jumlah_ikan: k?.jumlah_ikan ?? 2000,
    });
    setDialogKolam(true);
  }

  async function simpanKolam(e: React.FormEvent) {
    e.preventDefault();
    if (!formKolam.nama.trim()) {
      toast.error('Nama kolam wajib diisi.');
      return;
    }
    if (!Number.isFinite(formKolam.jumlah_ikan) || formKolam.jumlah_ikan < 0) {
      toast.error('Jumlah ikan tidak boleh negatif.');
      return;
    }
    const areaId = formKolam.area_id === TANPA_AREA ? null : formKolam.area_id;
    const ok = await jalankan(
      () =>
        editKolam
          ? repo.updatePond(editKolam.id, {
              nama: formKolam.nama.trim(),
              area_id: areaId,
              jumlah_ikan: formKolam.jumlah_ikan,
            })
          : repo.createPond({
              farm_id: farmId,
              area_id: areaId,
              nama: formKolam.nama.trim(),
              jumlah_ikan: formKolam.jumlah_ikan,
            }),
      editKolam ? 'Kolam diperbarui.' : 'Kolam ditambahkan. Langkah berikutnya: tambahkan feeder.',
    );
    if (ok) setDialogKolam(false);
  }

  async function konfirmasiHapusKolam() {
    if (!hapusKolam) return;
    const ok = await jalankan(
      () => repo.deletePond(hapusKolam.id),
      `Kolam ${hapusKolam.nama} beserta feeder dan jadwalnya dihapus.`,
    );
    if (ok) setHapusKolam(null);
  }

  return (
    <>
      <KepalaHalaman
        judul="Kolam & area"
        ringkas="Struktur peternakan: area, kolam, dan jumlah ikan. Feeder dikelola di halaman Perangkat."
        aksi={
          <Button onClick={() => bukaKolam()} disabled={!farm || !bisaTulis}>
            <Plus className="size-4" />
            Tambah kolam
          </Button>
        }
      />

      <div className="mb-4 grid items-start gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Peternakan</CardTitle>
              <CardDescription className="mt-1">Identitas yang tampil pada aplikasi.</CardDescription>
            </div>
            <CardAction>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDialogFarm(true)}
                disabled={!farm || !bisaUbahFarm}
                title={bisaUbahFarm ? undefined : 'Hanya admin yang dapat mengubah identitas peternakan'}
              >
                <Pencil className="size-3.5" />
                Ubah
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            {farm ? (
              <div className="flex items-start gap-3">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                  <Building2 className="size-4.5" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-medium">{farm.nama}</p>
                  <p className="text-[12.5px] text-muted-foreground">{farm.lokasi || 'Lokasi belum diisi'}</p>
                </div>
              </div>
            ) : (
              <Kosong judul="Belum ada peternakan" langkah="Jalankan schema.sql untuk membuat baris farms." />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Area</CardTitle>
              <CardDescription className="mt-1">Pengelompokan kolam, mis. Area Utara.</CardDescription>
            </div>
            <CardAction>
              <Button variant="outline" size="sm" onClick={() => bukaArea()} disabled={!farm || !bisaTulis}>
                <Plus className="size-3.5" />
                Tambah
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="px-0 pb-0">
            {!areas || areas.length === 0 ? (
              <div className="px-4 pb-4">
                <Kosong
                  ikon={<Layers className="size-5" />}
                  judul="Belum ada area"
                  langkah="Area bersifat opsional. Anda bisa langsung menambah kolam tanpa area."
                  aksi={
                    <Button size="sm" variant="outline" onClick={() => bukaArea()} disabled={!farm}>
                      Tambah area
                    </Button>
                  }
                />
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {areas.map((a) => {
                  const jumlah = (ponds ?? []).filter((p) => p.area_id === a.id).length;
                  return (
                    <li key={a.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium">
                          {a.nama} <span className="text-muted-foreground">({a.kode})</span>
                        </p>
                        <p className="text-[11.5px] text-muted-foreground">{jumlah} kolam</p>
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon-sm" aria-label={`Aksi area ${a.nama}`}>
                            <MoreHorizontal className="size-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onSelect={() => bukaArea(a)}>
                            <Pencil className="size-4" />
                            Ubah area
                          </DropdownMenuItem>
                          <DropdownMenuItem variant="destructive" onSelect={() => setHapusArea(a)}>
                            <Trash2 className="size-4" />
                            Hapus area
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Kolam</CardTitle>
            <CardDescription className="mt-1">
              {(ponds ?? []).length} kolam · {(feeders ?? []).length} feeder terpasang
            </CardDescription>
          </div>
          <CardAction>
            <Button variant="outline" size="sm" onClick={() => bukaKolam()} disabled={!farm || !bisaTulis}>
              <Plus className="size-3.5" />
              Tambah kolam
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent className="px-0 pb-0">
          {!ponds || ponds.length === 0 ? (
            <div className="px-4 pb-4">
              <Kosong
                ikon={<Fish className="size-5" />}
                judul="Belum ada kolam"
                langkah="Tambahkan kolam pertama. Setelah itu tambahkan feeder agar jadwal pakan dapat dibuat."
                aksi={
                  <Button size="sm" onClick={() => bukaKolam()} disabled={!farm || !bisaTulis}>
                    <Plus className="size-3.5" />
                    Tambah kolam
                  </Button>
                }
              />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Kolam</TableHead>
                  <TableHead>Area</TableHead>
                  <TableHead className="text-right">Jumlah ikan</TableHead>
                  <TableHead className="text-right">Feeder</TableHead>
                  <TableHead className="text-right">Jadwal</TableHead>
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {(ponds ?? []).map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">{p.nama}</TableCell>
                    <TableCell className="text-muted-foreground">{namaArea(p.area_id)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatAngka(p.jumlah_ikan)}</TableCell>
                    <TableCell className="text-right">
                      {feederDiKolam(p.id).length === 0 ? (
                        <Badge variant="warning">Belum ada</Badge>
                      ) : (
                        <span className="text-[12.5px] tabular-nums">{feederDiKolam(p.id).length}</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right text-[12.5px] tabular-nums">
                      {jadwalDiKolam(p.id).length}
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon-sm" aria-label={`Aksi kolam ${p.nama}`}>
                            <MoreHorizontal className="size-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onSelect={() => bukaKolam(p)}>
                            <Pencil className="size-4" />
                            Ubah kolam
                          </DropdownMenuItem>
                          <DropdownMenuItem variant="destructive" onSelect={() => setHapusKolam(p)}>
                            <Trash2 className="size-4" />
                            Hapus kolam
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* ---------------------------------------------------------- dialog farm */}
      <Dialog open={dialogFarm} onOpenChange={setDialogFarm}>
        <DialogContent>
          <form onSubmit={simpanFarm} className="grid gap-4">
            <DialogHeader>
              <DialogTitle>Ubah identitas peternakan</DialogTitle>
              <DialogDescription>Nama ini tampil pada sidebar dan halaman masuk.</DialogDescription>
            </DialogHeader>
            <div className="grid gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="farm-nama">Nama peternakan</Label>
                <Input
                  id="farm-nama"
                  value={formFarm.nama}
                  onChange={(e) => setFormFarm((f) => ({ ...f, nama: e.target.value }))}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="farm-lokasi">Lokasi</Label>
                <Input
                  id="farm-lokasi"
                  value={formFarm.lokasi}
                  onChange={(e) => setFormFarm((f) => ({ ...f, lokasi: e.target.value }))}
                  placeholder="mis. Sleman, DI Yogyakarta"
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogFarm(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={sibuk}>
                {sibuk ? 'Menyimpan…' : 'Simpan'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ---------------------------------------------------------- dialog area */}
      <Dialog open={dialogArea} onOpenChange={setDialogArea}>
        <DialogContent>
          <form onSubmit={simpanArea} className="grid gap-4">
            <DialogHeader>
              <DialogTitle>{editArea ? 'Ubah area' : 'Tambah area'}</DialogTitle>
              <DialogDescription>
                Kode area dipakai sebagai penanda singkat, mis. U untuk Area Utara.
              </DialogDescription>
            </DialogHeader>
            <div className="grid grid-cols-[1fr_100px] gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="area-nama">Nama area</Label>
                <Input
                  id="area-nama"
                  value={formArea.nama}
                  onChange={(e) => setFormArea((f) => ({ ...f, nama: e.target.value }))}
                  placeholder="Area Utara"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="area-kode">Kode</Label>
                <Input
                  id="area-kode"
                  value={formArea.kode}
                  onChange={(e) => setFormArea((f) => ({ ...f, kode: e.target.value.toUpperCase() }))}
                  placeholder="U"
                  maxLength={6}
                  required
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogArea(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={sibuk}>
                {sibuk ? 'Menyimpan…' : editArea ? 'Simpan perubahan' : 'Tambah area'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* --------------------------------------------------------- dialog kolam */}
      <Dialog open={dialogKolam} onOpenChange={setDialogKolam}>
        <DialogContent>
          <form onSubmit={simpanKolam} className="grid gap-4">
            <DialogHeader>
              <DialogTitle>{editKolam ? 'Ubah kolam' : 'Tambah kolam'}</DialogTitle>
              <DialogDescription>
                {editKolam
                  ? 'Perubahan berlaku langsung pada data operasional.'
                  : 'Setelah kolam dibuat, tambahkan feeder di halaman Perangkat agar bisa dijadwalkan.'}
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="kolam-nama">Nama kolam</Label>
                <Input
                  id="kolam-nama"
                  value={formKolam.nama}
                  onChange={(e) => setFormKolam((f) => ({ ...f, nama: e.target.value }))}
                  placeholder="Kolam A1"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="kolam-area">Area</Label>
                  <Select
                    value={formKolam.area_id}
                    onValueChange={(v) => setFormKolam((f) => ({ ...f, area_id: v }))}
                  >
                    <SelectTrigger id="kolam-area">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={TANPA_AREA}>Tanpa area</SelectItem>
                      {(areas ?? []).map((a) => (
                        <SelectItem key={a.id} value={a.id}>
                          {a.nama}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="kolam-ikan">Jumlah ikan</Label>
                  <Input
                    id="kolam-ikan"
                    type="number"
                    min={0}
                    step={100}
                    value={formKolam.jumlah_ikan}
                    onChange={(e) => setFormKolam((f) => ({ ...f, jumlah_ikan: Number(e.target.value) }))}
                  />
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogKolam(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={sibuk}>
                {sibuk ? 'Menyimpan…' : editKolam ? 'Simpan perubahan' : 'Tambah kolam'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ------------------------------------------------------- hapus area */}
      <AlertDialog open={Boolean(hapusArea)} onOpenChange={(b) => !b && setHapusArea(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus area {hapusArea?.nama}?</AlertDialogTitle>
            <AlertDialogDescription>
              Kolam pada area ini <strong>tidak ikut terhapus</strong>; kolamnya menjadi tanpa area.
              Data jadwal, feeder, dan riwayat tetap utuh.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={sibuk}>Batal</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-[#951d13]"
              disabled={sibuk}
              onClick={(e) => {
                e.preventDefault();
                void konfirmasiHapusArea();
              }}
            >
              {sibuk ? 'Menghapus…' : 'Ya, hapus area'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ------------------------------------------------------- hapus kolam */}
      <AlertDialog open={Boolean(hapusKolam)} onOpenChange={(b) => !b && setHapusKolam(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus kolam {hapusKolam?.nama}?</AlertDialogTitle>
            <AlertDialogDescription>
              Tindakan ini juga menghapus{' '}
              <strong>{hapusKolam ? feederDiKolam(hapusKolam.id).length : 0} feeder</strong>,{' '}
              <strong>{hapusKolam ? jadwalDiKolam(hapusKolam.id).length : 0} jadwal</strong>, catatan
              persediaan, serta seluruh riwayat transaksi dan perintah kolam ini. Tidak dapat
              dibatalkan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={sibuk}>Batal</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-[#951d13]"
              disabled={sibuk}
              onClick={(e) => {
                e.preventDefault();
                void konfirmasiHapusKolam();
              }}
            >
              {sibuk ? 'Menghapus…' : 'Ya, hapus kolam'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
