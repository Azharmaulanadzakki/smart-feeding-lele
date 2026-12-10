import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../lib/auth';
import { repo } from '../../lib/db';
import { useAsyncData } from '../../lib/useAsyncData';
import { formatGram, formatWaktu } from '../../lib/format';
import type { FeedTransaction } from '../../lib/types';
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
import { LinkedList } from './LinkedList';
import { LinkedListViz } from './LinkedListViz';
import { labelTransaksi } from './examples';

function jam(): string {
  return new Date().toLocaleTimeString('id-ID', { hour12: false });
}

export function LinkedListPage() {
  const { sesi } = useAuth();
  const farmId = sesi?.farm_id ?? 'FARM-1';

  const [daftar] = useState(() => new LinkedList<FeedTransaction>());
  const [, setVersi] = useState(0);
  const [log, setLog] = useState<Langkah[]>([]);
  const [sorot, setSorot] = useState<number | null>(null);
  const [temukan, setTemukan] = useState<number | null>(null);
  const [pesan, setPesan] = useState<{ jenis: 'galat' | 'info' | 'sukses'; teks: string } | null>(null);

  const { data: kolam } = useAsyncData(() => repo.listPonds(farmId), [farmId]);
  const { data: feeder } = useAsyncData(() => repo.listFeeders(farmId), [farmId]);

  const [kolamId, setKolamId] = useState('POND-1');
  const [gram, setGram] = useState(250);
  const [posisi, setPosisi] = useState(1);
  const [kataKunci, setKataKunci] = useState('');

  const isi = daftar.traverse();
  const segarkan = () => setVersi((v) => v + 1);

  function catat(operasi: string, keterangan: string) {
    setLog((l) => [{ no: l.length + 1, operasi, keterangan, waktu: jam() }, ...l]);
  }

  const namaKolam = (id: string) => kolam?.find((k) => k.id === id)?.nama ?? id;

  async function muatDariDatabase() {
    try {
      const baris = await repo.listTransactions(farmId, 50);
      daftar.clear();
      // listTransactions mengembalikan terbaru dulu; insertHead dari yang terlama
      // agar hasil akhirnya tetap "terbaru di head".
      for (const t of [...baris].reverse()) daftar.insertHead(t);
      segarkan();
      catat('traverse', `memuat ${baris.length} transaksi dari feed_transactions ke linked list`);
      setPesan({ jenis: 'sukses', teks: `${baris.length} transaksi dimuat; terbaru berada di head.` });
    } catch (e) {
      setPesan({ jenis: 'galat', teks: e instanceof Error ? e.message : String(e) });
    }
  }

  async function tambah(di: 'head' | 'posisi') {
    const f = feeder?.find((x) => x.pond_id === kolamId);
    if (!f) {
      setPesan({ jenis: 'galat', teks: 'Feeder untuk kolam ini tidak ditemukan.' });
      return;
    }
    try {
      const baris = await repo.createTransaction({
        farm_id: farmId,
        pond_id: kolamId,
        feeder_id: f.id,
        scheduled_g: gram,
        measured_g: Math.round(gram * 0.99 * 10) / 10,
        delay_s: 1.5,
      });
      if (di === 'head') {
        daftar.insertHead(baris);
        setSorot(0);
        catat('insertHead', `${baris.id} (${baris.measured_g} g) → head; ukuran ${daftar.size}`);
      } else {
        daftar.insertAt(posisi, baris);
        setSorot(posisi);
        catat('insertAt', `${baris.id} disisipkan pada posisi ${posisi}; ukuran ${daftar.size}`);
      }
      segarkan();
      setPesan({ jenis: 'sukses', teks: `${baris.id} tersimpan di feed_transactions dan masuk ke daftar.` });
    } catch (e) {
      setPesan({ jenis: 'galat', teks: e instanceof Error ? e.message : String(e) });
    }
  }

  function hapus(id: string) {
    const terhapus = daftar.delete({ id } as FeedTransaction, (a, b) => a.id === b.id);
    segarkan();
    if (terhapus) {
      setSorot(null);
      catat('delete', `${id} dihapus dari daftar; ukuran ${daftar.size}`);
      setPesan({
        jenis: 'info',
        teks: `${id} dihapus dari linked list. Baris di feed_transactions tidak ikut dihapus — penghapusan permanen diatur policy RLS (admin).`,
      });
    } else {
      catat('delete', `${id} tidak ditemukan; daftar tidak berubah`);
      setPesan({ jenis: 'galat', teks: `${id} tidak ada pada daftar.` });
    }
  }

  function cari() {
    const kunci = kataKunci.trim().toLowerCase();
    if (!kunci) {
      setPesan({ jenis: 'galat', teks: 'Isi kata kunci pencarian (nama kolam atau ID).' });
      return;
    }
    const pos = daftar.search({ id: kunci } as FeedTransaction, (a) =>
      a.id.toLowerCase().includes(kunci) || namaKolam(a.pond_id).toLowerCase().includes(kunci),
    );
    setTemukan(pos >= 0 ? pos : null);
    if (pos >= 0) {
      catat('search', `"${kunci}" ditemukan pada posisi ${pos} setelah ${pos + 1} simpul ditelusuri`);
      setPesan({ jenis: 'sukses', teks: `Ditemukan pada posisi ${pos}.` });
    } else {
      catat('search', `"${kunci}" tidak ditemukan; seluruh ${daftar.size} simpul ditelusuri`);
      setPesan({ jenis: 'galat', teks: `Tidak ditemukan. Seluruh ${daftar.size} simpul sudah diperiksa (O(n)).` });
    }
  }

  return (
    <>
      <KepalaHalaman
        judul="Linked list — riwayat transaksi"
        kode="L"
        ringkas="Simpul dan pointer next ditulis eksplisit, tanpa array pengganti. Transaksi terbaru ditambahkan di head dan disinkronkan dengan tabel feed_transactions."
        aksi={
          <>
            <Link to="/lab/docs#linkedlist" className="btn">
              Dokumentasi
            </Link>
            <button type="button" className="btn btn-utama" onClick={() => void muatDariDatabase()}>
              Muat dari database
            </button>
          </>
        }
      />

      {pesan && (
        <div className="mb-3">
          <Pesan jenis={pesan.jenis}>{pesan.teks}</Pesan>
        </div>
      )}

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_330px]">
        <div className="grid gap-3">
          <Panel
            judul="Keadaan daftar"
            keterangan="Kotak abu-abu adalah pointer next; simpul terakhir menunjuk null."
            aksi={
              <button
                type="button"
                className="btn btn-warn"
                onClick={() => {
                  daftar.clear();
                  segarkan();
                  catat('clear', 'daftar dikosongkan');
                }}
              >
                Kosongkan
              </button>
            }
          >
            {isi.length === 0 ? (
              <Kosong
                judul="Daftar masih kosong (head → null)"
                langkah="Tekan Muat dari database untuk menyalin feed_transactions, atau tambahkan transaksi baru di panel Operasi."
              />
            ) : (
              <LinkedListViz items={isi.map(labelTransaksi)} sorot={sorot} temukan={temukan} />
            )}

            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-border pt-3 sm:grid-cols-4">
              <Nilai label="Ukuran" nilai={daftar.size} satuan="simpul" />
              <Nilai label="Kosong?" nilai={daftar.isEmpty() ? 'ya' : 'tidak'} />
              <Nilai label="Head" nilai={isi[0]?.id ?? 'null'} />
              <Nilai label="Ekor" nilai={isi.at(-1)?.id ?? 'null'} />
            </div>

            <CatatanKompleksitas>
              insert di head <strong className="text-foreground">O(1)</strong> · insertAt, search, delete{' '}
              <strong className="text-foreground">O(n)</strong> · traverse O(n). Ruang O(n). Daftar ini
              lapisan kerja di memori: tidak bertahan setelah halaman dimuat ulang, dan dibangun
              kembali dari tabel.
            </CatatanKompleksitas>
          </Panel>

          <Panel judul="Log langkah" keterangan="Termasuk jumlah simpul yang ditelusuri.">
            <DaftarLangkah langkah={log} />
          </Panel>
        </div>

        <div className="grid gap-3">
          <Panel judul="Operasi" keterangan="Membuat baris transaksi nyata di database.">
            <div className="grid gap-2">
              <label>
                <span className="label mb-1 block">Kolam</span>
                <select className="input" value={kolamId} onChange={(e) => setKolamId(e.target.value)}>
                  {(kolam ?? []).map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.nama}
                    </option>
                  ))}
                </select>
              </label>
              <div className="flex gap-2">
                <label className="flex-1">
                  <span className="label mb-1 block">Takaran (g)</span>
                  <input
                    className="input"
                    type="number"
                    min={10}
                    step={10}
                    value={gram}
                    onChange={(e) => setGram(Number(e.target.value))}
                  />
                </label>
                <label className="w-20">
                  <span className="label mb-1 block">Posisi</span>
                  <input
                    className="input"
                    type="number"
                    min={0}
                    value={posisi}
                    onChange={(e) => setPosisi(Number(e.target.value))}
                  />
                </label>
              </div>
              <div className="flex gap-2">
                <button type="button" className="btn btn-utama flex-1 justify-center" onClick={() => void tambah('head')}>
                  insert di head
                </button>
                <button type="button" className="btn flex-1 justify-center" onClick={() => void tambah('posisi')}>
                  insertAt
                </button>
              </div>
            </div>

            <div className="mt-3 border-t border-border pt-3">
              <span className="label mb-1 block">Pencarian linear</span>
              <div className="flex gap-2">
                <input
                  className="input"
                  placeholder="ID atau nama kolam"
                  value={kataKunci}
                  onChange={(e) => setKataKunci(e.target.value)}
                />
                <button type="button" className="btn" onClick={cari}>
                  search
                </button>
              </div>
              <p className="mt-1 text-[11px] leading-snug text-muted-foreground">
                Pencarian berjalan simpul demi simpul; posisi yang dilaporkan adalah jumlah simpul
                yang sudah dilewati.
              </p>
            </div>
          </Panel>

          <Panel judul="Isi daftar" keterangan="Urut dari head.">
            {isi.length === 0 ? (
              <Kosong
                judul="Belum ada simpul"
                langkah="Muat dari database atau tambah transaksi lewat panel Operasi."
              />
            ) : (
              <div className="max-h-[360px] overflow-auto">
                <table className="tabel">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>ID</th>
                      <th>Kolam</th>
                      <th className="text-right">Gram</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {isi.map((t, i) => (
                      <tr key={t.id}>
                        <td className="font-mono text-[11px] text-muted-foreground">{i}</td>
                        <td className="font-mono text-[11px]">{t.id}</td>
                        <td>{namaKolam(t.pond_id)}</td>
                        <td className="text-right font-mono">{formatGram(t.measured_g)}</td>
                        <td className="text-right">
                          <button
                            type="button"
                            className="btn btn-kecil btn-warn"
                            aria-label={`Hapus ${t.id}`}
                            onClick={() => hapus(t.id)}
                          >
                            hapus
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>

          <Panel judul="Sinkronisasi" keterangan="Dua arah, tidak otomatis.">
            <p className="text-[12.5px] leading-relaxed">
              Muat dari database menyalin baris menjadi simpul. Menambah atau menghapus simpul
              mengubah daftar di memori; hanya penambahan yang juga menulis ke tabel. Waktu
              transaksi terakhir: {isi[0] ? formatWaktu(isi[0].executed_at) : '—'}.
            </p>
          </Panel>
        </div>
      </div>
    </>
  );
}
