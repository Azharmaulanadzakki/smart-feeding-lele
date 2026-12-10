import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Database,
  GitBranch,
  Layers,
  Link2,
  ListOrdered,
  Network,
  Repeat,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { KepalaHalaman } from '@/components/ui';

interface ItemLab {
  ke: string;
  kode: string;
  judul: string;
  ringkas: string;
  kompleksitas: string;
  ikon: typeof Layers;
}

const ITEM: ItemLab[] = [
  {
    ke: '/lab/stack',
    kode: 'KF-05',
    judul: 'Stack',
    ringkas: 'Riwayat konfigurasi jadwal dan pembatalan perubahan terakhir (undo).',
    kompleksitas: 'push · pop · peek O(1)',
    ikon: Layers,
  },
  {
    ke: '/lab/queue',
    kode: 'KF-06',
    judul: 'Queue',
    ringkas: 'Antrean perintah pakan antarkolam dengan timeout dan aturan retry.',
    kompleksitas: 'enqueue · dequeue O(1)',
    ikon: ListOrdered,
  },
  {
    ke: '/lab/linkedlist',
    kode: 'KF-04',
    judul: 'Linked list',
    ringkas: 'Riwayat transaksi dengan simpul dan pointer next eksplisit.',
    kompleksitas: 'insert head O(1) · search O(n)',
    ikon: Link2,
  },
  {
    ke: '/lab/recursion',
    kode: 'KF-07',
    judul: 'Rekursif',
    ringkas: 'Total penggunaan pakan pada hierarki, beserta pohon pemanggilan.',
    kompleksitas: 'O(n) waktu · O(h) ruang',
    ikon: Repeat,
  },
  {
    ke: '/lab/tree',
    kode: 'KF-08',
    judul: 'Tree',
    ringkas: 'Hierarki peternakan, area, kolam, dan feeder sebagai pohon n-ary.',
    kompleksitas: 'traversal O(n)',
    ikon: GitBranch,
  },
  {
    ke: '/lab/graph',
    kode: 'KF-09',
    judul: 'Graph',
    ringkas: 'Jalur distribusi pakan dengan BFS, DFS, dan Dijkstra min-heap.',
    kompleksitas: 'Dijkstra O((V+E) log V)',
    ikon: Network,
  },
  {
    ke: '/lab/database',
    kode: 'KF-10',
    judul: 'Database',
    ringkas: 'CRUD, relational query, agregasi, dan penolakan RLS per peran.',
    kompleksitas: 'lookup terindeks O(log n)',
    ikon: Database,
  },
];

export function LabIndexPage() {
  return (
    <>
      <KepalaHalaman
        judul="Data Structure Lab"
        ringkas="Tujuh struktur data yang dipetakan pada fitur Smart Feeding, masing-masing dengan visualisasi, log langkah, dan unit test."
        aksi={
          <>
            <Link to="/lab/docs" className="btn">
              <BookOpen className="size-4" />
              Dokumentasi
            </Link>
            <Link to="/lab/testing" className="btn btn-utama">
              <CheckCircle2 className="size-4" />
              Jalankan pengujian
            </Link>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {ITEM.map((item) => (
          <Card key={item.ke} className="group transition-colors hover:border-[#b9cfe0]">
            <CardHeader>
              <div className="flex items-start gap-3">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                  <item.ikon className="size-4.5" />
                </div>
                <div className="min-w-0">
                  <CardTitle>{item.judul}</CardTitle>
                  <CardDescription className="mt-1">{item.ringkas}</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between gap-2">
                <Badge variant="outline">{item.kode}</Badge>
                <span className="text-[11px] text-muted-foreground">{item.kompleksitas}</span>
              </div>
              <Link
                to={item.ke}
                className="mt-3 flex items-center justify-between rounded-md border border-border px-2.5 py-1.5 text-[12.5px] font-medium text-primary transition-colors hover:bg-accent"
              >
                Buka halaman demo
                <ArrowRight className="size-3.5" />
              </Link>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Dokumentasi algoritma</CardTitle>
              <CardDescription className="mt-1">
                Tujuan, operasi, pseudocode, analisis kompleksitas, dan keterbatasan tiap struktur.
                Berkas Markdown dirender langsung di halaman.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <Link to="/lab/docs" className="btn">
              Buka dokumentasi
            </Link>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Pengujian Tabel 3 dan 4</CardTitle>
              <CardDescription className="mt-1">
                Menjalankan skenario perangkat dan struktur data, menampilkan hasil yang diharapkan
                versus aktual, lalu mengekspor CSV/JSON.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <Link to="/lab/testing" className="btn">
              Buka pengujian
            </Link>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
