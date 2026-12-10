import { useState } from 'react';
import { ShieldCheck, Trash2, Users } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/lib/auth';
import { repo } from '@/lib/db';
import { useAsyncData } from '@/lib/useAsyncData';
import type { FarmMember, Peran } from '@/lib/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { KepalaHalaman, Kosong, Nilai } from '@/components/ui';

const LABEL_PERAN: Record<Peran, string> = {
  admin: 'Admin',
  operator: 'Operator',
  viewer: 'Viewer',
};

export function AnggotaPage() {
  const { sesi } = useAuth();
  const farmId = sesi?.farm_id ?? '';
  const { data: anggota, muatUlang } = useAsyncData(() => repo.listMembers(farmId), [farmId]);
  const [hapusTarget, setHapusTarget] = useState<FarmMember | null>(null);
  const [sibuk, setSibuk] = useState(false);

  const admin = sesi?.peran === 'admin';
  const daftar = anggota ?? [];
  const jumlahAdmin = daftar.filter((a) => a.peran === 'admin').length;

  async function ubahPeran(a: FarmMember, peran: Peran) {
    if (peran === a.peran) return;
    setSibuk(true);
    try {
      await repo.ubahPeranAnggota(a.id, peran);
      toast.success('Peran diperbarui', { description: `${a.email} → ${LABEL_PERAN[peran]}` });
      muatUlang();
    } catch (err) {
      toast.error('Gagal mengubah peran', {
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
      await repo.hapusAnggota(hapusTarget.id);
      toast.success('Anggota dihapus', { description: hapusTarget.email });
      setHapusTarget(null);
      muatUlang();
    } catch (err) {
      toast.error('Gagal menghapus anggota', {
        description: err instanceof Error ? err.message : 'Terjadi kesalahan.',
      });
    } finally {
      setSibuk(false);
    }
  }

  return (
    <>
      <KepalaHalaman
        judul="Pengguna & peran"
        ringkas="Akun yang dapat mengakses peternakan ini. Akun baru mendaftar sebagai viewer dan dapat dinaikkan oleh admin."
      />

      {!admin ? (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Akses terbatas</CardTitle>
              <CardDescription className="mt-1">
                Hanya admin yang dapat melihat dan mengubah peran pengguna.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <Kosong
              ikon={<ShieldCheck className="size-5" />}
              judul="Peran Anda bukan admin"
              langkah="Hubungi admin peternakan bila Anda perlu menambah akun atau mengubah peran."
            />
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="mb-4 grid gap-3 sm:grid-cols-3">
            <Card>
              <CardContent className="pt-4">
                <Nilai label="Total akun" nilai={daftar.length} satuan="orang" />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4">
                <Nilai label="Admin" nilai={jumlahAdmin} satuan="orang" />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4">
                <Nilai
                  label="Viewer & operator"
                  nilai={daftar.length - jumlahAdmin}
                  satuan="orang"
                />
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Daftar anggota</CardTitle>
                <CardDescription className="mt-1">
                  Peran admin tidak dapat diberikan dari aplikasi. Gunakan dashboard Supabase bila
                  diperlukan.
                </CardDescription>
              </div>
              <Badge variant="outline">{daftar.length} akun</Badge>
            </CardHeader>
            <CardContent className="px-0 pb-0">
              {daftar.length === 0 ? (
                <div className="px-4 pb-4">
                  <Kosong
                    ikon={<Users className="size-5" />}
                    judul="Belum ada anggota"
                    langkah="Pendaftaran baru otomatis menambahkan anggota dengan peran viewer."
                  />
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Email</TableHead>
                      <TableHead>Peran saat ini</TableHead>
                      <TableHead>Ubah peran</TableHead>
                      <TableHead className="w-16 text-right">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {daftar.map((a) => {
                      const diriSendiri = a.user_id === sesi?.id;
                      return (
                        <TableRow key={a.id}>
                          <TableCell className="font-medium">
                            {a.email}
                            {diriSendiri && (
                              <span className="ml-2 text-[11px] text-muted-foreground">(Anda)</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                a.peran === 'admin'
                                  ? 'info'
                                  : a.peran === 'operator'
                                    ? 'success'
                                    : 'outline'
                              }
                            >
                              {LABEL_PERAN[a.peran]}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Select
                              value={a.peran}
                              onValueChange={(v) => void ubahPeran(a, v as Peran)}
                              disabled={sibuk || a.peran === 'admin'}
                            >
                              <SelectTrigger size="sm" className="w-36">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="viewer">Viewer</SelectItem>
                                <SelectItem value="operator">Operator</SelectItem>
                                <SelectItem value="admin" disabled>
                                  Admin
                                </SelectItem>
                              </SelectContent>
                            </Select>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Hapus ${a.email}`}
                              className="text-muted-foreground hover:text-destructive"
                              disabled={diriSendiri || a.peran === 'admin'}
                              title={
                                diriSendiri
                                  ? 'Akun sendiri tidak dapat dihapus'
                                  : a.peran === 'admin'
                                    ? 'Admin tidak dapat dihapus dari aplikasi'
                                    : undefined
                              }
                              onClick={() => setHapusTarget(a)}
                            >
                              <Trash2 className="size-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <AlertDialog open={Boolean(hapusTarget)} onOpenChange={(b) => !b && setHapusTarget(null)}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Hapus akun {hapusTarget?.email}?</AlertDialogTitle>
                <AlertDialogDescription>
                  Akun ini akan kehilangan akses ke peternakan. Data operasional yang sudah dibuat
                  tetap tersimpan. Tindakan ini tidak dapat dibatalkan dari aplikasi.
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
                  {sibuk ? 'Menghapus…' : 'Ya, hapus akun'}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </>
      )}
    </>
  );
}
