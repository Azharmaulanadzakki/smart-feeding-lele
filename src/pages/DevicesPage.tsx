import { useCallback, useEffect, useState } from 'react';
import { Cpu, Loader2, MoreHorizontal, Pencil, Plus, RefreshCw, Send, Trash2, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/lib/auth';
import { repo } from '@/lib/db';
import { formatGram, formatWaktu } from '@/lib/format';
import type { DeviceCommand, Feeder, Pond } from '@/lib/types';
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
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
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
import { KepalaHalaman, Kosong, Nilai, StatusChip } from '@/components/ui';
import {
  JEDA_POLL_MS,
  setSimulatorAktif,
  useHasilSimulator,
  useSimulatorAktif,
} from '@/lib/perangkatVirtual';
import { formatJam } from '@/lib/format';

export function DevicesPage() {
  const { sesi } = useAuth();
  const farmId = sesi?.farm_id ?? 'FARM-1';

  const [feeder, setFeeder] = useState<Feeder[]>([]);
  const [kolam, setKolam] = useState<Pond[]>([]);
  const [perintah, setPerintah] = useState<DeviceCommand[]>([]);
  const [memuat, setMemuat] = useState(true);

  const [dialogBuka, setDialogBuka] = useState(false);
  const [batalTarget, setBatalTarget] = useState<DeviceCommand | null>(null);

  const [dialogFeeder, setDialogFeeder] = useState(false);
  const [editFeeder, setEditFeeder] = useState<Feeder | null>(null);
  const [formFeeder, setFormFeeder] = useState({ nama: '', pond_id: '', device_key: '' });
  const [hapusFeeder, setHapusFeeder] = useState<Feeder | null>(null);
  const bisaTulis = sesi?.peran !== 'viewer';
  const simulatorAktif = useSimulatorAktif();
  const hasilSimulator = useHasilSimulator();
  const [feederId, setFeederId] = useState('');
  const [gram, setGram] = useState(250);
  const [sibuk, setSibuk] = useState(false);

  const muat = useCallback(async () => {
    setMemuat(true);
    try {
      const [f, k, c] = await Promise.all([
        repo.listFeeders(farmId),
        repo.listPonds(farmId),
        repo.listCommands(farmId, 20),
      ]);
      setFeeder(f);
      setKolam(k);
      setPerintah(c);
      setFeederId((lama) => lama || f[0]?.id || '');
    } catch (e) {
      toast.error('Gagal memuat perangkat', { description: e instanceof Error ? e.message : undefined });
    } finally {
      setMemuat(false);
    }
  }, [farmId]);

  useEffect(() => {
    void muat();
  }, [muat]);

  // Segarkan daftar ketika perangkat virtual menyelesaikan satu perintah.
  useEffect(() => {
    if (hasilSimulator) void muat();
  }, [hasilSimulator, muat]);

  const namaKolam = (id: string) => kolam.find((k) => k.id === id)?.nama ?? id;
  const namaFeeder = (id: string) => feeder.find((f) => f.id === id)?.nama ?? id;

  const menunggu = perintah.filter((c) => c.status === 'queued' || c.status === 'sent').length;
  const gagal = perintah.filter((c) => c.status === 'failed').length;

  async function batalkan() {
    if (!batalTarget) return;
    setSibuk(true);
    try {
      await repo.setCommandStatus(batalTarget.id, 'cancelled', { pesan: 'Dibatalkan operator' });
      toast.success('Perintah dibatalkan', {
        description: `${namaFeeder(batalTarget.feeder_id)} · ${formatGram(batalTarget.portion_g)} tidak akan dijalankan.`,
      });
      setBatalTarget(null);
      await muat();
    } catch (err) {
      toast.error('Gagal membatalkan', {
        description: err instanceof Error ? err.message : 'Terjadi kesalahan.',
      });
    } finally {
      setSibuk(false);
    }
  }

  function bukaFeeder(f?: Feeder) {
    setEditFeeder(f ?? null);
    setFormFeeder({
      nama: f?.nama ?? '',
      pond_id: f?.pond_id ?? kolam[0]?.id ?? '',
      device_key: f?.device_key ?? '',
    });
    setDialogFeeder(true);
  }

  async function simpanFeeder(e: React.FormEvent) {
    e.preventDefault();
    if (!formFeeder.nama.trim() || !formFeeder.pond_id || !formFeeder.device_key.trim()) {
      toast.error('Nama, kolam, dan kunci perangkat wajib diisi.');
      return;
    }
    setSibuk(true);
    try {
      if (editFeeder) {
        await repo.updateFeeder(editFeeder.id, {
          nama: formFeeder.nama.trim(),
          pond_id: formFeeder.pond_id,
          device_key: formFeeder.device_key.trim(),
        });
        toast.success('Feeder diperbarui', { description: formFeeder.nama.trim() });
      } else {
        const baru = await repo.createFeeder({
          farm_id: farmId,
          pond_id: formFeeder.pond_id,
          nama: formFeeder.nama.trim(),
          device_key: formFeeder.device_key.trim(),
        });
        // Catatan persediaan dibuat otomatis agar feeder langsung terpantau.
        let stokDibuat = false;
        try {
          await repo.createFeedStock({ feeder_id: baru.id, tinggi_wadah_cm: 60, jarak_cm: 0 });
          stokDibuat = true;
        } catch {
          // Bila gagal, persediaan dapat ditambahkan manual di halaman Persediaan.
        }
        toast.success('Feeder ditambahkan', {
          description: stokDibuat
            ? `${baru.nama} · catatan persediaan dibuat (wadah penuh).`
            : `${baru.nama}. Catatan persediaan belum dibuat — tambahkan di halaman Persediaan.`,
        });
      }
      setDialogFeeder(false);
      await muat();
    } catch (err) {
      toast.error('Gagal menyimpan feeder', {
        description: err instanceof Error ? err.message : 'Terjadi kesalahan.',
      });
    } finally {
      setSibuk(false);
    }
  }

  async function konfirmasiHapusFeeder() {
    if (!hapusFeeder) return;
    setSibuk(true);
    try {
      await repo.deleteFeeder(hapusFeeder.id);
      toast.success('Feeder dihapus', { description: hapusFeeder.nama });
      setHapusFeeder(null);
      await muat();
    } catch (err) {
      toast.error('Gagal menghapus feeder', {
        description: err instanceof Error ? err.message : 'Terjadi kesalahan.',
      });
    } finally {
      setSibuk(false);
    }
  }

  async function kirimPerintah(e: React.FormEvent) {
    e.preventDefault();
    const f = feeder.find((x) => x.id === feederId);
    if (!f) {
      toast.error('Pilih feeder terlebih dahulu.');
      return;
    }
    if (!Number.isFinite(gram) || gram <= 0) {
      toast.error('Takaran harus lebih dari 0 gram.');
      return;
    }
    setSibuk(true);
    try {
      const baru = await repo.enqueueCommand({
        farm_id: farmId,
        feeder_id: f.id,
        pond_id: f.pond_id,
        portion_g: gram,
        sumber: 'manual',
      });
      toast.success('Perintah masuk antrean', {
        description: `${f.nama} · ${formatGram(gram)} · ${baru.id}`,
      });
      setDialogBuka(false);
      await muat();
    } catch (err) {
      toast.error('Perintah ditolak', {
        description: err instanceof Error ? err.message : 'Terjadi kesalahan.',
      });
    } finally {
      setSibuk(false);
    }
  }

  return (
    <>
      <KepalaHalaman
        judul="Perangkat"
        ringkas="Feeder terpasang, status perintah terakhir, dan pengiriman pakan manual."
        aksi={
          <>
            <Button variant="outline" onClick={() => void muat()} disabled={memuat}>
              <RefreshCw className={memuat ? 'size-4 animate-spin' : 'size-4'} />
              Muat ulang
            </Button>
            <Button variant="outline" onClick={() => bukaFeeder()} disabled={kolam.length === 0 || !bisaTulis}>
              <Plus className="size-4" />
              Tambah feeder
            </Button>
            <Button onClick={() => setDialogBuka(true)} disabled={feeder.length === 0 || !bisaTulis}>
              <Plus className="size-4" />
              Beri pakan manual
            </Button>
          </>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="pt-4">
            <Nilai label="Feeder terpasang" nilai={feeder.length} satuan="unit" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <Nilai
              label="Menunggu diproses"
              nilai={menunggu}
              satuan="perintah"
              catatan={simulatorAktif ? 'Diproses otomatis tiap 4 detik' : 'Simulator sedang dijeda'}
            />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <Nilai
              label="Perintah gagal"
              nilai={gagal}
              satuan="perintah"
              peringatan={gagal > 0}
              catatan="Tidak termasuk yang dibatalkan"
            />
          </CardContent>
        </Card>
      </div>

      <Card className="mb-4">
        <CardHeader>
          <div>
            <CardTitle>Simulator perangkat</CardTitle>
            <CardDescription className="mt-1">
              Aplikasi ini berjalan penuh sebagai simulasi. Setiap perintah yang masuk antrean
              dijalankan otomatis: servo disimulasikan, takaran ditimbang, lalu transaksi dan
              persediaan diperbarui. Tidak perlu perangkat fisik.
            </CardDescription>
          </div>
          <CardAction>
            <label className="flex cursor-pointer items-center gap-2 text-[12.5px]">
              <input
                type="checkbox"
                className="size-4 accent-[var(--primary)]"
                checked={simulatorAktif}
                onChange={(e) => setSimulatorAktif(e.target.checked)}
              />
              {simulatorAktif ? 'Aktif' : 'Dijeda'}
            </label>
          </CardAction>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[12.5px]">
            <span className="flex items-center gap-1.5">
              <span
                className={
                  simulatorAktif
                    ? 'size-2 rounded-full bg-[var(--ok)]'
                    : 'size-2 rounded-full bg-muted-foreground'
                }
              />
              {simulatorAktif ? `Berjalan, memeriksa antrean tiap ${JEDA_POLL_MS / 1000} detik` : 'Dijeda'}
            </span>
            {hasilSimulator ? (
              <span className="text-muted-foreground">
                Terakhir {formatJam(hasilSimulator.waktu)} · {namaFeeder(hasilSimulator.perintah.feeder_id)} ·{' '}
                {formatGram(hasilSimulator.hasil.measured_g)} · galat {hasilSimulator.hasil.error_pct}%
              </span>
            ) : (
              <span className="text-muted-foreground">Belum ada perintah yang diproses.</span>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,420px)]">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Daftar feeder</CardTitle>
              <CardDescription className="mt-1">
                Setiap feeder melayani satu kolam dan punya kunci perangkat sendiri.
              </CardDescription>
            </div>
            <CardAction>
              <Badge variant="outline">{feeder.length} unit</Badge>
            </CardAction>
          </CardHeader>
          <CardContent className="px-0 pb-0">
            {feeder.length === 0 ? (
              <div className="px-4 pb-4">
                <Kosong
                  ikon={<Cpu className="size-5" />}
                  judul="Belum ada feeder terdaftar"
                  langkah="Tambahkan feeder pada tabel feeders, lalu hubungkan ke kolam."
                />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Feeder</TableHead>
                    <TableHead>Kolam</TableHead>
                    <TableHead>Kunci perangkat</TableHead>
                    <TableHead className="text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {feeder.map((f) => {
                    const terakhir = perintah.find((c) => c.feeder_id === f.id);
                    return (
                      <TableRow key={f.id}>
                        <TableCell className="font-medium">
                          {f.nama}
                          {terakhir && (
                            <span className="mt-1 block">
                              <StatusChip status={terakhir.status} />
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-muted-foreground">{namaKolam(f.pond_id)}</TableCell>
                        <TableCell className="text-[12px] text-muted-foreground">{f.device_key}</TableCell>
                        <TableCell className="text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon-sm" aria-label={`Aksi feeder ${f.nama}`}>
                                <MoreHorizontal className="size-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem
                                onSelect={() => {
                                  setFeederId(f.id);
                                  setDialogBuka(true);
                                }}
                              >
                                <Send className="size-4" />
                                Beri pakan
                              </DropdownMenuItem>
                              <DropdownMenuItem onSelect={() => bukaFeeder(f)}>
                                <Pencil className="size-4" />
                                Ubah feeder
                              </DropdownMenuItem>
                              <DropdownMenuItem variant="destructive" onSelect={() => setHapusFeeder(f)}>
                                <Trash2 className="size-4" />
                                Hapus feeder
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Perintah terakhir</CardTitle>
              <CardDescription className="mt-1">
                Dua puluh baris terbaru. Perintah menunggu diproses otomatis oleh simulator;
                batalkan bila tidak diperlukan.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="px-0 pb-0">
            {perintah.length === 0 ? (
              <div className="px-4 pb-4">
                <Kosong
                  judul="Belum ada perintah"
                  langkah="Kirim pakan manual atau tunggu jadwal aktif dijalankan."
                />
              </div>
            ) : (
              <ul className="max-h-[420px] divide-y divide-border overflow-y-auto">
                {perintah.map((c) => (
                  <li key={c.id} className="flex items-start justify-between gap-3 px-4 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-[12.5px] font-medium">
                        {namaFeeder(c.feeder_id)} · {formatGram(c.portion_g)}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {c.id} · {c.sumber} · {formatWaktu(c.created_at)}
                      </p>
                      {c.pesan && <p className="truncate text-[11px] text-[var(--warn)]">{c.pesan}</p>}
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <StatusChip status={c.status} />
                      {c.status === 'queued' && (
                        <Button
                          variant="ghost"
                          size="xs"
                          className="text-destructive hover:bg-[#fdf3f2]"
                          onClick={() => setBatalTarget(c)}
                        >
                          <XCircle className="size-3.5" />
                          Batalkan
                        </Button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <AlertDialog open={Boolean(batalTarget)} onOpenChange={(b) => !b && setBatalTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Batalkan perintah ini?</AlertDialogTitle>
            <AlertDialogDescription>
              Perintah {batalTarget ? formatGram(batalTarget.portion_g) : ''} untuk{' '}
              <strong>{batalTarget ? namaFeeder(batalTarget.feeder_id) : ''}</strong> akan dibatalkan
              dan tidak dijalankan perangkat. Riwayatnya tetap tersimpan sebagai perintah dibatalkan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={sibuk}>Tidak jadi</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-[#951d13]"
              disabled={sibuk}
              onClick={(e) => {
                e.preventDefault();
                void batalkan();
              }}
            >
              {sibuk ? 'Membatalkan…' : 'Ya, batalkan'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={dialogFeeder} onOpenChange={setDialogFeeder}>
        <DialogContent>
          <form onSubmit={simpanFeeder} className="grid gap-4">
            <DialogHeader>
              <DialogTitle>{editFeeder ? 'Ubah feeder' : 'Tambah feeder'}</DialogTitle>
              <DialogDescription>
                {editFeeder
                  ? 'Perubahan berlaku langsung pada data operasional.'
                  : 'Feeder baru otomatis mendapat catatan persediaan (wadah dianggap penuh) dan dapat langsung diberi pakan.'}
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="feeder-nama">Nama feeder</Label>
                <Input
                  id="feeder-nama"
                  value={formFeeder.nama}
                  onChange={(e) => setFormFeeder((f) => ({ ...f, nama: e.target.value }))}
                  placeholder="Feeder A1"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="feeder-kolam">Kolam</Label>
                <Select
                  value={formFeeder.pond_id}
                  onValueChange={(v) => setFormFeeder((f) => ({ ...f, pond_id: v }))}
                >
                  <SelectTrigger id="feeder-kolam">
                    <SelectValue placeholder="Pilih kolam" />
                  </SelectTrigger>
                  <SelectContent>
                    {kolam.map((k) => (
                      <SelectItem key={k.id} value={k.id}>
                        {k.nama}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="feeder-key">Kunci perangkat</Label>
                <Input
                  id="feeder-key"
                  value={formFeeder.device_key}
                  onChange={(e) => setFormFeeder((f) => ({ ...f, device_key: e.target.value }))}
                  placeholder="esp32-01"
                  required
                />
                <p className="text-[11px] text-muted-foreground">
                  Harus unik. Dipakai perangkat atau simulator untuk mengenali feeder ini.
                </p>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogFeeder(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={sibuk}>
                {sibuk ? 'Menyimpan…' : editFeeder ? 'Simpan perubahan' : 'Tambah feeder'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={Boolean(hapusFeeder)} onOpenChange={(b) => !b && setHapusFeeder(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus feeder {hapusFeeder?.nama}?</AlertDialogTitle>
            <AlertDialogDescription>
              Jadwal, catatan persediaan, dan perintah feeder ini ikut terhapus. Riwayat transaksi
              yang sudah tercatat tetap tersimpan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={sibuk}>Batal</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-[#951d13]"
              disabled={sibuk}
              onClick={(e) => {
                e.preventDefault();
                void konfirmasiHapusFeeder();
              }}
            >
              {sibuk ? 'Menghapus…' : 'Ya, hapus feeder'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={dialogBuka} onOpenChange={setDialogBuka}>
        <DialogContent>
          <form onSubmit={kirimPerintah} className="grid gap-4">
            <DialogHeader>
              <DialogTitle>Beri pakan manual</DialogTitle>
              <DialogDescription>
                Perintah masuk ke antrean dan diambil perangkat satu per satu. Gunakan bila jadwal
                terlewat atau ikan perlu pakan tambahan.
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="feeder">Feeder</Label>
                <Select value={feederId} onValueChange={setFeederId}>
                  <SelectTrigger id="feeder">
                    <SelectValue placeholder="Pilih feeder" />
                  </SelectTrigger>
                  <SelectContent>
                    {feeder.map((f) => (
                      <SelectItem key={f.id} value={f.id}>
                        {f.nama} · {namaKolam(f.pond_id)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="gram">Takaran (gram)</Label>
                <Input
                  id="gram"
                  type="number"
                  min={10}
                  step={10}
                  value={gram}
                  onChange={(e) => setGram(Number(e.target.value))}
                  required
                />
                <p className="text-[11px] text-muted-foreground">
                  Perangkat akan menutup katup berdasarkan berat timbangan, dengan batas waktu 15 detik.
                </p>
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogBuka(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={sibuk}>
                {sibuk && <Loader2 className="size-4 animate-spin" />}
                {sibuk ? 'Mengirim…' : 'Kirim perintah'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
