import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../lib/auth';
import { repo } from '../../lib/db';
import { useAsyncData } from '../../lib/useAsyncData';
import type { TipeNode } from '../../lib/types';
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
import { buatNode, FarmTree, TreeError, type TreeNode } from './Tree';
import { TreeViz } from './TreeViz';
import { bangunPohon } from './examples';

function jam(): string {
  return new Date().toLocaleTimeString('id-ID', { hour12: false });
}

const LABEL_TIPE: Record<TipeNode, string> = {
  farm: 'peternakan',
  area: 'area',
  pond: 'kolam',
  feeder: 'feeder',
};

export function FarmTreePage() {
  const { sesi } = useAuth();
  const farmId = sesi?.farm_id ?? 'FARM-1';

  const [pohon, setPohon] = useState<FarmTree | null>(null);
  const [, setVersi] = useState(0);
  const [log, setLog] = useState<Langkah[]>([]);
  const [sorot, setSorot] = useState<string | null>(null);
  const [pesan, setPesan] = useState<{ jenis: 'galat' | 'sukses' | 'info'; teks: string } | null>(null);
  const [hasilTraversal, setHasilTraversal] = useState<{ judul: string; baris: string[] } | null>(null);

  const [indukId, setIndukId] = useState('FARM-1');
  const [tipeBaru, setTipeBaru] = useState<TipeNode>('area');
  const [namaBaru, setNamaBaru] = useState('Area Baru');
  const [idCari, setIdCari] = useState('');
  const [idHapus, setIdHapus] = useState('');

  const { data: farms } = useAsyncData(() => repo.listFarms(), []);
  const { data: areas } = useAsyncData(() => repo.listAreas(farmId), [farmId]);
  const { data: ponds } = useAsyncData(() => repo.listPonds(farmId), [farmId]);
  const { data: feeders } = useAsyncData(() => repo.listFeeders(farmId), [farmId]);

  const siap = Boolean(farms && areas && ponds && feeders);

  useEffect(() => {
    if (!siap) return;
    const farm = farms?.find((f) => f.id === farmId) ?? farms?.[0];
    if (!farm || !areas || !ponds || !feeders) return;
    setPohon(bangunPohon(farm, areas, ponds, feeders));
    setIndukId(farm.id);
  }, [siap, farms, areas, ponds, feeders, farmId]);

  const datar = useMemo(() => pohon?.toFlat() ?? [], [pohon]);
  const segarkan = () => setVersi((v) => v + 1);

  function catat(operasi: string, keterangan: string) {
    setLog((l) => [{ no: l.length + 1, operasi, keterangan, waktu: jam() }, ...l]);
  }

  function tambah() {
    if (!pohon) return;
    const nama = namaBaru.trim();
    if (!nama) {
      setPesan({ jenis: 'galat', teks: 'Nama simpul tidak boleh kosong.' });
      return;
    }
    const id = `${tipeBaru.toUpperCase().slice(0, 4)}-${Date.now().toString(36).toUpperCase()}`;
    try {
      const node: TreeNode = buatNode(id, tipeBaru, nama);
      pohon.insert(indukId, node);
      setSorot(id);
      segarkan();
      catat('insert', `${LABEL_TIPE[tipeBaru]} "${nama}" (${id}) → induk ${indukId}; ukuran ${pohon.size()}`);
      setPesan({ jenis: 'sukses', teks: `${nama} ditambahkan sebagai anak ${indukId}.` });
    } catch (e) {
      const teks = e instanceof TreeError ? e.message : String(e);
      catat('insert', `ditolak: ${teks}`);
      setPesan({ jenis: 'galat', teks });
    }
  }

  function hapus() {
    if (!pohon) return;
    const id = idHapus.trim();
    if (!id) {
      setPesan({ jenis: 'galat', teks: 'Isi ID simpul yang akan dihapus.' });
      return;
    }
    const sebelum = pohon.size();
    try {
      const berhasil = pohon.delete(id);
      if (!berhasil) {
        setPesan({ jenis: 'galat', teks: `Simpul ${id} tidak ditemukan.` });
        catat('delete', `${id} tidak ditemukan`);
        return;
      }
      segarkan();
      const sesudah = pohon.size();
      catat('delete', `${id} beserta turunannya dihapus; ${sebelum - sesudah} simpul hilang`);
      setPesan({
        jenis: 'info',
        teks: `${id} dan ${sebelum - sesudah - 1} turunannya dihapus. Sisa ${sesudah} simpul.`,
      });
    } catch (e) {
      const teks = e instanceof TreeError ? e.message : String(e);
      catat('delete', `ditolak: ${teks}`);
      setPesan({ jenis: 'galat', teks });
    }
  }

  function cari() {
    if (!pohon) return;
    const id = idCari.trim();
    if (!id) {
      setPesan({ jenis: 'galat', teks: 'Isi ID yang dicari.' });
      return;
    }
    const node = pohon.search(id);
    if (node) {
      setSorot(node.id);
      catat('search', `${id} ditemukan: ${LABEL_TIPE[node.type]} "${node.nama}"`);
      setPesan({ jenis: 'sukses', teks: `Ditemukan: ${node.nama} (${LABEL_TIPE[node.type]}).` });
    } else {
      catat('search', `${id} tidak ditemukan`);
      setPesan({ jenis: 'galat', teks: `${id} tidak ada pada pohon.` });
    }
  }

  function traversal(jenis: 'preorder' | 'postorder' | 'levelOrder') {
    if (!pohon) return;
    const daftar =
      jenis === 'preorder' ? pohon.preorder() : jenis === 'postorder' ? pohon.postorder() : pohon.levelOrder();
    const baris = daftar.map((n, i) => `${String(i + 1).padStart(2, '0')}. ${n.id} — ${n.nama} (${n.type})`);
    setHasilTraversal({ judul: jenis, baris });
    catat(jenis, `${daftar.length} simpul: ${daftar.map((n) => n.id).join(' → ')}`);
    setPesan(null);
  }

  const akar = pohon?.root ?? null;

  return (
    <>
      <KepalaHalaman
        judul="Tree — hierarki peternakan"
        kode="T"
        ringkas="Pohon umum (n-ary), bukan binary search tree. Peternakan sebagai akar, lalu area, kolam, dan feeder sebagai daun."
        aksi={
          <>
            <Link to="/lab/docs#tree" className="btn">
              Dokumentasi
            </Link>
            <Link to="/lab/recursion" className="btn btn-utama">
              Lihat total rekursif
            </Link>
          </>
        }
      />

      {pesan && (
        <div className="mb-3">
          <Pesan jenis={pesan.jenis}>{pesan.teks}</Pesan>
        </div>
      )}

      <div className="mb-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Panel judul="Ukuran pohon" keterangan="Jumlah simpul seluruhnya.">
          <Nilai label="Simpul" nilai={pohon?.size() ?? 0} />
        </Panel>
        <Panel judul="Kedalaman" keterangan="Akar = tingkat 1.">
          <Nilai label="Tinggi" nilai={pohon?.depth() ?? 0} satuan="tingkat" />
        </Panel>
        <Panel judul="Cabang" keterangan="Simpul yang punya anak.">
          <Nilai label="Jumlah" nilai={datar.filter((d) => d.node.children.length > 0).length} />
        </Panel>
        <Panel judul="Daun" keterangan="Simpul tanpa anak.">
          <Nilai label="Jumlah" nilai={datar.filter((d) => d.node.children.length === 0).length} />
        </Panel>
      </div>

      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid gap-3">
          <Panel
            judul="Hierarki"
            keterangan="Klik simpul untuk membuka atau menutup cabang. Geser mendatar bila pohon lebih lebar dari panel."
          >
            {!akar ? (
              <Kosong
                judul="Pohon belum terbentuk"
                langkah="Pastikan data peternakan, area, dan kolam sudah termuat; muat ulang halaman bila perlu."
              />
            ) : (
              <TreeViz akar={akar} sorot={sorot} />
            )}
            <CatatanKompleksitas>
              insert O(n) karena induk dicari lebih dulu · delete O(n) dan membuang seluruh subtree ·
              search O(n) · preorder, postorder, level-order O(n). Tidak ada klaim O(log n): pohon ini
              bukan BST, sehingga tidak perlu penyeimbangan.
            </CatatanKompleksitas>
          </Panel>

          <Panel
            judul="Hasil traversal"
            keterangan={hasilTraversal ? `Urutan ${hasilTraversal.judul}` : 'Belum dijalankan.'}
            aksi={
              <>
                <button type="button" className="btn btn-kecil" onClick={() => traversal('preorder')}>
                  preorder
                </button>
                <button type="button" className="btn btn-kecil" onClick={() => traversal('postorder')}>
                  postorder
                </button>
                <button type="button" className="btn btn-kecil" onClick={() => traversal('levelOrder')}>
                  level-order
                </button>
              </>
            }
          >
            {hasilTraversal ? (
              <ol className="max-h-64 overflow-y-auto font-mono text-[11.5px] leading-relaxed">
                {hasilTraversal.baris.map((b) => (
                  <li key={b} className="border-b border-border/60 py-0.5 last:border-b-0">
                    {b}
                  </li>
                ))}
              </ol>
            ) : (
              <Kosong
                judul="Belum ada traversal"
                langkah="Pilih preorder, postorder, atau level-order. Hasilnya muncul di sini dan tercatat pada log langkah."
              />
            )}
          </Panel>

          <Panel judul="Log langkah" keterangan="Termasuk penolakan operasi.">
            <DaftarLangkah langkah={log} />
          </Panel>
        </div>

        <div className="grid gap-3">
          <Panel judul="Operasi" keterangan="Bekerja pada salinan pohon di memori.">
            <div className="grid gap-2">
              <label>
                <span className="label mb-1 block">Induk (parentId)</span>
                <select className="input" value={indukId} onChange={(e) => setIndukId(e.target.value)}>
                  {datar.map((d) => (
                    <option key={d.node.id} value={d.node.id}>
                      {'·'.repeat(Math.max(0, d.depth - 1))} {d.node.nama} ({d.node.id})
                    </option>
                  ))}
                </select>
              </label>
              <div className="flex gap-2">
                <label className="flex-1">
                  <span className="label mb-1 block">Tipe</span>
                  <select
                    className="input"
                    value={tipeBaru}
                    onChange={(e) => setTipeBaru(e.target.value as TipeNode)}
                  >
                    <option value="area">area</option>
                    <option value="pond">kolam</option>
                    <option value="feeder">feeder</option>
                  </select>
                </label>
                <label className="flex-[2]">
                  <span className="label mb-1 block">Nama</span>
                  <input className="input" value={namaBaru} onChange={(e) => setNamaBaru(e.target.value)} />
                </label>
              </div>
              <button type="button" className="btn btn-utama justify-center" onClick={tambah}>
                insert(parentId, node)
              </button>
            </div>

            <div className="mt-3 grid gap-2 border-t border-border pt-3">
              <label>
                <span className="label mb-1 block">Hapus (id) — subtree ikut terhapus</span>
                <input
                  className="input"
                  placeholder="mis. AREA-S"
                  value={idHapus}
                  onChange={(e) => setIdHapus(e.target.value)}
                />
              </label>
              <button type="button" className="btn btn-warn justify-center" onClick={hapus}>
                delete(id)
              </button>
            </div>

            <div className="mt-3 grid gap-2 border-t border-border pt-3">
              <label>
                <span className="label mb-1 block">Cari (id)</span>
                <input
                  className="input"
                  placeholder="mis. POND-1"
                  value={idCari}
                  onChange={(e) => setIdCari(e.target.value)}
                />
              </label>
              <button type="button" className="btn justify-center" onClick={cari}>
                search(id)
              </button>
            </div>
          </Panel>

          <Panel judul="Catatan sinkronisasi" keterangan="Agar tidak salah tafsir.">
            <p className="text-[12px] leading-relaxed">
              Operasi pada halaman ini bekerja pada <strong>salinan pohon di memori</strong> yang
              dibangun dari tabel areas, ponds, dan feeders. Penambahan atau penghapusan tidak menulis
              ke database, sehingga hierarki asli tetap utuh setelah halaman dimuat ulang. Ini
              disengaja: halaman demo memperlihatkan perilaku struktur, bukan menjadi CRUD master data.
            </p>
          </Panel>
        </div>
      </div>
    </>
  );
}
