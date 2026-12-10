import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  CalendarClock,
  ChevronDown,
  Cpu,
  Fish,
  FlaskConical,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Users,
  Package,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Badge } from '@/components/ui/badge';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { useAuth } from '@/lib/auth';
import { repo } from '@/lib/db';
import { useAsyncData } from '@/lib/useAsyncData';
import { JEDA_POLL_MS, prosesSatuPerintah, useSimulatorAktif } from '@/lib/perangkatVirtual';
import { JEDA_JADWAL_MS, periksaJadwal } from '@/lib/penjadwal';
import { cn } from '@/lib/utils';

interface ItemNav {
  ke: string;
  label: string;
  ikon: typeof LayoutDashboard;
}

const NAV_OPERASIONAL: ItemNav[] = [
  { ke: '/', label: 'Dashboard', ikon: LayoutDashboard },
  { ke: '/kolam', label: 'Kolam & area', ikon: Fish },
  { ke: '/schedules', label: 'Jadwal pakan', ikon: CalendarClock },
  { ke: '/feed-stock', label: 'Persediaan', ikon: Package },
  { ke: '/devices', label: 'Perangkat', ikon: Cpu },
  { ke: '/history', label: 'Riwayat pakan', ikon: History },
];

function JudulHalaman({ path }: { path: string }) {
  if (path.startsWith('/lab')) return 'Data Structure Lab';
  const cocok = NAV_OPERASIONAL.find((i) => (i.ke === '/' ? path === '/' : path.startsWith(i.ke)));
  return cocok?.label ?? 'Smart Feeding';
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { sesi } = useAuth();
  const { data: farms } = useAsyncData(() => repo.listFarms(), []);
  const namaFarm = farms?.[0]?.nama ?? 'Peternakan';

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2.5 px-4 py-4">
        <img
          src="/logo-mark.jpg"
          alt=""
          width={36}
          height={36}
          className="size-9 shrink-0 rounded-lg object-cover ring-1 ring-black/5"
        />
        <div className="min-w-0">
          <p className="truncate text-[13.5px] font-semibold leading-tight">Smart Feeding</p>
          <p className="truncate text-[11px] text-muted-foreground">{namaFarm}</p>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-2 pb-4">
        <p className="px-2 pb-1.5 pt-2 text-[10.5px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
          Operasional
        </p>
        <ul className="space-y-0.5">
          {NAV_OPERASIONAL.map((item) => (
            <li key={item.ke}>
              <NavLink
                to={item.ke}
                end={item.ke === '/'}
                onClick={onNavigate}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] transition-colors',
                    isActive
                      ? 'bg-sidebar-accent font-medium text-sidebar-accent-foreground'
                      : 'text-sidebar-foreground hover:bg-secondary',
                  )
                }
              >
                <item.ikon className="size-4 shrink-0" />
                {item.label}
              </NavLink>
            </li>
          ))}
          {sesi?.peran === 'admin' && (
            <li>
              <NavLink
                to="/anggota"
                onClick={onNavigate}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] transition-colors',
                    isActive
                      ? 'bg-sidebar-accent font-medium text-sidebar-accent-foreground'
                      : 'text-sidebar-foreground hover:bg-secondary',
                  )
                }
              >
                <Users className="size-4 shrink-0" />
                Pengguna & peran
              </NavLink>
            </li>
          )}
        </ul>

        <div className="my-3 border-t border-sidebar-border" />

        <p className="px-2 pb-1.5 text-[10.5px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
          Laboratorium
        </p>
        <ul className="space-y-0.5">
          <li>
            <NavLink
              to="/lab"
              onClick={onNavigate}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] transition-colors',
                  isActive
                    ? 'bg-sidebar-accent font-medium text-sidebar-accent-foreground'
                    : 'text-sidebar-foreground hover:bg-secondary',
                )
              }
            >
              <FlaskConical className="size-4 shrink-0" />
              Data Structure Lab
            </NavLink>
          </li>
        </ul>
        <p className="px-2 pt-1.5 text-[11px] leading-snug text-muted-foreground">
          Halaman demonstrasi tujuh struktur data untuk naskah penelitian. Terpisah dari data
          operasional.
        </p>
      </nav>
    </div>
  );
}

