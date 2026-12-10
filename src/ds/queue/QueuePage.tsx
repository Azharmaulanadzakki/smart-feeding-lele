import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../lib/auth';
import { repo } from '../../lib/db';
import { useAsyncData } from '../../lib/useAsyncData';
import { KONFIGURASI_WORKER, WorkerPerintah } from '../../lib/commandWorker';
import type { KejadianWorker } from '../../lib/commandWorker';
import type { DeviceCommand } from '../../lib/types';
import {
  CatatanKompleksitas,
  DaftarLangkah,
  KepalaHalaman,
  Kosong,
  Nilai,
  Panel,
  Pesan,
  StatusChip,
} from '../../components/ui';
import type { Langkah } from '../../components/ui';
import { QueueViz } from './QueueViz';

const NAMA_TAHAP: Record<KejadianWorker['tahap'], string> = {
  ambil: 'dequeue',
  kirim: 'kirim',
  selesai: 'selesai',
  gagal: 'gagal',
  ulang: 'retry',
};

export function QueuePage() {
  const { sesi } = useAuth();
  const farmId = sesi?.farm_id ?? 'FARM-1';

  const [log, setLog] = useState<Langkah[]>([]);
  const [antrean, setAntrean] = useState<string[]>([]);
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState<{ jenis: 'galat' | 'info' | 'sukses'; teks: string } | null>(null);

  const { data: perintah, muatUlang: muatPerintah } = useAsyncData(
    () => repo.listCommands(farmId, 30),
    [farmId],
  );
  const { data: feeder } = useAsyncData(() => repo.listFeeders(farmId), [farmId]);
  const { data: kolam } = useAsyncData(() => repo.listPonds(farmId), [farmId]);

  const catat = useCallback((k: KejadianWorker) => {
    setLog((l) => [
      {
        no: l.length + 1,
        operasi: NAMA_TAHAP[k.tahap],
        keterangan: `${k.perintahId} — ${k.pesan}`,
        waktu: k.waktu,
      },
      ...l,
    ]);
  }, []);

  const worker = useMemo(
    () => new WorkerPerintah({ repo, catat, seed: 20261209 }, KONFIGURASI_WORKER),
    [catat],
  );

  const sinkron = useCallback(() => {
    setAntrean(worker.lihatAntrean().map((c) => `${c.id} · ${c.portion_g} g`));
    muatPerintah();
  }, [worker, muatPerintah]);

  async function muatAntrean() {
    setSibuk(true);
    try {
      const jumlah = await worker.isiDariDatabase(farmId);
      sinkron();
      setPesan({
        jenis: jumlah > 0 ? 'sukses' : 'info',
        teks:
          jumlah > 0
            ? `${jumlah} perintah berstatus queued dimuat ke antrean.`
            : 'Tidak ada perintah queued di database. Tambahkan contoh di bawah untuk mengisi antrean.',
      });
    } catch (e) {
      setPesan({ jenis: 'galat', teks: e instanceof Error ? e.message : String(e) });
    } finally {
      setSibuk(false);
    }
  }

  // Id feeder pada Supabase berupa UUID, jadi contoh dibangun dari data nyata.
  const contohNyata = (feeder ?? []).slice(0, 3).map((f, i) => ({
    feeder_id: f.id,
    pond_id: f.pond_id,
    portion_g: [250, 220, 280][i] ?? 250,
    sumber: (i === 2 ? 'manual' : 'jadwal') as 'jadwal' | 'manual',
    kolam: kolam?.find((k) => k.id === f.pond_id)?.nama ?? f.pond_id,
  }));

  async function tambahContoh() {
    setSibuk(true);
    try {
      if (contohNyata.length === 0) {
        setPesan({ jenis: 'galat', teks: 'Belum ada feeder. Tambahkan kolam dan feeder terlebih dahulu.' });
        return;
      }
      for (const c of contohNyata) {
        await repo.enqueueCommand({
          farm_id: farmId,
          feeder_id: c.feeder_id,
          pond_id: c.pond_id,
          portion_g: c.portion_g,
          sumber: c.sumber,
        });
      }
      await worker.isiDariDatabase(farmId);
      sinkron();
      setPesan({ jenis: 'sukses', teks: `${contohNyata.length} perintah contoh masuk ke antrean.` });
    } catch (e) {
      setPesan({ jenis: 'galat', teks: e instanceof Error ? e.message : String(e) });
    } finally {
      setSibuk(false);
    }
  }

  async function tambahManual(feederId: string, gram: number) {
    const f = feeder?.find((x) => x.id === feederId);
    if (!f) return;
    setSibuk(true);
    try {
      const baru = await repo.enqueueCommand({
        farm_id: farmId,
        feeder_id: f.id,
        pond_id: f.pond_id,
        portion_g: gram,
        sumber: 'manual',
      });
      worker.masukkan(baru);
      sinkron();
      setPesan({ jenis: 'sukses', teks: `${baru.id} (${gram} g) masuk ke belakang antrean.` });
    } catch (e) {
      setPesan({ jenis: 'galat', teks: e instanceof Error ? e.message : String(e) });
    } finally {
      setSibuk(false);
    }
  }

  async function proses(semua: boolean) {
    if (worker.lihatAntrean().length === 0) {
      await worker.isiDariDatabase(farmId);
    }
    setSibuk(true);
    try {
      if (semua) {
        const hasil = await worker.jalankanSemua(10);
        const lulus = hasil.filter((h) => h.status === 'done').length;
        setPesan({
          jenis: lulus === hasil.length ? 'sukses' : 'info',
          teks: `${hasil.length} perintah diproses: ${lulus} selesai, ${hasil.length - lulus} gagal.`,
        });
      } else {
        const hasil = await worker.jalankanSatu();
        if (!hasil) {
          setPesan({ jenis: 'info', teks: 'Antrean kosong. Muat dari database atau tambahkan contoh.' });
        } else {
          setPesan({
            jenis: hasil.status === 'done' ? 'sukses' : 'galat',
            teks: `${hasil.perintah.id} ${hasil.status} pada percobaan ke-${hasil.percobaan}.`,
          });
        }
      }
      sinkron();
    } catch (e) {
      setPesan({ jenis: 'galat', teks: e instanceof Error ? e.message : String(e) });
    } finally {
      setSibuk(false);
    }
  }

  const kolamDari = (id: string) => kolam?.find((k) => k.id === id)?.nama ?? id;

  return (
    <>
      <KepalaHalaman
        judul="Queue — antrean perintah pakan"
        kode="Q"
        ringkas="Perintah dari jadwal dan tombol manual masuk antrean FIFO. Worker mengirim satu perintah, menunggu status done atau failed, baru mengambil berikutnya."
        aksi={
          <>
            <Link to="/lab/docs#queue" className="btn">
              Dokumentasi
            </Link>
            <Link to="/lab/testing" className="btn btn-utama">
              Uji skenario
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
        <Panel judul="Aturan worker" keterangan="Tampil agar dapat dicatat ke naskah.">
          <div className="grid grid-cols-2 gap-2">
            <Nilai label="Timeout" nilai={KONFIGURASI_WORKER.timeoutMs / 1000} satuan="s" />
            <Nilai label="Retry" nilai={KONFIGURASI_WORKER.maxRetry} satuan="×" />
            <Nilai label="Total percobaan" nilai={KONFIGURASI_WORKER.maxRetry + 1} satuan="kali" />
            <Nilai label="Jeda antar" nilai={KONFIGURASI_WORKER.jedaMs} satuan="ms" />
          </div>
        </Panel>
        <Panel judul="Antrean saat ini" keterangan="Belum diproses worker.">
          <Nilai label="Panjang antrean" nilai={antrean.length} satuan="perintah" />
          <p className="mt-1.5 text-[11.5px] leading-snug text-muted-foreground">
            {antrean[0] ?? 'Antrean kosong — muat dari database untuk mengisi.'}
          </p>
        </Panel>
        <Panel judul="Antrean kosong?" keterangan="Urutan tetap FIFO.">
          <Kosong
            judul={antrean.length === 0 ? 'Tidak ada perintah menunggu' : 'Antrean terisi'}
            langkah={
              antrean.length === 0
                ? 'Tekan "Muat dari database" atau "Tambah 3 contoh" untuk mengisi antrean dari tabel device_commands.'
                : 'Tekan "Proses satu" untuk menjalankan perintah terdepan, atau "Proses semua" untuk menghabiskan antrean.'
            }
          />
        </Panel>
        <Panel judul="Status tulis" keterangan="Dijaga policy RLS.">
          <p className="text-[12.5px] leading-relaxed">
            Peran aktif: <span className="chip">{sesi?.peran ?? 'belum masuk'}</span>
          </p>
          <p className="mt-1 text-[11.5px] text-muted-foreground">
            {sesi?.peran === 'viewer'
              ? 'Viewer hanya boleh membaca; enqueue dan perubahan status akan ditolak RLS.'
              : 'Operator dan admin boleh menulis device_commands serta feed_transactions.'}
          </p>
        </Panel>
      </div>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid gap-3">
          <Panel
            judul="Kendali antrean"
            keterangan="Setiap aksi memakai tabel device_commands yang sama dengan perangkat."
            aksi={
              <>
                <button type="button" className="btn" disabled={sibuk} onClick={() => void muatAntrean()}>
                  Muat dari database
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={sibuk || (feeder ?? []).length === 0}
                  onClick={() => void tambahContoh()}
                >
                  Tambah 3 contoh
                </button>
                <button type="button" className="btn btn-utama" disabled={sibuk} onClick={() => void proses(false)}>
                  Proses satu
                </button>
                <button type="button" className="btn" disabled={sibuk} onClick={() => void proses(true)}>
                  Proses semua
                </button>
              </>
            }
          >
            {antrean.length === 0 ? (
              <Kosong
                judul="Antrean kosong"
                langkah="Isi dulu: tekan Muat dari database (mengambil status queued) atau Tambah 3 contoh untuk membuat tiga perintah baru pada kolam berbeda."
              />
            ) : (
              <QueueViz items={antrean} aktif={sibuk ? 0 : null} />
            )}

            <div className="mt-3 flex flex-wrap items-end gap-2 border-t border-border pt-3">
              <label>
                <span className="label mb-1 block">Tambah manual</span>
                <select className="input w-48" id="pilih-feeder" defaultValue={feeder?.[0]?.id ?? ''}>
                  {(feeder ?? []).map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.nama} · {kolamDari(f.pond_id)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span className="label mb-1 block">Takaran (g)</span>
                <input className="input w-24" type="number" id="input-gram" defaultValue={250} min={10} step={10} />
              </label>
              <button
                type="button"
                className="btn"
                disabled={sibuk || !feeder?.length}
                onClick={() => {
                  const sel = document.getElementById('pilih-feeder') as HTMLSelectElement | null;
                  const gram = document.getElementById('input-gram') as HTMLInputElement | null;
                  void tambahManual(sel?.value ?? '', Number(gram?.value ?? 250));
                }}
              >
                enqueue
              </button>
              <p className="w-full max-w-xs text-[11.5px] leading-snug text-muted-foreground">
                Tombol manual membuat baris <code className="font-mono">device_commands</code> dengan
                status queued dan sumber manual.
              </p>
            </div>

            <CatatanKompleksitas>
              enqueue & dequeue: <strong className="text-foreground">O(1)</strong> (dequeue O(1)
              amortisasi karena array dipadatkan berkala) · front O(1) · display O(n). Antrean
              menjamin keadilan antarkolam, tetapi satu perintah yang gagal menahan perintah di
              belakangnya sampai batas timeout dan retry habis.
            </CatatanKompleksitas>
          </Panel>

          <Panel judul="Log worker" keterangan={`${log.length} kejadian, terbaru di atas.`}>
            <DaftarLangkah langkah={log} />
          </Panel>
        </div>

        <Panel judul="Tabel device_commands" keterangan="30 baris terakhir, semua status.">
          {!perintah || perintah.length === 0 ? (
            <Kosong
              judul="Belum ada perintah tercatat"
              langkah="Tekan Tambah 3 contoh untuk membuat baris pertama pada tabel ini."
            />
          ) : (
            <div className="max-h-[520px] overflow-auto">
              <table className="tabel">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Kolam</th>
                    <th className="text-right">Gram</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {perintah.map((c: DeviceCommand) => (
                    <tr key={c.id}>
                      <td className="font-mono text-[11.5px]">{c.id}</td>
                      <td>{kolamDari(c.pond_id)}</td>
                      <td className="text-right font-mono">{c.portion_g}</td>
                      <td>
                        <StatusChip status={c.status} />
                        {c.attempts > 1 && (
                          <span className="ml-1 font-mono text-[10px] text-muted-foreground">{c.attempts}×</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}
