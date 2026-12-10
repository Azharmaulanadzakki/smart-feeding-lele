import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2, MailCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/lib/auth';
import { repo } from '@/lib/db';
import { PANJANG_MINIMAL, validasiKataSandi } from '@/lib/password';

export function RegisterPage() {
  const { sesi } = useAuth();
  const navigate = useNavigate();
  const [nama, setNama] = useState('');
  const [email, setEmail] = useState('');
  const [kataSandi, setKataSandi] = useState('');
  const [ulangi, setUlangi] = useState('');
  const [tampilSandi, setTampilSandi] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [berhasil, setBerhasil] = useState<{ email: string; butuhKonfirmasi: boolean } | null>(null);

  if (sesi) return <Navigate to="/" replace />;

  async function kirim(e: React.FormEvent) {
    e.preventDefault();
    setGalat(null);

    const cek = validasiKataSandi(kataSandi);
    if (!cek.valid) {
      setGalat(cek.pesan ?? 'Kata sandi tidak memenuhi syarat.');
      return;
    }
    if (kataSandi !== ulangi) {
      setGalat('Konfirmasi kata sandi tidak sama.');
      return;
    }

    setSibuk(true);
    try {
      const hasil = await repo.daftar({ nama, email, kataSandi });
      setBerhasil(hasil);
    } catch (err) {
      setGalat(err instanceof Error ? err.message : 'Pendaftaran gagal. Coba lagi.');
    } finally {
      setSibuk(false);
    }
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,520px)]">
      {/* Panel merek */}
      <div className="relative hidden flex-col justify-between bg-[#0b4a6f] p-10 text-white lg:flex">
        <div className="flex flex-1 flex-col justify-center">
          <div className="w-fit self-start rounded-xl bg-white p-2.5 shadow-sm">
            <img
              src="/logo-lengkap.jpg"
              alt="Smart Feeding"
              width={240}
              height={139}
              className="w-60"
            />
          </div>

          <h1 className="mt-12 max-w-md text-[30px] font-semibold leading-tight tracking-tight">
            Akun untuk setiap orang di tambak.
          </h1>
          <p className="mt-3 max-w-sm text-[13.5px] leading-relaxed text-white/75">
            Setiap akun memiliki peran sendiri. Akun baru dimulai sebagai viewer dan dapat
            dinaikkan oleh admin peternakan.
          </p>

          <ul className="mt-8 space-y-2.5">
            {[
              'Viewer melihat dashboard dan riwayat pakan.',
              'Operator mengelola jadwal, persediaan, dan perangkat.',
              'Admin mengelola pengguna dan identitas peternakan.',
            ].map((p) => (
              <li key={p} className="flex items-start gap-2.5 text-[13px] text-white/85">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-white/50" />
                {p}
              </li>
            ))}
          </ul>
        </div>

        <p className="text-[11px] text-white/55">Purwarupa penelitian PETISI</p>
      </div>

      {/* Panel formulir */}
      <div className="flex flex-col justify-center px-5 py-10 sm:px-10">
        <div className="mx-auto w-full max-w-sm">
          <div className="mb-7 flex items-center gap-2.5 lg:hidden">
            <img
              src="/logo-mark.jpg"
              alt=""
              width={36}
              height={36}
              className="size-9 rounded-lg object-cover ring-1 ring-black/5"
            />
            <div>
              <p className="text-[14px] font-semibold leading-tight">Smart Feeding</p>
              <p className="text-[11.5px] text-muted-foreground">Manajemen pakan tambak</p>
            </div>
          </div>

          {berhasil ? (
            <div className="rounded-lg border border-[#bfe0cd] bg-[var(--ok-soft)] p-4">
              <MailCheck className="size-6 text-[var(--ok)]" />
              <h2 className="mt-3 text-[19px] font-semibold">Pendaftaran berhasil</h2>
              <p className="mt-1 text-[13px] leading-relaxed text-[var(--ok)]">
                {berhasil.butuhKonfirmasi
                  ? `Kami telah mengirim tautan verifikasi ke ${berhasil.email}. Buka tautan itu terlebih dahulu, lalu masuk.`
                  : `Akun ${berhasil.email} sudah aktif dengan peran viewer. Masuk untuk melanjutkan.`}
              </p>
              <Button className="mt-4 w-full" onClick={() => navigate('/login')}>
                Ke halaman masuk
                <ArrowRight className="size-4" />
              </Button>
            </div>
          ) : (
            <>
              <h2 className="text-[22px] font-semibold tracking-tight">Buat akun baru</h2>
              <p className="mt-1 text-[13px] text-muted-foreground">
                Gunakan email yang aktif. Peran awal adalah viewer.
              </p>

              <form onSubmit={kirim} className="mt-6 space-y-4" noValidate>
                <div className="space-y-1.5">
                  <Label htmlFor="nama">Nama lengkap</Label>
                  <Input
                    id="nama"
                    autoComplete="name"
                    placeholder="Nama Anda"
                    value={nama}
                    onChange={(e) => setNama(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    placeholder="nama@tambak.id"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="sandi">Kata sandi</Label>
                  <div className="relative">
                    <Input
                      id="sandi"
                      type={tampilSandi ? 'text' : 'password'}
                      autoComplete="new-password"
                      className="pr-10"
                      value={kataSandi}
                      onChange={(e) => setKataSandi(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setTampilSandi((v) => !v)}
                      className="absolute inset-y-0 right-0 flex w-9 items-center justify-center text-muted-foreground hover:text-foreground"
                      aria-label={tampilSandi ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    >
                      {tampilSandi ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  </div>
                  <p className="text-[11.5px] leading-snug text-muted-foreground">
                    Minimal {PANJANG_MINIMAL} karakter, memuat huruf dan angka.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="ulangi">Ulangi kata sandi</Label>
                  <Input
                    id="ulangi"
                    type={tampilSandi ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={ulangi}
                    onChange={(e) => setUlangi(e.target.value)}
                    required
                  />
                </div>

                {galat && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-md border border-[#f0c9c4] bg-[#fdf3f2] px-3 py-2 text-[12.5px] leading-relaxed text-destructive"
                  >
                    <AlertCircle className="mt-0.5 size-4 shrink-0" />
                    <span>{galat}</span>
                  </div>
                )}

                <Button type="submit" className="w-full" disabled={sibuk}>
                  {sibuk && <Loader2 className="size-4 animate-spin" />}
                  {sibuk ? 'Membuat akun…' : 'Buat akun'}
                </Button>
              </form>
              <p className="mt-6 text-[12.5px] text-muted-foreground">
                Sudah punya akun?{' '}
                <Link to="/login" className="font-medium text-primary hover:underline">
                  Masuk
                </Link>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