function Topbar({ onMenu }: { onMenu: () => void }) {
  const { sesi, keluar } = useAuth();
  const lokasi = useLocation();
  const navigate = useNavigate();
  const inisial = (sesi?.nama ?? '?')
    .split(' ')
    .slice(0, 2)
    .map((k) => k[0])
    .join('')
    .toUpperCase();

  return (
    <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-border bg-card/95 px-4 backdrop-blur-sm sm:px-6">
      <div className="flex min-w-0 items-center gap-2">
        <Button variant="ghost" size="icon-sm" className="lg:hidden" onClick={onMenu} aria-label="Buka menu">
          <Menu className="size-4" />
        </Button>
        <span className="truncate text-[13px] font-medium text-muted-foreground">
          <span className="hidden sm:inline">Smart Feeding</span>
          <span className="hidden px-1.5 text-border sm:inline">/</span>
          <span className="text-foreground">{JudulHalaman({ path: lokasi.pathname })}</span>
        </span>
      </div>

      <div className="flex items-center gap-2">
        <Badge variant="outline" className="hidden sm:inline-flex">
          {sesi?.peran ?? 'tamu'}
        </Badge>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="gap-2 pl-1.5">
              <span className="flex size-7 items-center justify-center rounded-full bg-secondary text-[11px] font-semibold text-secondary-foreground">
                {inisial}
              </span>
              <span className="hidden max-w-[140px] truncate text-[12.5px] font-medium sm:inline">
                {sesi?.nama ?? 'Pengguna'}
              </span>
              <ChevronDown className="size-3.5 text-muted-foreground" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuLabel>Masuk sebagai</DropdownMenuLabel>
            <div className="px-2 pb-2">
              <p className="truncate text-[13px] font-medium">{sesi?.nama}</p>
              <p className="truncate text-[11.5px] text-muted-foreground">{sesi?.email}</p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Peran: <span className="font-medium text-foreground">{sesi?.peran}</span>
              </p>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => navigate('/lab')}>
              <FlaskConical className="size-4" />
              Data Structure Lab
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onSelect={() => {
                void keluar().then(() => navigate('/login', { replace: true }));
              }}
            >
              <LogOut className="size-4" />
              Keluar
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

/**
 * Menjalankan perangkat virtual selama aplikasi terbuka: perintah yang masuk
 * antrean langsung diproses tanpa menunggu perangkat fisik.
 */
function PenjalanSimulator() {
  const { sesi } = useAuth();
  const aktif = useSimulatorAktif();

  useEffect(() => {
    if (!aktif || !sesi) return;
    let hidup = true;
    let sedangJalan = false;

    const tick = async () => {
      if (!hidup || sedangJalan) return;
      sedangJalan = true;
      try {
        await prosesSatuPerintah(repo, sesi.farm_id);
      } catch {
        // RLS menolak (mis. peran viewer) atau jaringan terputus: coba lagi nanti.
      } finally {
        sedangJalan = false;
      }
    };

    void tick();
    const id = window.setInterval(tick, JEDA_POLL_MS);
    return () => {
      hidup = false;
      window.clearInterval(id);
    };
  }, [aktif, sesi]);

  return null;
}

/**
 * Menjalankan penjadwal: membandingkan jam perangkat dengan tabel schedules dan
 * memasukkan perintah ke antrean saat waktunya tiba. Berjalan terpisah dari
 * simulator, sehingga jeda simulator tidak menghentikan pencatatan jadwal.
 */
function PenjalanJadwal() {
  const { sesi } = useAuth();

  useEffect(() => {
    if (!sesi) return;
    let hidup = true;
    let sedangJalan = false;

    const tick = async () => {
      if (!hidup || sedangJalan) return;
      sedangJalan = true;
      try {
        await periksaJadwal(repo, sesi.farm_id);
      } catch {
        // Jaringan atau RLS: coba lagi pada putaran berikutnya.
      } finally {
        sedangJalan = false;
      }
    };

    void tick();
    const id = window.setInterval(tick, JEDA_JADWAL_MS);
    return () => {
      hidup = false;
      window.clearInterval(id);
    };
  }, [sesi]);

  return null;
}

export function AppShell() {
  const [buka, setBuka] = useState(false);
  const lokasi = useLocation();

  useEffect(() => {
    setBuka(false);
    window.scrollTo(0, 0);
  }, [lokasi.pathname]);

  return (
    <div className="min-h-dvh bg-background">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] border-r border-sidebar-border bg-sidebar lg:block">
        <SidebarContent />
      </aside>

      <Sheet open={buka} onOpenChange={setBuka}>
        <SheetContent side="left" className="w-[268px] p-0">
          <SheetTitle className="sr-only">Navigasi</SheetTitle>
          <SidebarContent onNavigate={() => setBuka(false)} />
        </SheetContent>
      </Sheet>

      <PenjalanJadwal />
      <PenjalanSimulator />

      <div className="lg:pl-[248px]">
        <Topbar onMenu={() => setBuka(true)} />
        <main className="mx-auto w-full max-w-[1240px] px-4 py-5 sm:px-6 sm:py-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
