import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../lib/auth';
import { repo } from '../../lib/db';
import { formatGram, formatWaktu } from '../../lib/format';
import type {
  AgregatPeternakan,
  FarmMember,
  Feeder,
  JadwalLengkap,
  Peran,
  Pond,
  Schedule,
} from '../../lib/types';
import {
  CatatanKompleksitas,
  KepalaHalaman,
  Kosong,
  Nilai,
  Panel,
  Pesan,
} from '../../components/ui';
import { DatabaseViz } from './DatabaseViz';
import { MATRIKS_AKSES } from './Database';

const PERAN: Peran[] = ['admin', 'operator', 'viewer'];

const KETERANGAN_PERAN: Record<Peran, string> = {
  admin: 'Semua operasi, termasuk menghapus jadwal dan mengelola anggota.',
  operator: 'Membaca semua data, menulis jadwal, stok, transaksi, dan perintah.',
  viewer: 'Hanya membaca. Setiap penulisan ditolak policy RLS.',
};

export function DatabasePage() {
  const { sesi, segarkan } = useAuth();
  const farmId = sesi?.farm_id ?? 'FARM-1';

  const [jadwal, setJadwal] = useState<Schedule[]>([]);
  const [gabungan, setGabungan] = useState<JadwalLengkap[]>([]);
  const [agregat, setAgregat] = useState<AgregatPeternakan | null>(null);
  const [anggota, setAnggota] = useState<FarmMember[]>([]);
  const [pesan, setPesan] = useState<{ jenis: 'galat' | 'sukses' | 'info'; teks: string } | null>(null);
  const [galatRls, setGalatRls] = useState<string | null>(null);
  const [memuat, setMemuat] = useState(true);

  const [kolam, setKolam] = useState<Pond[]>([]);
  const [feeder, setFeeder] = useState<Feeder[]>([]);
  const [kolamBaru, setKolamBaru] = useState('');
  const [waktuBaru, setWaktuBaru] = useState('19:00');
  const [takaranBaru, setTakaranBaru] = useState(250);

  const muat = useCallback(async () => {
    setMemuat(true);
    try {
      const [s, r, a, m, k, f] = await Promise.all([
        repo.listSchedules(farmId),
        repo.relationalQuery(farmId),
        repo.farmAggregate(farmId),
        repo.listMembers(farmId),
        repo.listPonds(farmId),
        repo.listFeeders(farmId),
      ]);
      setJadwal(s);
      setGabungan(r);
      setAgregat(a);
      setAnggota(m);
      setKolam(k);
      setFeeder(f);
      setKolamBaru((lama) => lama || k.find((x) => f.some((y) => y.pond_id === x.id))?.id || '');
    } catch (e) {
      setPesan({ jenis: 'galat', teks: e instanceof Error ? e.message : String(e) });
    } finally {
      setMemuat(false);
    }
  }, [farmId]);

  useEffect(() => {
    void muat();
  }, [muat]);

  /** Jalankan operasi tulis dan tampilkan error RLS apa adanya. */
  async function jalankan(aksi: () => Promise<unknown>, label: string, sukses: string) {
    setGalatRls(null);
    try {
      await aksi();
      setPesan({ jenis: 'sukses', teks: `${label}: ${sukses}` });
      await muat();
    } catch (e) {
      const teks = e instanceof Error ? e.message : String(e);
      setPesan({ jenis: 'galat', teks: `${label} ditolak. ${teks}` });
      setGalatRls(teks);
    }
  }

  async function gantiPeran(peran: Peran) {
    if (!repo.gantiPeran) {
      setPesan({
        jenis: 'info',
        teks: 'Pengalihan peran hanya tersedia pada mode demo. Pada Supabase, peran ditentukan baris farm_members.',
      });
      return;
    }
    await repo.gantiPeran(peran);
    await segarkan();
    setPesan({ jenis: 'info', teks: `Peran aktif sekarang: ${peran}. ${KETERANGAN_PERAN[peran]}` });
    await muat();
  }

  // Feeder diambil dari data nyata (id berupa UUID pada Supabase).
  const feederUntukKolam = (pondId: string) => feeder.find((f) => f.pond_id === pondId);
  const kolamTerpasang = kolam.filter((k) => feeder.some((f) => f.pond_id === k.id));

  return (
    <>
      <KepalaHalaman
        judul="Database multi-pengguna"
        kode="D"
        ringkas="CRUD penuh, satu relational query (jadwal + kolam + feeder), dan satu agregasi per peternakan. Hak akses dijaga Row Level Security berdasarkan tabel farm_members."
        aksi={
          <>
            <Link to="/lab/docs#database" className="btn">
              Dokumentasi
            </Link>
            {repo.mode === 'demo' && (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  void repo.resetDemo().then(() => {
                    setPesan({ jenis: 'info', teks: 'Data demo dikembalikan ke kondisi awal.' });
                    void muat();
                  });
                }}
              >
                Reset data demo
              </button>
            )}
          </>
        }
      />

      {pesan && (
        <div className="mb-3">
          <Pesan jenis={pesan.jenis}>{pesan.teks}</Pesan>
        </div>
      )}

      {galatRls && (
        <div className="mb-3 border border-warn bg-warn-soft px-2.5 py-2">
          <div className="label text-warn">Error RLS diterima dari database</div>
          <pre className="mt-1 overflow-x-auto whitespace-pre-wrap font-mono text-[11.5px] text-warn">
            {galatRls}
          </pre>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Ini perilaku yang diharapkan: penolakan terjadi di server, bukan disembunyikan di
            antarmuka.
          </p>
        </div>
      )}

      <div className="mb-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Panel judul="Sesi" keterangan="Peran menentukan hasil setiap operasi.">
          <Nilai label="Pengguna" nilai={sesi?.email ?? '—'} />
          <p className="mt-1 text-[11px] text-muted-foreground">
            peran: <span className="chip">{sesi?.peran ?? '—'}</span>
          </p>
        </Panel>
        <Panel judul="Total pakan" keterangan="Agregasi per peternakan.">
          <Nilai label="Tercatat" nilai={agregat ? formatGram(agregat.total_pakan_g) : '—'} />
        </Panel>
        <Panel judul="Rata galat" keterangan="Persamaan (2) pada seluruh transaksi.">
          <Nilai label="Galat" nilai={agregat ? agregat.rata_galat_persen : '—'} satuan="%" />
        </Panel>
        <Panel judul="Jadwal aktif" keterangan="Baris dengan aktif = true.">
          <Nilai label="Jumlah" nilai={agregat?.jumlah_jadwal_aktif ?? '—'} />
        </Panel>
      </div>

      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_350px]">
        <div className="grid gap-3">
          <Panel
            judul="CRUD jadwal"
            keterangan={memuat ? 'Memuat…' : `${jadwal.length} baris pada tabel schedules.`}
            aksi={
              <button type="button" className="btn btn-kecil" onClick={() => void muat()}>
                Muat ulang
              </button>
            }
          >
            {jadwal.length === 0 ? (
              <Kosong
                judul="Tabel schedules kosong"
                langkah="Tambahkan jadwal lewat formulir di bawah tabel, atau jalankan seed pada supabase/schema.sql."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="tabel">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Waktu</th>
                      <th className="text-right">Takaran</th>
                      <th>Aktif</th>
                      <th className="text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {jadwal.map((s) => (
                      <tr key={s.id}>
                        <td className="font-mono text-[11.5px]">{s.id}</td>
                        <td className="font-mono">{s.waktu}</td>
                        <td className="text-right">
                          <input
                            className="input w-20 text-right"
                            type="number"
                            defaultValue={s.takaran_g}
                            min={10}
                            step={10}
                            id={`takaran-${s.id}`}
                          />
                        </td>
                        <td>
                          <input
                            type="checkbox"
                            defaultChecked={s.aktif}
                            id={`aktif-${s.id}`}
                            aria-label={`Aktif ${s.id}`}
                          />
                        </td>
                        <td className="text-right">
                          <div className="flex justify-end gap-1">
                            <button
                              type="button"
                              className="btn btn-kecil"
                              onClick={() => {
                                const gram = (document.getElementById(`takaran-${s.id}`) as HTMLInputElement | null)
                                  ?.value;
                                const aktif = (document.getElementById(`aktif-${s.id}`) as HTMLInputElement | null)
                                  ?.checked;
                                void jalankan(
                                  () =>
                                    repo.updateSchedule(s.id, {
                                      takaran_g: Number(gram ?? s.takaran_g),
                                      aktif: Boolean(aktif),
                                    }),
                                  `update ${s.id}`,
                                  'tersimpan.',
                                );
                              }}
                            >
                              simpan
                            </button>
                            <button
                              type="button"
                              className="btn btn-kecil btn-warn"
                              onClick={() =>
                                void jalankan(() => repo.deleteSchedule(s.id), `delete ${s.id}`, 'terhapus.')
                              }
                            >
                              hapus
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="mt-3 flex flex-wrap items-end gap-2 border-t border-border pt-3">
              <label>
                <span className="label mb-1 block">Kolam</span>
                <select className="input w-36" value={kolamBaru} onChange={(e) => setKolamBaru(e.target.value)}>
                  {kolamTerpasang.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nama}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span className="label mb-1 block">Waktu</span>
                <input
                  className="input w-24"
                  type="time"
                  value={waktuBaru}
                  onChange={(e) => setWaktuBaru(e.target.value)}
                />
              </label>
              <label>
                <span className="label mb-1 block">Takaran (g)</span>
                <input
                  className="input w-24"
                  type="number"
                  min={10}
                  step={10}
                  value={takaranBaru}
                  onChange={(e) => setTakaranBaru(Number(e.target.value))}
                />
              </label>
              <button
                type="button"
                className="btn btn-utama"
                disabled={kolamTerpasang.length === 0}
                onClick={() =>
                  void jalankan(
                    () =>
                      repo.createSchedule({
                        farm_id: farmId,
                        pond_id: kolamBaru,
                        feeder_id: feederUntukKolam(kolamBaru)?.id ?? '',
                        waktu: waktuBaru,
                        takaran_g: takaranBaru,
                        aktif: true,
                      }),
                    'insert schedule',
                    `${waktuBaru} · ${takaranBaru} g ditambahkan.`,
                  )
                }
              >
                insert
              </button>
            </div>

            <CatatanKompleksitas>
              Tabel schedules memakai indeks pada (farm_id, waktu); RLS membatasi baris yang terlihat
              berdasarkan keanggotaan pada farm_members. Viewer tidak memiliki policy INSERT/UPDATE/
              DELETE sehingga operasi tulis gagal di server.
            </CatatanKompleksitas>
          </Panel>

          <Panel
            judul="Relational query"
            keterangan="schedules ⨝ ponds ⨝ areas ⨝ feeders — satu baris per jadwal."
          >
            {gabungan.length === 0 ? (
              <Kosong judul="Belum ada hasil" langkah="Tambahkan jadwal terlebih dahulu." />
            ) : (
              <div className="overflow-x-auto">
                <table className="tabel">
                  <thead>
                    <tr>
                      <th>Jadwal</th>
                      <th>Waktu</th>
                      <th>Kolam</th>
                      <th>Area</th>
                      <th>Feeder</th>
                      <th className="text-right">Gram</th>
                    </tr>
                  </thead>
                  <tbody>
                    {gabungan.map((r) => (
                      <tr key={r.schedule_id}>
                        <td className="font-mono text-[11.5px]">{r.schedule_id}</td>
                        <td className="font-mono">{r.waktu}</td>
                        <td>{r.pond_nama}</td>
                        <td className="text-muted-foreground">{r.area_nama}</td>
                        <td>
                          {r.feeder_nama}
                          <span className="block font-mono text-[10px] text-muted-foreground">{r.device_key}</span>
                        </td>
                        <td className="text-right font-mono">{r.takaran_g}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>

          <Panel judul="Struktur dan hak akses" keterangan="Relasi tabel dan ringkasan policy.">
            <DatabaseViz />
          </Panel>
        </div>

        <div className="grid gap-3">
          <Panel judul="Peran" keterangan={repo.mode === 'demo' ? 'Bisa dialihkan untuk uji RLS.' : 'Ditentukan farm_members.'}>
            <div className="grid gap-1.5">
              {PERAN.map((p) => (
                <button
                  key={p}
                  type="button"
                  className={`btn justify-between ${sesi?.peran === p ? 'btn-utama' : ''}`}
                  onClick={() => void gantiPeran(p)}
                >
                  <span>{p}</span>
                  <span className="font-mono text-[10px] opacity-80">
                    {MATRIKS_AKSES[p]['schedules'].join('/')}
                  </span>
                </button>
              ))}
            </div>
            <p className="mt-2 text-[11.5px] leading-snug text-muted-foreground">
              {sesi ? KETERANGAN_PERAN[sesi.peran] : 'Masuk terlebih dahulu di /login.'}
            </p>
          </Panel>

          <Panel judul="Uji penolakan RLS" keterangan="Setiap tombol sengaja melanggar policy.">
            <div className="grid gap-1.5">
              <button
                type="button"
                className="btn justify-start"
                onClick={() =>
                  void jalankan(
                    () =>
                      repo.createSchedule({
                        farm_id: farmId,
                        pond_id: kolamTerpasang[0]?.id ?? '',
                        feeder_id: feederUntukKolam(kolamTerpasang[0]?.id ?? '')?.id ?? '',
                        waktu: '23:45',
                        takaran_g: 100,
                        aktif: true,
                      }),
                    'insert schedules',
                    'berhasil (peran ini berhak).',
                  )
                }
              >
                coba insert schedules
              </button>
              <button
                type="button"
                className="btn justify-start"
                onClick={() =>
                  void jalankan(
                    () => repo.deleteSchedule(jadwal[0]?.id ?? 'SCH-001'),
                    'delete schedules',
                    'berhasil (peran ini berhak).',
                  )
                }
              >
                coba delete schedules
              </button>
              <button
                type="button"
                className="btn justify-start"
                onClick={() =>
                  void jalankan(
                    () => repo.updateFeedStock(feeder[0]?.id ?? '', 20),
                    'update feed_stock',
                    'jarak sensor diperbarui.',
                  )
                }
              >
                coba update feed_stock
              </button>
            </div>
            <p className="mt-2 text-[11px] leading-snug text-muted-foreground">
              Dengan peran viewer, ketiganya gagal dengan kode 42501. Dengan operator, hanya delete
              schedules yang gagal.
            </p>
          </Panel>

          <Panel judul="Anggota peternakan" keterangan="Tabel farm_members.">
            <table className="tabel">
              <thead>
                <tr>
                  <th>Email</th>
                  <th>Peran</th>
                </tr>
              </thead>
              <tbody>
                {anggota.map((m) => (
                  <tr key={m.id}>
                    <td className="font-mono text-[11px]">{m.email}</td>
                    <td>
                      <span className={`chip ${m.peran === 'admin' ? 'chip-aksen' : ''}`}>{m.peran}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>

          <Panel judul="Agregasi peternakan" keterangan="Satu query agregat.">
            {agregat ? (
              <dl className="grid grid-cols-2 gap-2">
                <div>
                  <dt className="label">Kolam</dt>
                  <dd className="font-mono text-[15px]">{agregat.jumlah_kolam}</dd>
                </div>
                <div>
                  <dt className="label">Feeder</dt>
                  <dd className="font-mono text-[15px]">{agregat.jumlah_feeder}</dd>
                </div>
                <div>
                  <dt className="label">Jadwal aktif</dt>
                  <dd className="font-mono text-[15px]">{agregat.jumlah_jadwal_aktif}</dd>
                </div>
                <div>
                  <dt className="label">Transaksi terakhir</dt>
                  <dd className="text-[12px]">
                    {agregat.transaksi_terakhir ? formatWaktu(agregat.transaksi_terakhir) : '—'}
                  </dd>
                </div>
              </dl>
            ) : (
              <Kosong judul="Belum dihitung" langkah="Muat ulang halaman setelah masuk." />
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
