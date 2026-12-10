import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CatatanKompleksitas,
  DaftarLangkah,
  KepalaHalaman,
  Kosong,
  Nilai,
  Panel,
  Pesan,
} from '../../components/ui';
import type { Langkah } from '../../components/ui';
import type { HasilDijkstra } from './Graph';
import { GraphViz } from './GraphViz';
import { buatGraf, jalurManual, sisiAwal, titikAwal, type SisiPeta, type TitikPeta } from './examples';

function jam(): string {
  return new Date().toLocaleTimeString('id-ID', { hour12: false });
}

export function RoutePage() {
  const [titik, setTitik] = useState<TitikPeta[]>(titikAwal);
  const [sisi, setSisi] = useState<SisiPeta[]>(sisiAwal);
  const [asal, setAsal] = useState('G');
  const [tujuan, setTujuan] = useState('K6');
  const [hasil, setHasil] = useState<HasilDijkstra | null>(null);
  const [urutan, setUrutan] = useState<{ judul: string; daftar: string[] } | null>(null);
  const [log, setLog] = useState<Langkah[]>([]);
  const [pesan, setPesan] = useState<{ jenis: 'galat' | 'sukses' | 'info'; teks: string } | null>(null);

  const [idBaru, setIdBaru] = useState('K7');
  const [labelBaru, setLabelBaru] = useState('Kolam B4');
  const [sisiA, setSisiA] = useState('K5');
  const [sisiB, setSisiB] = useState('K6');
  const [bobot, setBobot] = useState(30);

  const graf = useMemo(() => buatGraf(titik, sisi), [titik, sisi]);

  function catat(operasi: string, keterangan: string) {
    setLog((l) => [{ no: l.length + 1, operasi, keterangan, waktu: jam() }, ...l]);
  }

  function jalankanDijkstra() {
    try {
      const h = graf.dijkstra(asal, tujuan);
      setHasil(h);
      setUrutan(null);
      if (h.jalur.length === 0) {
        setPesan({ jenis: 'galat', teks: `Tidak ada jalur dari ${asal} ke ${tujuan}.` });
        catat('dijkstra', `${asal} → ${tujuan}: tidak terhubung`);
        return;
      }
      setPesan({
        jenis: 'sukses',
        teks: `Jalur terpendek ${asal} → ${tujuan}: ${h.jalur.join(' → ')} (${h.jarak} m).`,
      });
      catat('dijkstra', `${h.jalur.join(' → ')} = ${h.jarak} m dalam ${h.langkah.length} langkah relaksasi`);
    } catch (e) {
      setPesan({ jenis: 'galat', teks: e instanceof Error ? e.message : String(e) });
    }
  }

  function jalankan(kind: 'bfs' | 'dfs') {
    try {
      const daftar = kind === 'bfs' ? graf.bfs(asal) : graf.dfs(asal);
      setUrutan({ judul: kind.toUpperCase(), daftar });
      setHasil(null);
      catat(kind, `dari ${asal}: ${daftar.join(' → ')}`);
      setPesan({ jenis: 'info', teks: `${kind.toUpperCase()} mengunjungi ${daftar.length} titik.` });
    } catch (e) {
      setPesan({ jenis: 'galat', teks: e instanceof Error ? e.message : String(e) });
    }
  }

  function tambahTitik() {
    const id = idBaru.trim().toUpperCase();
    if (!id) {
      setPesan({ jenis: 'galat', teks: 'ID titik tidak boleh kosong.' });
      return;
    }
    if (titik.some((t) => t.id === id)) {
      setPesan({ jenis: 'galat', teks: `Titik ${id} sudah ada.` });
      return;
    }
    // Tempatkan titik baru pada baris kedua denah agar tidak menumpuk.
    const x = 90 + ((titik.length * 67) % 420);
    const y = 292;
    setTitik((t) => [...t, { id, label: labelBaru.trim() || id, x, y }]);
    catat('addVertex', `${id} (${labelBaru}) ditambahkan; ${titik.length + 1} titik`);
    setPesan({ jenis: 'sukses', teks: `Titik ${id} ditambahkan. Tambahkan sisi agar terhubung.` });
  }

  function tambahSisi() {
    if (!graf.hasVertex(sisiA) || !graf.hasVertex(sisiB)) {
      setPesan({ jenis: 'galat', teks: 'Kedua titik harus ada pada graf.' });
      return;
    }
    if (sisiA === sisiB) {
      setPesan({ jenis: 'galat', teks: 'Sisi harus menghubungkan dua titik berbeda.' });
      return;
    }
    if (sisi.some((s) => (s.a === sisiA && s.b === sisiB) || (s.a === sisiB && s.b === sisiA))) {
      setPesan({ jenis: 'galat', teks: `Sisi ${sisiA}–${sisiB} sudah ada.` });
      return;
    }
    if (!Number.isFinite(bobot) || bobot <= 0) {
      setPesan({ jenis: 'galat', teks: 'Bobot harus bilangan positif (syarat Dijkstra).' });
      return;
    }
    setSisi((s) => [...s, { a: sisiA, b: sisiB, w: bobot }]);
    catat('addEdge', `${sisiA}–${sisiB} bobot ${bobot} m`);
    setPesan({ jenis: 'sukses', teks: `Sisi ${sisiA}–${sisiB} (${bobot} m) ditambahkan.` });
  }

  function hapusTitik() {
    if (!titik.some((t) => t.id === asal)) {
      setPesan({ jenis: 'galat', teks: `Titik ${asal} tidak ada.` });
      return;
    }
    if (titik.length <= 2) {
      setPesan({ jenis: 'galat', teks: 'Sisakan minimal dua titik pada graf.' });
      return;
    }
    const terhapus = sisi.filter((s) => s.a === asal || s.b === asal).length;
    setTitik((t) => t.filter((x) => x.id !== asal));
    setSisi((s) => s.filter((x) => x.a !== asal && x.b !== asal));
    setHasil(null);
    catat('removeVertex', `${asal} dihapus beserta ${terhapus} sisi`);
    setPesan({ jenis: 'info', teks: `${asal} dan ${terhapus} sisi yang menyentuhnya dihapus.` });
  }

  function hapusSisi() {
    const ada = sisi.some((s) => (s.a === sisiA && s.b === sisiB) || (s.a === sisiB && s.b === sisiA));
    if (!ada) {
      setPesan({ jenis: 'galat', teks: `Sisi ${sisiA}–${sisiB} tidak ditemukan.` });
      return;
    }
    setSisi((s) => s.filter((x) => !((x.a === sisiA && x.b === sisiB) || (x.a === sisiB && x.b === sisiA))));
    setHasil(null);
    catat('removeEdge', `${sisiA}–${sisiB} dihapus`);
    setPesan({ jenis: 'info', teks: `Sisi ${sisiA}–${sisiB} dihapus.` });
  }

  function pulihkan() {
    setTitik(titikAwal);
    setSisi(sisiAwal);
    setHasil(null);
    setUrutan(null);
    catat('reset', 'graf dikembalikan ke contoh gudang + 6 kolam');
    setPesan({ jenis: 'info', teks: 'Graf dikembalikan ke contoh semula.' });
  }

  return (
    <>
      <KepalaHalaman
        judul="Graph — jalur operator"
        kode="G"
        ringkas="Adjacency list berbobot (meter). BFS, DFS, dan Dijkstra dengan min-heap; setiap langkah relaksasi ditampilkan."
        aksi={
          <>
            <Link to="/lab/docs#graph" className="btn">
              Dokumentasi
            </Link>
            <button type="button" className="btn btn-utama" onClick={jalankanDijkstra}>
              Hitung jalur terpendek
            </button>
          </>
        }
      />

      {pesan && (
        <div className="mb-3">
          <Pesan jenis={pesan.jenis}>{pesan.teks}</Pesan>
        </div>
      )}

      <div className="mb-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Panel judul="Jarak" keterangan="Hasil Dijkstra.">
          <Nilai label="Total" nilai={hasil && hasil.jalur.length > 0 ? hasil.jarak : '—'} satuan="m" />
        </Panel>
        <Panel judul="Jalur" keterangan="Urutan titik yang dilalui.">
          <p className="font-mono text-[12px] leading-snug">
            {hasil && hasil.jalur.length > 0 ? hasil.jalur.join(' → ') : '—'}
          </p>
        </Panel>
        <Panel judul="Relaksasi" keterangan="Sisi yang diperiksa Dijkstra.">
          <Nilai label="Langkah" nilai={hasil?.langkah.length ?? '—'} />
        </Panel>
        <Panel judul="Pembanding manual" keterangan="Hitungan tangan untuk Tabel 4.">
          <p className="text-[11.5px] leading-snug">
            {jalurManual.catatan}
            <br />
            <span className="text-muted-foreground">Jalur: {jalurManual.jalur.join(' → ')}</span>
          </p>
        </Panel>
      </div>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_330px]">
        <div className="grid gap-3">
          <Panel
            judul="Denah tambak"
            keterangan="Garis tebal adalah jalur hasil Dijkstra; cincin menandai titik yang sudah final."
            aksi={
              <>
                <button type="button" className="btn btn-kecil" onClick={() => jalankan('bfs')}>
                  BFS
                </button>
                <button type="button" className="btn btn-kecil" onClick={() => jalankan('dfs')}>
                  DFS
                </button>
                <button type="button" className="btn btn-kecil btn-warn" onClick={pulihkan}>
                  Pulihkan contoh
                </button>
              </>
            }
          >
            <GraphViz
              titik={titik}
              sisi={sisi}
              jalur={hasil?.jalur ?? []}
              selesai={hasil?.selesai ?? []}
              asal={asal}
              tujuan={tujuan}
            />
            {urutan && (
              <div className="mt-2 border-t border-border pt-2">
                <span className="label">Hasil {urutan.judul}</span>
                <p className="mt-0.5 font-mono text-[11.5px] leading-snug">{urutan.daftar.join(' → ')}</p>
              </div>
            )}
            <CatatanKompleksitas>
              Dijkstra dengan min-heap: <strong className="text-foreground">O((V + E) log V)</strong> · BFS/DFS
              O(V + E). Bobot harus positif. Hasilnya jalur terpendek ke SATU tujuan, bukan urutan
              kunjungan optimal untuk banyak kolam sekaligus.
            </CatatanKompleksitas>
          </Panel>

          <Panel
            judul="Langkah relaksasi"
            keterangan={
              hasil
                ? `${hasil.langkah.filter((l) => l.diperbaiki).length} sisi memperbaiki jarak, ${hasil.langkah.filter((l) => !l.diperbaiki).length} tidak.`
                : 'Belum dijalankan.'
            }
          >
            {!hasil || hasil.langkah.length === 0 ? (
              <Kosong
                judul="Belum ada langkah"
                langkah="Pilih titik asal dan tujuan di panel kanan, lalu tekan Hitung jalur terpendek. Setiap pemeriksaan sisi akan muncul di sini."
              />
            ) : (
              <div className="max-h-72 overflow-auto">
                <table className="tabel">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Dari → ke</th>
                      <th className="text-right">Bobot</th>
                      <th className="text-right">Jarak lama</th>
                      <th className="text-right">Jarak baru</th>
                      <th>Hasil</th>
                    </tr>
                  </thead>
                  <tbody>
                    {hasil.langkah.map((l) => (
                      <tr key={l.urutan} className={l.diperbaiki ? 'bg-accent' : undefined}>
                        <td className="font-mono text-[11px] text-muted-foreground">{l.urutan}</td>
                        <td className="font-mono text-[11.5px]">
                          {l.dari} → {l.ke}
                        </td>
                        <td className="text-right font-mono">{l.bobot}</td>
                        <td className="text-right font-mono text-muted-foreground">
                          {Number.isFinite(l.jarakLama) ? l.jarakLama : '∞'}
                        </td>
                        <td className="text-right font-mono">
                          {Number.isFinite(l.jarakBaru) ? l.jarakBaru : '∞'}
                        </td>
                        <td>
                          <span className={`chip ${l.diperbaiki ? 'chip-aksen' : ''}`}>
                            {l.diperbaiki ? 'relaks' : 'tetap'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>

          <Panel judul="Log langkah" keterangan="Termasuk operasi penambahan dan penghapusan.">
            <DaftarLangkah langkah={log} />
          </Panel>
        </div>

        <div className="grid gap-3">
          <Panel judul="Jalankan algoritma" keterangan="Titik asal dan tujuan.">
            <div className="grid grid-cols-2 gap-2">
              <label>
                <span className="label mb-1 block">Dari</span>
                <select className="input" value={asal} onChange={(e) => setAsal(e.target.value)}>
                  {titik.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.id} — {t.label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span className="label mb-1 block">Ke</span>
                <select className="input" value={tujuan} onChange={(e) => setTujuan(e.target.value)}>
                  {titik.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.id} — {t.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <button type="button" className="btn btn-utama mt-2 w-full justify-center" onClick={jalankanDijkstra}>
              Dijkstra
            </button>
          </Panel>

          <Panel judul="Ubah graf" keterangan="Latihan operasi titik dan sisi.">
            <div className="grid gap-2">
              <div className="flex gap-2">
                <label className="w-20">
                  <span className="label mb-1 block">ID</span>
                  <input className="input" value={idBaru} onChange={(e) => setIdBaru(e.target.value)} />
                </label>
                <label className="flex-1">
                  <span className="label mb-1 block">Label</span>
                  <input className="input" value={labelBaru} onChange={(e) => setLabelBaru(e.target.value)} />
                </label>
              </div>
              <button type="button" className="btn justify-center" onClick={tambahTitik}>
                addVertex
              </button>
              <button type="button" className="btn btn-warn justify-center" onClick={hapusTitik}>
                removeVertex ({asal})
              </button>
            </div>

            <div className="mt-3 grid gap-2 border-t border-border pt-3">
              <div className="flex items-end gap-1.5">
                <label className="flex-1">
                  <span className="label mb-1 block">Dari</span>
                  <select className="input" value={sisiA} onChange={(e) => setSisiA(e.target.value)}>
                    {titik.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.id}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex-1">
                  <span className="label mb-1 block">Ke</span>
                  <select className="input" value={sisiB} onChange={(e) => setSisiB(e.target.value)}>
                    {titik.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.id}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="w-16">
                  <span className="label mb-1 block">Meter</span>
                  <input
                    className="input"
                    type="number"
                    min={1}
                    value={bobot}
                    onChange={(e) => setBobot(Number(e.target.value))}
                  />
                </label>
              </div>
              <div className="flex gap-2">
                <button type="button" className="btn flex-1 justify-center" onClick={tambahSisi}>
                  addEdge
                </button>
                <button type="button" className="btn btn-warn flex-1 justify-center" onClick={hapusSisi}>
                  removeEdge
                </button>
              </div>
            </div>
          </Panel>
        </div>
      </div>
    </>
  );
}
