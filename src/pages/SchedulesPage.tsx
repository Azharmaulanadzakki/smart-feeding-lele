import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, MoreHorizontal, Pencil, Plus, Trash2, Undo2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAsyncData } from '@/lib/useAsyncData';
import { tanggalLokal } from '@/lib/penjadwal';
import { useAuth } from '@/lib/auth';
import { repo } from '@/lib/db';
import { configHistory, useConfigHistory } from '@/lib/configHistory';
import { formatGram } from '@/lib/format';
import type { Feeder, Pond, Schedule } from '@/lib/types';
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
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { KepalaHalaman, Kosong } from '@/components/ui';

interface FormJadwal {
  pond_id: string;
  waktu: string;
  takaran_g: number;
  aktif: boolean;
}

const FORM_KOSONG: FormJadwal = { pond_id: 'POND-1', waktu: '06:00', takaran_g: 250, aktif: true };

export function SchedulesPage() {
  const { sesi } = useAuth();
  const farmId = sesi?.farm_id ?? 'FARM-1';
  const riwayat = useConfigHistory();

  const [jadwal, setJadwal] = useState<Schedule[]>([]);
  const [kolam, setKolam] = useState<Pond[]>([]);
  const [feeder, setFeeder] = useState<Feeder[]>([]);
  const [memuat, setMemuat] = useState(true);
  const [sibuk, setSibuk] = useState(false);

  const [dialogBuka, setDialogBuka] = useState(false);
  const [modeEdit, setModeEdit] = useState<Schedule | null>(null);
  const [form, setForm] = useState<FormJadwal>(FORM_KOSONG);
  const [galatForm, setGalatForm] = useState<string | null>(null);

  const [hapusTarget, setHapusTarget] = useState<Schedule | null>(null);

  const { data: perintah, muatUlang: muatPerintah } = useAsyncData(
    () => repo.listCommands(farmId, 100),
    [farmId],
  );

  // Segarkan status "hari ini" secara berkala agar terlihat saat penjadwal bekerja.
  useEffect(() => {
    const id = window.setInterval(() => muatPerintah(), 30_000);
    return () => window.clearInterval(id);
  }, [muatPerintah]);

  const muat = useCallback(async () => {
    setMemuat(true);
    try {
      const [s, k, f] = await Promise.all([
        repo.listSchedules(farmId),
        repo.listPonds(farmId),
        repo.listFeeders(farmId),
      ]);
      setJadwal(s);
      setKolam(k);
      setFeeder(f);
    } catch (e) {
      toast.error('Gagal memuat jadwal', { description: e instanceof Error ? e.message : undefined });
    } finally {
      setMemuat(false);
    }
  }, [farmId]);

  useEffect(() => {
    void muat();
  }, [muat]);

  const namaKolam = (id: string) => kolam.find((k) => k.id === id)?.nama ?? id;
  // Feeder dicari dari data nyata, bukan diasumsikan dari id kolam: pada Supabase
  // id berupa UUID, sehingga pola "FEED-<nomor>" tidak berlaku.
  const feederUntukKolam = (pondId: string) => feeder.find((f) => f.pond_id === pondId);

  /** Hanya kolam yang sudah punya feeder dapat dijadwalkan. */
  const kolamTerpasang = kolam.filter((k) => feeder.some((f) => f.pond_id === k.id));

  function bukaTambah() {
    setModeEdit(null);
    setForm({ ...FORM_KOSONG, pond_id: kolamTerpasang[0]?.id ?? '' });
    setGalatForm(null);
    setDialogBuka(true);
  }

  function bukaEdit(s: Schedule) {
    setModeEdit(s);
    setForm({ pond_id: s.pond_id, waktu: s.waktu, takaran_g: s.takaran_g, aktif: s.aktif });
    setGalatForm(null);
    setDialogBuka(true);
  }

  async function simpan(e: React.FormEvent) {
    e.preventDefault();
    if (!form.waktu) {
      setGalatForm('Waktu wajib diisi.');
      return;
    }
    if (!Number.isFinite(form.takaran_g) || form.takaran_g <= 0) {
      setGalatForm('Takaran harus lebih dari 0 gram.');
      return;
    }

    const targetFeeder = feederUntukKolam(form.pond_id);
    if (!targetFeeder) {
      setGalatForm('Kolam ini belum memiliki feeder. Tambahkan feeder terlebih dahulu.');
      return;
    }

    setSibuk(true);
    try {
      if (modeEdit) {
        // Snapshot konfigurasi lama disimpan lebih dulu agar dapat dibatalkan.
        configHistory.push({
          scheduleId: modeEdit.id,
          pondNama: namaKolam(modeEdit.pond_id),
          waktu: modeEdit.waktu,
          takaran_g: modeEdit.takaran_g,
          aktif: modeEdit.aktif,
          diubahPada: new Date().toISOString(),
          diubahOleh: sesi?.email ?? 'tanpa sesi',
        });
        if (sesi) {
          void repo
            .insertConfigSnapshot({
              farm_id: sesi.farm_id,
              user_id: sesi.id,
              label: `${namaKolam(modeEdit.pond_id)} ${modeEdit.waktu} ${modeEdit.takaran_g} g`,
              snapshot: { waktu: modeEdit.waktu, takaran_g: modeEdit.takaran_g, aktif: modeEdit.aktif },
            })
            .catch(() => undefined);
        }
        await repo.updateSchedule(modeEdit.id, {
          waktu: form.waktu,
          takaran_g: form.takaran_g,
          aktif: form.aktif,
        });
        toast.success('Jadwal diperbarui', {
          description: `${namaKolam(form.pond_id)} · ${form.waktu} · ${formatGram(form.takaran_g)}`,
        });
      } else {
        await repo.createSchedule({
          farm_id: farmId,
          pond_id: form.pond_id,
          feeder_id: targetFeeder.id,
          waktu: form.waktu,
          takaran_g: form.takaran_g,
          aktif: form.aktif,
        });
        toast.success('Jadwal ditambahkan', {
          description: `${namaKolam(form.pond_id)} · ${form.waktu} · ${formatGram(form.takaran_g)}`,
        });
      }
      setDialogBuka(false);
      await muat();
      muatPerintah();
    } catch (err) {
      toast.error('Perubahan ditolak', {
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
      await repo.deleteSchedule(hapusTarget.id);
      toast.success('Jadwal dihapus', {
        description: `${namaKolam(hapusTarget.pond_id)} · ${hapusTarget.waktu}`,
      });
      setHapusTarget(null);
      await muat();
      muatPerintah();
    } catch (err) {
      toast.error('Gagal menghapus', {
        description: err instanceof Error ? err.message : 'Terjadi kesalahan.',
      });
    } finally {
      setSibuk(false);
    }
  }

  async function batalkanPerubahan() {
    const atas = configHistory.peek();
    if (!atas) {
      toast.info('Tidak ada perubahan yang bisa dibatalkan.');
      return;
    }
    const keluar = configHistory.pop();
    if (!keluar) return;
    try {
      await repo.updateSchedule(keluar.scheduleId, {
        waktu: keluar.waktu,
        takaran_g: keluar.takaran_g,
        aktif: keluar.aktif,
      });
      toast.success('Perubahan dibatalkan', {
        description: `${keluar.scheduleId} kembali ke ${keluar.waktu} · ${formatGram(keluar.takaran_g)}`,
      });
      await muat();
    } catch (err) {
      configHistory.push(keluar);
      toast.error('Gagal membatalkan', {
        description: err instanceof Error ? err.message : 'Terjadi kesalahan.',
      });
    }
  }

  const urut = [...jadwal].sort((a, b) => a.waktu.localeCompare(b.waktu));
  const hariIni = tanggalLokal(new Date());

  /** Status jadwal pada hari ini, dibaca dari antrean perintah. */
  function statusHariIni(s: Schedule): { label: string; varian: 'success' | 'warning' | 'destructive' | 'info' | 'outline' } {
    const c = (perintah ?? []).find((x) => x.schedule_id === s.id && x.run_date === hariIni);
    if (!c) return { label: 'Belum', varian: 'outline' };
    if (c.status === 'done') return { label: 'Sudah', varian: 'success' };
    if (c.status === 'failed') return { label: 'Gagal', varian: 'destructive' };
    if (c.status === 'cancelled') return { label: 'Dibatalkan', varian: 'outline' };
    return { label: 'Diproses', varian: 'info' };
  }

  return (
    <>
      <KepalaHalaman
        judul="Jadwal pakan"
        ringkas="Atur waktu dan takaran per kolam. Perangkat menjalankan jadwal yang aktif saja."
        aksi={
          <>
            <Button variant="outline" onClick={() => void batalkanPerubahan()} disabled={riwayat.length === 0}>
              <Undo2 className="size-4" />
              Batalkan perubahan
              {riwayat.length > 0 && (
                <Badge variant="secondary" className="ml-1 px-1.5">
                  {riwayat.length}
                </Badge>
              )}
            </Button>
            <Button onClick={bukaTambah}>
              <Plus className="size-4" />
              Tambah jadwal
            </Button>
          </>
        }
      />

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Daftar jadwal</CardTitle>
            <CardDescription className="mt-1">
              {memuat
                ? 'Memuat…'
                : `${jadwal.length} jadwal · ${jadwal.filter((s) => s.aktif).length} aktif · dijalankan otomatis saat jam perangkat mencapai waktunya`}
            </CardDescription>
          </div>
          <CardAction>
            <Button variant="outline" size="sm" asChild>
              <Link to="/lab/stack">
                <CalendarClock className="size-3.5" />
                Riwayat perubahan
              </Link>
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent className="px-0 pb-0">
          {urut.length === 0 ? (
            <div className="px-4 pb-4">
              <Kosong
                ikon={<CalendarClock className="size-5" />}
                judul="Belum ada jadwal"
                langkah="Tambahkan jadwal pertama. Minimal satu jadwal aktif diperlukan agar perangkat menerima perintah pakan."
                aksi={
                  <Button size="sm" onClick={bukaTambah}>
                    <Plus className="size-3.5" />
                    Tambah jadwal
                  </Button>
                }
              />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Waktu</TableHead>
                  <TableHead>Kolam</TableHead>
                  <TableHead>Feeder</TableHead>
                  <TableHead className="text-right">Takaran</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Hari ini</TableHead>
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {urut.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium tabular-nums">{s.waktu}</TableCell>
                    <TableCell>{namaKolam(s.pond_id)}</TableCell>
                    <TableCell className="text-muted-foreground">{s.feeder_id}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatGram(s.takaran_g)}</TableCell>
                    <TableCell>
                      {s.aktif ? <Badge variant="success">Aktif</Badge> : <Badge variant="outline">Nonaktif</Badge>}
                    </TableCell>
                    <TableCell>
                      {(() => {
                        const st = statusHariIni(s);
                        return <Badge variant={st.varian}>{st.label}</Badge>;
                      })()}
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon-sm" aria-label={`Aksi untuk jadwal ${s.waktu}`}>
                            <MoreHorizontal className="size-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onSelect={() => bukaEdit(s)}>
                            <Pencil className="size-4" />
                            Ubah jadwal
                          </DropdownMenuItem>
                          <DropdownMenuItem variant="destructive" onSelect={() => setHapusTarget(s)}>
                            <Trash2 className="size-4" />
                            Hapus jadwal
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

      {/* Dialog tambah / ubah */}
      <Dialog open={dialogBuka} onOpenChange={setDialogBuka}>
        <DialogContent>
          <form onSubmit={simpan} className="grid gap-4">
            <DialogHeader>
              <DialogTitle>{modeEdit ? 'Ubah jadwal' : 'Tambah jadwal'}</DialogTitle>
              <DialogDescription>
                {modeEdit
                  ? 'Perubahan disimpan ke database. Konfigurasi sebelumnya tetap dapat dibatalkan.'
                  : 'Jadwal baru langsung aktif dan akan dijalankan perangkat pada waktu yang dipilih.'}
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="kolam">Kolam</Label>
                <Select
                  value={form.pond_id}
                  onValueChange={(v) => setForm((f) => ({ ...f, pond_id: v }))}
                  disabled={Boolean(modeEdit)}
                >
                  <SelectTrigger id="kolam">
                    <SelectValue placeholder="Pilih kolam" />
                  </SelectTrigger>
                  <SelectContent>
                    {kolamTerpasang.map((k) => (
                      <SelectItem key={k.id} value={k.id}>
                        {k.nama}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {modeEdit ? (
                  <p className="text-[11px] text-muted-foreground">
                    Kolam tidak dapat diubah. Hapus jadwal ini lalu buat jadwal baru bila perlu.
                  </p>
                ) : kolamTerpasang.length === 0 ? (
                  <p className="text-[11px] text-destructive">
                    Belum ada kolam dengan feeder. Tambahkan kolam dan feeder terlebih dahulu.
                  </p>
                ) : null}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="waktu">Waktu</Label>
                  <Input
                    id="waktu"
                    type="time"
                    value={form.waktu}
                    onChange={(e) => setForm((f) => ({ ...f, waktu: e.target.value }))}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="takaran">Takaran (gram)</Label>
                  <Input
                    id="takaran"
                    type="number"
                    min={10}
                    step={10}
                    value={form.takaran_g}
                    onChange={(e) => setForm((f) => ({ ...f, takaran_g: Number(e.target.value) }))}
                    required
                  />
                </div>
              </div>

              <label className="flex items-start gap-2.5 rounded-md border border-border px-3 py-2.5">
                <input
                  type="checkbox"
                  className="mt-0.5 size-4 accent-[var(--primary)]"
                  checked={form.aktif}
                  onChange={(e) => setForm((f) => ({ ...f, aktif: e.target.checked }))}
                />
                <span>
                  <span className="block text-[12.5px] font-medium">Jadwal aktif</span>
                  <span className="block text-[11.5px] text-muted-foreground">
                    Jadwal nonaktif tetap tersimpan, tetapi tidak dijalankan perangkat.
                  </span>
                </span>
              </label>

              {galatForm && (
                <p role="alert" className="text-[12px] text-destructive">
                  {galatForm}
                </p>
              )}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogBuka(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={sibuk || kolamTerpasang.length === 0}>
                {sibuk ? 'Menyimpan…' : modeEdit ? 'Simpan perubahan' : 'Tambah jadwal'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Konfirmasi hapus */}
      <AlertDialog open={Boolean(hapusTarget)} onOpenChange={(b) => !b && setHapusTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus jadwal ini?</AlertDialogTitle>
            <AlertDialogDescription>
              Jadwal <strong>{hapusTarget?.waktu}</strong> untuk{' '}
              <strong>{hapusTarget ? namaKolam(hapusTarget.pond_id) : ''}</strong> akan dihapus
              permanen dan perangkat berhenti menerima perintah pada waktu tersebut. Tindakan ini
              tidak dapat dibatalkan.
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
              {sibuk ? 'Menghapus…' : 'Ya, hapus jadwal'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
