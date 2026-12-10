import { NavLink, Outlet } from 'react-router-dom';
import { FlaskConical } from 'lucide-react';
import { cn } from '@/lib/utils';

const TAB = [
  { ke: '/lab', label: 'Ikhtisar', end: true },
  { ke: '/lab/stack', label: 'Stack' },
  { ke: '/lab/queue', label: 'Queue' },
  { ke: '/lab/linkedlist', label: 'Linked list' },
  { ke: '/lab/recursion', label: 'Rekursif' },
  { ke: '/lab/tree', label: 'Tree' },
  { ke: '/lab/graph', label: 'Graph' },
  { ke: '/lab/database', label: 'Database' },
  { ke: '/lab/docs', label: 'Dokumentasi' },
  { ke: '/lab/testing', label: 'Pengujian' },
];

/**
 * Kerangka laboratorium: seluruh halaman demonstrasi struktur data berada di
 * bawah /lab agar tidak bercampur dengan alur kerja operasional tambak.
 */
export function LabLayout() {
  return (
    <div>
      <div className="mb-4 rounded-lg border border-[#bfdcf0] bg-accent px-3.5 py-2.5">
        <div className="flex items-start gap-2">
          <FlaskConical className="mt-0.5 size-4 shrink-0 text-accent-foreground" />
          <div className="min-w-0 text-[12px] leading-relaxed text-accent-foreground">
            <span className="font-medium">Laboratorium struktur data.</span> Halaman di area ini
            memakai salinan data untuk demonstrasi dan tidak mengubah data operasional tambak.
          </div>
        </div>
      </div>

      <nav
        aria-label="Navigasi laboratorium"
        className="mb-5 flex gap-1 overflow-x-auto rounded-lg border border-border bg-card p-1"
      >
        {TAB.map((t) => (
          <NavLink
            key={t.ke}
            to={t.ke}
            end={t.end}
            className={({ isActive }) =>
              cn(
                'shrink-0 rounded-md px-2.5 py-1.5 text-[12.5px] transition-colors',
                isActive
                  ? 'bg-secondary font-medium text-secondary-foreground'
                  : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground',
              )
            }
          >
            {t.label}
          </NavLink>
        ))}
      </nav>

      <Outlet />
    </div>
  );
}
