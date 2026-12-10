import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../lib/auth';
import { repo } from '../../lib/db';
import { configHistory, ringkasKonfigurasi, useConfigHistory } from '../../lib/configHistory';
import type { KonfigurasiJadwal } from '../../lib/configHistory';
import { CatatanKompleksitas, DaftarLangkah, KepalaHalaman, Kosong, Panel, Pesan } from '../../components/ui';
import type { Langkah } from '../../components/ui';
import { StackViz } from './StackViz';
import { contohKonfigurasi } from './examples';
import { StackPenuhError } from './Stack';

function jamSekarang(): string {
  return new Date().toLocaleTimeString('id-ID', { hour12: false });
}

export function StackPage() {
  const isi = useConfigHistory();
  const { sesi } = useAuth();
  const [log, setLog] = useState<Langkah[]>([]);
  const [sorot, setSorot] = useState<number | null>(null);
  const [pesan, setPesan] = useState<{ jenis: 'galat' | 'info' | 'sukses'; teks: string } | null>(null);
  const [batas, setBatas] = useState<number>(configHistory.batas);
  const [pilihan, setPilihan] = useState<string>(contohKonfigurasi[0]?.scheduleId ?? '');

  const label = useMemo(() => isi.map(ringkasKonfigurasi), [isi]);
  const contohTerpilih = contohKonfigurasi.find((k) => k.scheduleId === pilihan) ?? contohKonfigurasi[0];

  function catat(operasi: string, keterangan: string) {
    setLog((l) => [
      { no: l.length + 1, operasi, keterangan, waktu: jamSekarang() },
      ...l,
    ]);
  }

  function lakukanPush(k: KonfigurasiJadwal) {
    try {
      configHistory.push(k);
      setSorot(0);
      setPesan({ jenis: 'sukses', teks: `Snapshot ${ringkasKonfigurasi(k)} masuk ke puncak stack.` });
      catat('push', `menyimpan ${ringkasKonfigurasi(k)}; ukuran ${configHistory.ukuran}/${configHistory.batas}`);
      // Snapshot juga dicatat ke tabel config_history (best effort, butuh sesi).
      if (sesi) {
        void repo
          .insertConfigSnapshot({
            farm_id: sesi.farm_id,
            user_id: sesi.id,
            label: ringkasKonfigurasi(k),
            snapshot: k,
          })
          .catch(() => undefined);
      }
    } catch (e) {
      if (e instanceof StackPenuhError) {
        setPesan({ jenis: 'galat', teks: e.message });
        catat('push', `ditolak: ${e.message}`);
      } else {
        throw e;
      }
    }
  }

  function lakukanPop() {
    const keluar = configHistory.pop();
    setSorot(0);
    if (!keluar) {
      setPesan({ jenis: 'info', teks: 'Stack kosong; tidak ada yang bisa di-pop.' });
      catat('pop', 'stack kosong, tidak ada perubahan');
      return;
    }
    setPesan({
      jenis: 'info',
      teks: `Snapshot ${ringkasKonfigurasi(keluar)} keluar dari stack. Perubahan database TIDAK dibatalkan — pakai tombol undo untuk memulihkan.`,
    });
    catat('pop', `mengeluarkan ${ringkasKonfigurasi(keluar)}; ukuran ${configHistory.ukuran}`);
  }

  function lakukanPeek() {
    const atas = configHistory.peek();
    if (!atas) {
      setPesan({ jenis: 'info', teks: 'Stack kosong.' });
      catat('peek', 'stack kosong');
      return;
    }
    setSorot(0);
    setPesan({ jenis: 'info', teks: `Puncak stack: ${ringkasKonfigurasi(atas)}.` });
    catat('peek', `membaca puncak ${ringkasKonfigurasi(atas)} tanpa mengubah isi`);
  }

  function lakukanDisplay() {
    if (isi.length === 0) {
      catat('display', 'stack kosong');
      setPesan({ jenis: 'info', teks: 'Stack kosong.' });
      return;
    }
    catat('display', `puncak→dasar: ${label.join(' | ')}`);
    setPesan({ jenis: 'info', teks: `Isi stack (puncak lebih dulu): ${label.join(' · ')}` });
  }

  async function lakukanUndo() {
    const atas = configHistory.peek();
    if (!atas) {
      setPesan({ jenis: 'galat', teks: 'Tidak ada snapshot untuk di-undo.' });
      catat('undo', 'gagal: stack kosong');
      return;
    }
    const keluar = configHistory.pop();
    if (!keluar) return;
    try {
      // Pemulihan ditulis eksplisit: pop hanya mengeluarkan elemen.
      await repo.updateSchedule(keluar.scheduleId, {
        waktu: keluar.waktu,
        takaran_g: keluar.takaran_g,
        aktif: keluar.aktif,
      });
      setSorot(0);
      setPesan({
        jenis: 'sukses',
        teks: `Undo berhasil: ${keluar.scheduleId} dikembalikan ke ${keluar.waktu} · ${keluar.takaran_g} g.`,
      });
      catat('undo', `pop + update schedules ${keluar.scheduleId} → ${keluar.waktu}/${keluar.takaran_g} g`);
    } catch (e) {
      // Bila database menolak, snapshot dikembalikan ke stack agar tidak hilang.
      configHistory.push(keluar);
      const teks = e instanceof Error ? e.message : String(e);
      setPesan({ jenis: 'galat', teks: `Undo gagal, snapshot dikembalikan ke stack. ${teks}` });
      catat('undo', `gagal: ${teks}`);
    }
  }

  function terapkanBatas() {
    try {
      const dibuang = configHistory.setMaxSize(batas);
      setPesan({
        jenis: dibuang > 0 ? 'info' : 'sukses',
        teks:
          dibuang > 0
            ? `Batas diubah menjadi ${batas}; ${dibuang} snapshot terdalam dibuang.`
            : `Batas kedalaman diubah menjadi ${batas}.`,
      });
      catat('setMaxSize', `batas=${batas}, dibuang=${dibuang}`);
    } catch (e) {
      setPesan({ jenis: 'galat', teks: e instanceof Error ? e.message : String(e) });
    }
  }

  return (
    <>
      <KepalaHalaman
        judul="Stack — riwayat konfigurasi"
        kode="S"
        ringkas="Menyimpan salinan konfigurasi jadwal sebelum diubah. Undo melakukan pop lalu menerapkan snapshot ke database secara eksplisit."
        aksi={
          <>
            <Link to="/lab/docs#stack" className="btn">
              Dokumentasi
            </Link>
            <Link to="/schedules" className="btn btn-utama">
              Ubah jadwal
            </Link>
          </>
        }
      />

      {pesan && (
        <div className="mb-3">
          <Pesan jenis={pesan.jenis}>{pesan.teks}</Pesan>
        </div>
      )}

      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="grid gap-3">
          <Panel
            judul="Operasi"
            keterangan="Setiap tombol menjalankan satu operasi dan mencatat langkahnya."
            aksi={
              <button type="button" className="btn btn-warn" onClick={() => configHistory.clear()}>
                Kosongkan
              </button>
            }
          >
            <div className="flex flex-wrap items-end gap-2">
              <label className="min-w-[240px] flex-1">
                <span className="label mb-1 block">Contoh snapshot konfigurasi</span>
                <select
                  className="input"
                  value={pilihan}
                  onChange={(e) => setPilihan(e.target.value)}
                >
                  {contohKonfigurasi.map((k, i) => (
                    <option key={`${k.scheduleId}-${i}`} value={k.scheduleId}>
                      {ringkasKonfigurasi(k)} — {k.diubahPada.slice(0, 10)}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className="btn btn-utama"
                disabled={!contohTerpilih}
                onClick={() => contohTerpilih && lakukanPush(contohTerpilih)}
              >
                push
              </button>
              <button type="button" className="btn" onClick={lakukanPop}>
                pop
              </button>
              <button type="button" className="btn" onClick={lakukanPeek}>
                peek
              </button>
              <button type="button" className="btn" onClick={lakukanDisplay}>
                display
              </button>
              <button type="button" className="btn btn-warn" onClick={() => void lakukanUndo()}>
                undo ke database
              </button>
            </div>

            <div className="mt-3 flex flex-wrap items-end gap-2 border-t border-border pt-3">
              <label>
                <span className="label mb-1 block">Batas kedalaman (maxSize)</span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  className="input w-24"
                  value={batas}
                  onChange={(e) => setBatas(Number(e.target.value))}
                />
              </label>
              <button type="button" className="btn" onClick={terapkanBatas}>
                Terapkan batas
              </button>
              <p className="w-full max-w-sm text-[11.5px] leading-snug text-muted-foreground">
                Bila batas diperkecil, snapshot terdalam dibuang lebih dulu. Saat penuh, push
                ditolak dengan pesan galat, bukan menimpa diam-diam.
              </p>
            </div>

            <CatatanKompleksitas>
              push, pop, peek: <strong className="text-foreground">O(1)</strong> · display: O(n) karena
              menyalin seluruh isi. Ruang O(n) untuk n snapshot. Perhatikan: <em>pop tidak
              membatalkan perubahan</em>; hanya tombol undo yang menulis ke tabel schedules.
            </CatatanKompleksitas>
          </Panel>

          <Panel judul="Log langkah" keterangan={`${log.length} operasi tercatat, terbaru di atas.`}>
            <DaftarLangkah langkah={log} />
          </Panel>
        </div>

        <div className="grid gap-3">
          <Panel judul="Keadaan stack" keterangan="Puncak di atas; angka di kiri adalah indeks.">
            {isi.length === 0 ? (
              <Kosong
                judul="Stack masih kosong"
                langkah="Pilih contoh snapshot lalu tekan push, atau ubah jadwal di halaman Jadwal — setiap penyimpanan mendorong snapshot lama ke sini."
              />
            ) : (
              <StackViz items={label} maxSize={configHistory.batas} sorot={sorot} />
            )}
          </Panel>

          <Panel judul="Hubungan dengan tabel config_history" keterangan="Snapshot ikut dicatat ke database.">
            <p className="text-[12.5px] leading-relaxed">
              Setiap push juga menulis baris ke <code className="font-mono text-[11.5px]">config_history</code>{' '}
              (kolom <code className="font-mono text-[11.5px]">snapshot jsonb</code>). Stack di memori
              adalah lapisan kerja; tabel itulah yang bertahan antarsesi. Pada mode demo, penulisan
              dibatasi peran <span className="chip">operator</span> ke atas.
            </p>
            <p className="mt-2 text-[11.5px] text-muted-foreground">
              Jumlah snapshot tersimpan di peramban: {isi.length}. Batas: {configHistory.batas}.
            </p>
          </Panel>
        </div>
      </div>
    </>
  );
}
