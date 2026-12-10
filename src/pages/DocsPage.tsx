import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { KepalaHalaman } from '../components/ui';
import { Markdown, daftarIsi } from '../components/Markdown';

import ringkasanMd from '../docs/ringkasan.md?raw';
import stackMd from '../ds/stack/stack.md?raw';
import queueMd from '../ds/queue/queue.md?raw';
import linkedlistMd from '../ds/linkedlist/linkedlist.md?raw';
import recursionMd from '../ds/recursion/recursion.md?raw';
import treeMd from '../ds/tree/tree.md?raw';
import graphMd from '../ds/graph/graph.md?raw';
import databaseMd from '../ds/database/database.md?raw';

interface Dokumen {
  id: string;
  kode: string;
  judul: string;
  halaman: string;
  isi: string;
}

const DOKUMEN: Dokumen[] = [
  { id: 'ringkasan', kode: '¶', judul: 'Ringkasan', halaman: '/lab', isi: ringkasanMd },
  { id: 'stack', kode: 'S', judul: 'Stack', halaman: '/lab/stack', isi: stackMd },
  { id: 'queue', kode: 'Q', judul: 'Queue', halaman: '/lab/queue', isi: queueMd },
  { id: 'linkedlist', kode: 'L', judul: 'Linked list', halaman: '/lab/linkedlist', isi: linkedlistMd },
  { id: 'recursion', kode: 'R', judul: 'Rekursif', halaman: '/lab/recursion', isi: recursionMd },
  { id: 'tree', kode: 'T', judul: 'Tree', halaman: '/lab/tree', isi: treeMd },
  { id: 'graph', kode: 'G', judul: 'Graph', halaman: '/lab/graph', isi: graphMd },
  { id: 'database', kode: 'D', judul: 'Database', halaman: '/lab/database', isi: databaseMd },
];

export function DocsPage() {
  const lokasi = useLocation();
  const navigate = useNavigate();
  const [aktif, setAktif] = useState<string>(() => {
    const hash = lokasi.hash.replace('#', '');
    return DOKUMEN.some((d) => d.id === hash) ? hash : 'ringkasan';
  });

  useEffect(() => {
    const hash = lokasi.hash.replace('#', '');
    if (DOKUMEN.some((d) => d.id === hash)) setAktif(hash);
  }, [lokasi.hash]);

  const dokumen = DOKUMEN.find((d) => d.id === aktif) ?? DOKUMEN[0];
  const isiDaftar = useMemo(() => (dokumen ? daftarIsi(dokumen.isi) : []), [dokumen]);

  if (!dokumen) return null;

  return (
    <>
      <KepalaHalaman
        judul="Dokumentasi algoritma"
        kode="¶"
        ringkas="Catatan tiap struktur: tujuan, operasi, pseudocode, analisis kompleksitas, skenario uji, dan keterbatasan."
        aksi={
          <Link to={dokumen.halaman} className="btn btn-utama">
            Buka halaman demo
          </Link>
        }
      />

      <div className="grid gap-4 md:grid-cols-[168px_minmax(0,1fr)]">
        <nav aria-label="Daftar dokumen" className="md:sticky md:top-4 md:self-start">
          <div className="label mb-1">Berkas</div>
          <ul className="divide-y divide-border border-y border-border">
            {DOKUMEN.map((d) => (
              <li key={d.id}>
                <button
                  type="button"
                  onClick={() => {
                    setAktif(d.id);
                    navigate(`/lab/docs#${d.id}`, { replace: true });
                  }}
                  className={[
                    'flex w-full items-baseline gap-2 py-1.5 text-left text-[13px] transition-colors',
                    aktif === d.id ? 'font-medium text-accent' : 'text-foreground hover:text-accent',
                  ].join(' ')}
                  aria-current={aktif === d.id ? 'page' : undefined}
                >
                  <span className="w-3 shrink-0 font-mono text-[10px] text-muted-foreground">{d.kode}</span>
                  {d.judul}
                </button>
              </li>
            ))}
          </ul>

          {isiDaftar.length > 0 && (
            <div className="mt-3 hidden md:block">
              <div className="label mb-1">Isi halaman</div>
              <ul className="space-y-0.5">
                {isiDaftar.map((h) => (
                  <li key={`${h.id}-${h.teks}`} className={h.level === 3 ? 'pl-3' : ''}>
                    <a href={`#${h.id}`} className="text-[11.5px] leading-snug text-muted-foreground hover:text-accent">
                      {h.teks}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </nav>

        <article className="min-w-0">
          <Markdown isi={dokumen.isi} />
          <p className="mt-6 border-t border-border pt-2 text-[11px] text-muted-foreground">
            Berkas sumber: <code className="font-mono">src/ds/{dokumen.id}/{dokumen.id}.md</code> ·
            halaman demo: <Link to={dokumen.halaman} className="tautan">{dokumen.halaman}</Link>
          </p>
        </article>
      </div>
    </>
  );
}
