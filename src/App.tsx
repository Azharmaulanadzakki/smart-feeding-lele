import type { ReactNode } from "react";
import {
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom";
import { useEffect } from "react";
import { AppShell } from "./components/AppShell";
import { LabLayout } from "./components/LabLayout";
import { Toaster } from "./components/ui/sonner";
import { Button } from "./components/ui/button";
import { useAuth } from "./lib/auth";
import { DashboardPage } from "./pages/DashboardPage";
import { SchedulesPage } from "./pages/SchedulesPage";
import { FeedStockPage } from "./pages/FeedStockPage";
import { DevicesPage } from "./pages/DevicesPage";
import { KolamPage } from "./pages/KolamPage";
import { HistoryPage } from "./pages/HistoryPage";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { AnggotaPage } from "./pages/AnggotaPage";
import { LabIndexPage } from "./pages/LabIndexPage";
import { DocsPage } from "./pages/DocsPage";
import { TestingPage } from "./pages/TestingPage";
import { StackPage } from "./ds/stack/StackPage";
import { QueuePage } from "./ds/queue/QueuePage";
import { LinkedListPage } from "./ds/linkedlist/LinkedListPage";
import { RecursivePage } from "./ds/recursion/RecursivePage";
import { FarmTreePage } from "./ds/tree/FarmTreePage";
import { RoutePage } from "./ds/graph/RoutePage";
import { DatabasePage } from "./ds/database/DatabasePage";

/** Halaman yang membutuhkan sesi; pengunjung diarahkan ke /login. */
function PerluMasuk({ children }: { children: ReactNode }) {
  const { sesi, memuat } = useAuth();
  const lokasi = useLocation();

  if (memuat) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <p className="text-[13px] text-muted-foreground">Memeriksa sesi…</p>
      </div>
    );
  }
  if (!sesi) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ dari: lokasi.pathname + lokasi.search }}
      />
    );
  }
  return <>{children}</>;
}

const PETA_DS: Record<string, ReactNode> = {
  stack: <StackPage />,
  queue: <QueuePage />,
  linkedlist: <LinkedListPage />,
  recursion: <RecursivePage />,
  tree: <FarmTreePage />,
  graph: <RoutePage />,
  database: <DatabasePage />,
};

function HalamanDs() {
  const { name } = useParams<{ name: string }>();
  const isi = name ? PETA_DS[name.toLowerCase()] : undefined;
  const navigate = useNavigate();

  if (!isi) {
    return (
      <div className="panel p-5">
        <h1 className="text-[16px] font-semibold">Struktur tidak dikenal</h1>
        <p className="mt-1 text-[13px] text-muted-foreground">
          Nama yang tersedia: stack, queue, linkedlist, recursion, tree, graph,
          database.
        </p>
        <Button className="mt-3" size="sm" onClick={() => navigate("/lab")}>
          Kembali ke laboratorium
        </Button>
      </div>
    );
  }
  return <>{isi}</>;
}

/** Alihan dari alamat lama (sebelum laboratorium dipisahkan) ke /lab. */
function Alihan({ ke }: { ke: string }) {
  const { hash } = useLocation();
  return <Navigate to={`${ke}${hash}`} replace />;
}

function TidakDitemukan() {
  return (
    <div className="panel p-6">
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
        404
      </p>
      <h1 className="mt-1 text-[18px] font-semibold">
        Halaman tidak ditemukan
      </h1>
      <p className="mt-1 max-w-md text-[13px] text-muted-foreground">
        Alamat ini tidak tersedia. Kembali ke dashboard untuk melihat ringkasan
        tambak.
      </p>
      <Button className="mt-4" size="sm" asChild>
        <a href="/">Ke dashboard</a>
      </Button>
    </div>
  );
}

/** Menutup menu seluler saat rute berubah dan mengembalikan posisi gulir. */
function PengaturRute() {
  const lokasi = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [lokasi.pathname]);
  return null;
}

export function App() {
  return (
    <>
      <PengaturRute />
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/daftar" element={<RegisterPage />} />

        <Route
          element={
            <PerluMasuk>
              <AppShell />
            </PerluMasuk>
          }
        >
          <Route index element={<DashboardPage />} />
          <Route path="/schedules" element={<SchedulesPage />} />
          <Route path="/kolam" element={<KolamPage />} />
          <Route path="/feed-stock" element={<FeedStockPage />} />
          <Route path="/devices" element={<DevicesPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/anggota" element={<AnggotaPage />} />

          <Route path="/lab" element={<LabLayout />}>
            <Route index element={<LabIndexPage />} />
            <Route path="stack" element={<StackPage />} />
            <Route path="queue" element={<QueuePage />} />
            <Route path="linkedlist" element={<LinkedListPage />} />
            <Route path="recursion" element={<RecursivePage />} />
            <Route path="tree" element={<FarmTreePage />} />
            <Route path="graph" element={<RoutePage />} />
            <Route path="database" element={<DatabasePage />} />
            <Route path="docs" element={<DocsPage />} />
            <Route path="testing" element={<TestingPage />} />
            <Route path=":name" element={<HalamanDs />} />
          </Route>

          {/* Alamat lama tetap berfungsi agar tautan pada naskah tidak putus. */}
          <Route path="/stack" element={<Alihan ke="/lab/stack" />} />
          <Route path="/queue" element={<Alihan ke="/lab/queue" />} />
          <Route path="/feed-usage" element={<Alihan ke="/lab/recursion" />} />
          <Route path="/farm-tree" element={<Alihan ke="/lab/tree" />} />
          <Route path="/route" element={<Alihan ke="/lab/graph" />} />
          <Route path="/db" element={<Alihan ke="/lab/database" />} />
          <Route path="/docs" element={<Alihan ke="/lab/docs" />} />
          <Route path="/pengujian" element={<Alihan ke="/lab/testing" />} />
          <Route path="/ds/:name" element={<Alihan ke="/lab" />} />

          <Route path="*" element={<TidakDitemukan />} />
        </Route>
      </Routes>
      <Toaster />
    </>
  );
}
