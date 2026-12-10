import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { repo } from '../lib/db';
import { buatSkenario, TOLERANSI, type BarisHasil, type KelompokSkenario } from '../lib/testing';
import { keCsv, keJson, unduh } from '../lib/exportHasil';
import { formatAngka, formatWaktu } from '../lib/format';
import { KepalaHalaman, Kosong, Nilai, Panel, Pesan } from '../components/ui';
import ringkasanTes from '../data/testSummary.json';

interface RingkasanBerkas {
  nama: string;
  tes: number;
  lulus: number;
  gagal: number;
}

interface RingkasanTes {
  dijalankanPada: string;
  totalBerkas: number;
  totalTes: number;
  lulus: number;
  gagal: number;
  durasiMs: number;
  berkas: RingkasanBerkas[];
}

const TES = ringkasanTes as RingkasanTes;

export function TestingPage() {
  const { sesi } = useAuth();
  const farmId = sesi?.farm_id ?? 'FARM-1';

  const [ulangan, setUlangan] = useState(5);
  const [hasil, setHasil] = useState<BarisHasil[]>([]);
  const [berjalan, setBerjalan] = useState(false);
  const [pesan, setPesan] = useState<string | null>(null);
  const [meta, setMeta] = useState<{ waktu: string; durasiMs: number } | null>(null);

  async function jalankan(kelompok?: KelompokSkenario) {
    setBerjalan(true);
    setPesan(null);
    const mulai = performance.now();
    const skenario = buatSkenario(repo, farmId).filter((s) => !kelompok || s.kelompok === kelompok);
    const keluaran: BarisHasil[] = [];

    for (const s of skenario) {
      try {
        const h = await s.jalankan(ulangan);
        keluaran.push({
          id: s.id,
          kelompok: s.kelompok,
          nama: s.nama,
          harapan: s.harapan,
          aktual: h.aktual,
          lulus: h.lulus,
          ulangan,
          metrik: h.metrik,
        });
      } catch (e) {
        keluaran.push({
          id: s.id,
          kelompok: s.kelompok,
          nama: s.nama,
          harapan: s.harapan,
          aktual: `galat: ${e instanceof Error ? e.message : String(e)}`,
          lulus: false,
          ulangan,
          metrik: {},
        });
      }
    }

    const durasi = Math.round(performance.now() - mulai);
    setHasil((lama) => {
      const lain = lama.filter((l) => !keluaran.some((b) => b.id === l.id));
      return [...lain, ...keluaran].sort((a, b) => a.id.localeCompare(b.id));
    });
    setMeta({ waktu: new Date().toISOString(), durasiMs: durasi });
    setBerjalan(false);
    const gagal = keluaran.filter((b) => !b.lulus).length;
    setPesan(
      gagal === 0
        ? `${keluaran.length} skenario dijalankan, semuanya lulus (${ulangan} ulangan per skenario).`
        : `${keluaran.length} skenario dijalankan, ${gagal} gagal. Periksa kolom hasil aktual.`,
    );
  }

  function ekspor(jenis: 'csv' | 'json') {
    if (hasil.length === 0) {
      setPesan('Belum ada hasil untuk diekspor. Jalankan skenario terlebih dahulu.');
      return;
    }
    const lulus = hasil.filter((b) => b.lulus).length;
    const metaEkspor = {
      waktuEksekusi: meta?.waktu ?? new Date().toISOString(),
      ulangan,
      mode: repo.mode,
      jumlahLulus: lulus,
      jumlahGagal: hasil.length - lulus,
      durasiMs: meta?.durasiMs ?? 0,
    };
    const cap = (meta?.waktu ?? new Date().toISOString()).replace(/[:.]/g, '-').slice(0, 19);

    if (jenis === 'csv') {
      unduh(`hasil-pengujian-${cap}.csv`, keCsv(hasil), 'text/csv');
    } else {
      unduh(`hasil-pengujian-${cap}.json`, keJson(hasil, metaEkspor), 'application/json');
    }
  }

  const t3 = hasil.filter((b) => b.kelompok === 'Tabel 3');
  const t4 = hasil.filter((b) => b.kelompok === 'Tabel 4');
  const lulus = hasil.filter((b) => b.lulus).length;

  return (
    <>
      <KepalaHalaman
        judul="Pengujian"
        kode="✓"
        ringkas="Menjalankan skenario Tabel 3 (perangkat) dan Tabel 4 (struktur data) dengan jumlah ulangan yang dapat diatur, lalu mengekspor hasilnya."
        aksi={
          <>
            <Link to="/docs" className="btn">
              Dokumentasi
            </Link>
            <button type="button" className="btn btn-utama" disabled={berjalan} onClick={() => void jalankan()}>
              {berjalan ? 'Menjalankan…' : 'Jalankan semua'}
            </button>
          </>
        }
      />

      {pesan && (
        <div className="mb-3">
          <Pesan jenis={hasil.length > 0 && lulus < hasil.length ? 'info' : 'sukses'}>{pesan}</Pesan>
        </div>
      )}

      <div className="mb-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Panel judul="Skenario" keterangan="Dari dua tabel naskah.">
          <Nilai label="Dijalankan" nilai={hasil.length} satuan="skenario" />
        </Panel>
        <Panel judul="Hasil" keterangan="Lulus / gagal.">
          <Nilai
            label="Lulus"
            nilai={`${lulus}/${hasil.length || 0}`}
            peringatan={hasil.length > 0 && lulus < hasil.length}
          />
        </Panel>
        <Panel judul="Durasi" keterangan="Waktu eksekusi di peramban.">
          <Nilai label="Total" nilai={meta ? formatAngka(meta.durasiMs) : '—'} satuan="ms" />
        </Panel>
        <Panel judul="Waktu eksekusi" keterangan="Dicatat ke berkas ekspor.">
          <p className="font-mono text-[12px]">{meta ? formatWaktu(meta.waktu) : '—'}</p>
        </Panel>
      </div>

      <div className="mb-3 flex flex-wrap items-end gap-2 border-y border-border py-2">
        <label>
          <span className="label mb-1 block">Ulangan per skenario</span>
          <input
            className="input w-20 text-right font-mono"
            type="number"
            min={1}
            max={50}
            value={ulangan}
            onChange={(e) => setUlangan(Math.max(1, Math.min(50, Number(e.target.value))))}
          />
        </label>
        <button type="button" className="btn" disabled={berjalan} onClick={() => void jalankan('Tabel 3')}>
          Jalankan Tabel 3
        </button>
        <button type="button" className="btn" disabled={berjalan} onClick={() => void jalankan('Tabel 4')}>
          Jalankan Tabel 4
        </button>
        <span className="flex-1" />
        <button type="button" className="btn" onClick={() => ekspor('csv')}>
          Ekspor CSV
        </button>
        <button type="button" className="btn" onClick={() => ekspor('json')}>
          Ekspor JSON
        </button>
      </div>

      <div className="grid gap-3">
        <Panel
          judul="Tabel 3 — pengujian perangkat IoT pada simulasi"
          keterangan="Hasil yang diharapkan, hasil aktual, dan status."
        >
          {t3.length === 0 ? (
            <Kosong
              judul="Belum dijalankan"
              langkah='Tekan "Jalankan Tabel 3" atau "Jalankan semua". Setiap skenario diulang sesuai jumlah ulangan di atas.'
            />
          ) : (
            <TabelHasil baris={t3} />
          )}
        </Panel>

        <Panel
          judul="Tabel 4 — pengujian tujuh struktur data"
          keterangan="Menjalankan kelas yang sama dengan halaman demo."
        >
          {t4.length === 0 ? (
            <Kosong
              judul="Belum dijalankan"
              langkah='Tekan "Jalankan Tabel 4" untuk menguji stack, queue, linked list, rekursif, tree, graph, dan database.'
            />
          ) : (
            <TabelHasil baris={t4} />
          )}
        </Panel>

        <div className="grid gap-3 lg:grid-cols-2">
          <Panel judul="Batas toleransi" keterangan="Dipakai menentukan status lulus.">
            <table className="tabel">
              <thead>
                <tr>
                  <th>Metrik</th>
                  <th className="text-right">Batas</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Selisih waktu jadwal</td>
                  <td className="text-right font-mono">≤ {TOLERANSI.selisihJadwalS} s</td>
                </tr>
                <tr>
                  <td>Galat takaran (Persamaan 2)</td>
                  <td className="text-right font-mono">≤ {TOLERANSI.galatTakaranPersen}%</td>
                </tr>
                <tr>
                  <td>Galat persediaan (Persamaan 1)</td>
                  <td className="text-right font-mono">≤ {TOLERANSI.galatPersediaanPersen} poin</td>
                </tr>
                <tr>
                  <td>Delay pengiriman</td>
                  <td className="text-right font-mono">≤ {TOLERANSI.delayS} s</td>
                </tr>
              </tbody>
            </table>
            <p className="mt-2 text-[11px] leading-snug text-muted-foreground">
              Batas ini adalah asumsi purwarupa dan perlu dinyatakan pada naskah. Ubah pada
              <code className="font-mono"> src/lib/testing.ts</code> bila toleransi resmi berbeda.
            </p>
          </Panel>

          <Panel
            judul="Ringkasan npm test"
            keterangan={`Terakhir dijalankan ${formatWaktu(TES.dijalankanPada)}.`}
          >
            <div className="mb-2 flex flex-wrap gap-2">
              <span className={`chip ${TES.gagal === 0 ? 'chip-ok' : 'chip-warn'}`}>
                {TES.lulus}/{TES.totalTes} tes lulus
              </span>
              <span className="chip">{TES.totalBerkas} berkas</span>
              <span className="chip">{formatAngka(TES.durasiMs)} ms</span>
            </div>
            <div className="max-h-64 overflow-y-auto">
              <table className="tabel">
                <thead>
                  <tr>
                    <th>Berkas</th>
                    <th className="text-right">Tes</th>
                    <th className="text-right">Lulus</th>
                  </tr>
                </thead>
                <tbody>
                  {TES.berkas.map((b) => (
                    <tr key={b.nama}>
                      <td className="font-mono text-[10.5px]">{b.nama}</td>
                      <td className="text-right font-mono">{b.tes}</td>
                      <td className="text-right font-mono">
                        {b.lulus}
                        {b.gagal > 0 && <span className="text-warn"> / gagal {b.gagal}</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-[11px] leading-snug text-muted-foreground">
              Ringkasan ini dibaca dari <code className="font-mono">src/data/testSummary.json</code>{' '}
              yang dihasilkan <code className="font-mono">npm run test:summary</code>. Jalankan ulang
              perintah itu setelah mengubah kode agar angkanya sesuai.
            </p>
          </Panel>
        </div>
      </div>
    </>
  );
}

function TabelHasil({ baris }: { baris: BarisHasil[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="tabel">
        <thead>
          <tr>
            <th>No</th>
            <th>Skenario</th>
            <th>Hasil yang diharapkan</th>
            <th>Hasil aktual</th>
            <th>Status</th>
            <th>Metrik</th>
          </tr>
        </thead>
        <tbody>
          {baris.map((b, i) => (
            <tr key={b.id}>
              <td className="font-mono text-[11px] text-muted-foreground">{i + 1}</td>
              <td className="min-w-[160px]">
                {b.nama}
                <span className="block font-mono text-[10px] text-muted-foreground">
                  {b.id} · {b.ulangan} ulangan
                </span>
              </td>
              <td className="min-w-[200px] text-[12px] text-muted-foreground">{b.harapan}</td>
              <td className="min-w-[200px] text-[12px]">{b.aktual}</td>
              <td>
                <span className={`chip ${b.lulus ? 'chip-ok' : 'chip-warn'}`}>
                  {b.lulus ? 'lulus' : 'gagal'}
                </span>
              </td>
              <td className="align-top">
                {Object.keys(b.metrik).length === 0 ? (
                  <span className="text-muted-foreground">—</span>
                ) : (
                  <dl className="space-y-0.5 font-mono text-[10.5px] leading-tight">
                    {Object.entries(b.metrik).map(([k, v]) => (
                      <div key={k} className="flex gap-1.5 whitespace-nowrap">
                        <dt className="text-muted-foreground">{k.replace(/_/g, ' ')}</dt>
                        <dd className="tabular-nums">{v}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
