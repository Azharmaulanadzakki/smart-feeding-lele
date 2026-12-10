import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { AKUN_DEMO, repo } from '@/lib/db';
import { useAuth } from '@/lib/auth';
import { tanggalPanjang } from '@/lib/format';

const POIN = [
  'Jadwal dan takaran pakan tersimpan per kolam.',
  'Persediaan terpantau dari sensor tiap feeder.',
  'Riwayat pemberian tercatat dan dapat ditelusuri.',
];

export function LoginPage() {
  const { sesi, masuk } = useAuth();
  const navigate = useNavigate();
  const lokasi = useLocation();
  const [email, setEmail] = useState('operator@tambak.id');
  const [kataSandi, setKataSandi] = useState('operator123');
  const [tampilSandi, setTampilSandi] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState(false);

  const tujuan = (lokasi.state as { dari?: string } | null)?.dari ?? '/';

  if (sesi) return <Navigate to={tujuan} replace />;

  async function kirim(e: React.FormEvent) {
    e.preventDefault();
    setSibuk(true);
    setGalat(null);
    try {
      await masuk(email, kataSandi);
      navigate(tujuan, { replace: true });
    } catch (err) {
      setGalat(err instanceof Error ? err.message : 'Gagal masuk. Coba lagi.');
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
            Kelola pakan tambak dari satu tempat.
          </h1>
          <p className="mt-3 max-w-sm text-[13.5px] leading-relaxed text-white/75">
            Aplikasi pendamping perangkat pemberi pakan otomatis berbasis ESP32. Semua angka berasal
            dari simulasi perangkat, bukan pengukuran kolam sesungguhnya.
          </p>

          <ul className="mt-8 space-y-2.5">
            {POIN.map((p) => (
              <li key={p} className="flex items-start gap-2.5 text-[13px] text-white/85">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-white/50" />
                {p}
              </li>
            ))}
          </ul>
        </div>

        <div className="flex items-center justify-between text-[11px] text-white/55">
          <span>{tanggalPanjang()}</span>
          <span>Purwarupa penelitian PETISI</span>
        </div>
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

          <h2 className="text-[22px] font-semibold tracking-tight">Masuk ke akun Anda</h2>
          <p className="mt-1 text-[13px] text-muted-foreground">
            Gunakan email dan kata sandi yang diberikan admin peternakan.
          </p>

          <form onSubmit={kirim} className="mt-6 space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="username"
                placeholder="nama@tambak.id"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={Boolean(galat)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="kata-sandi">Kata sandi</Label>
              <div className="relative">
                <Input
                  id="kata-sandi"
                  type={tampilSandi ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  className="pr-10"
                  value={kataSandi}
                  onChange={(e) => setKataSandi(e.target.value)}
                  aria-invalid={Boolean(galat)}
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
              {sibuk ? 'Memeriksa…' : 'Masuk'}
            </Button>
          </form>

          {repo.mode === 'demo' ? (
            <div className="mt-7 rounded-lg border border-border bg-card p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[12px] font-medium">Akun demo</p>
                <Badge variant="info">Mode lokal</Badge>
              </div>
              <ul className="mt-2 divide-y divide-border">
                {AKUN_DEMO.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-2 py-1.5">
                    <span className="truncate text-[12px]">{a.email}</span>
                    <button
                      type="button"
                      className="shrink-0 rounded px-1.5 py-0.5 text-[11px] font-medium text-primary hover:bg-accent"
                      onClick={() => {
                        setEmail(a.email);
                        setKataSandi(a.password);
                        setGalat(null);
                      }}
                    >
                      Isi otomatis
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) 
        : null}

          <p className="mt-6 text-[12.5px] text-muted-foreground">
            Belum punya akun?{' '}
            <Link to="/daftar" className="font-medium text-primary hover:underline">
              Daftar
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
