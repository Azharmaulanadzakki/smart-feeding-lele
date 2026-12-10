import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../lib/auth';
import { repo } from '../../lib/db';
import { useAsyncData } from '../../lib/useAsyncData';
import { formatGram } from '../../lib/format';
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
import {
  recursiveCount,
  recursiveDepth,
  recursiveTotalTrace,
  totalPerAnak,
  type SimpulPakan,
} from './Recursive';
import { RecursiveViz } from './RecursiveViz';
import { bangunPohonPakan } from './examples';

function jam(): string {
  return new Date().toLocaleTimeString('id-ID', { hour12: false });
}

export function RecursivePage() {
  const { sesi } = useAuth();
  const farmId = sesi?.farm_id ?? 'FARM-1';

  const [log, setLog] = useState<Langkah[]>([]);
  const [hasil, setHasil] = useState<ReturnType<typeof recursiveTotalTrace> | null>(null);
  const [hitung, setHitung] = useState<Record<string, number> | null>(null);
  const [pesan, setPesan] = useState<string | null>(null);

  const { data: farms } = useAsyncData(() => repo.listFarms(), []);
  const { data: areas } = useAsyncData(() => repo.listAreas(farmId), [farmId]);
  const { data: ponds } = useAsyncData(() => repo.listPonds(farmId), [farmId]);
  const { data: transaksi } = useAsyncData(() => repo.listTransactions(farmId, 500), [farmId]);

  const pohon: SimpulPakan | null = useMemo(() => {
    const farm = farms?.find((f) => f.id === farmId) ?? farms?.[0];
    if (!farm || !areas || !ponds || !transaksi) return null;
    return bangunPohonPakan(farm, areas, ponds, transaksi);
  }, [farms, areas, ponds, transaksi, farmId]);

  function catat(operasi: string, keterangan: string) {
    setLog((l) => [{ no: l.length + 1, operasi, keterangan, waktu: jam() }, ...l]);
  }

  function jalankanTotal() {
    if (!pohon) return;
    const h = recursiveTotalTrace(pohon);
    setHasil(h);
    catat(
      'recursiveTotal',
      `total ${formatGram(h.total)} dari ${h.jejak.length} pemanggilan; kedalaman maks ${h.kedalamanMaks}`,
    );
    setPesan(null);
  }

  function jalankanHitung() {
    if (!pohon) return;
    const h = recursiveCount(pohon);
    setHitung(h);
    catat('recursiveCount', `farm=${h['farm']} area=${h['area']} kolam=${h['pond']} feeder=${h['feeder']}`);
    setPesan(null);
  }

  const rincian = pohon ? totalPerAnak(pohon) : [];
  const kedalaman = pohon ? recursiveDepth(pohon) : 0;
  const totalAkar = hasil?.total ?? 0;

  return (
    <>
      <KepalaHalaman
        judul="Rekursif — total penggunaan pakan"
        kode="R"
        ringkas="Kasus dasar adalah kolam (mengembalikan pakan tercatat); kasus rekursif menjumlahkan total seluruh anak. Pohon pemanggilan dan kedalamannya ditampilkan."
        aksi={
          <>
            <Link to="/lab/docs#recursion" className="btn">
              Dokumentasi
            </Link>
            <button type="button" className="btn btn-utama" disabled={!pohon} onClick={jalankanTotal}>
              Hitung total
            </button>
            <button type="button" className="btn" disabled={!pohon} onClick={jalankanHitung}>
              Hitung jumlah node
            </button>
          </>
        }
      />

      {pesan && (
        <div className="mb-3">
          <Pesan jenis="galat">{pesan}</Pesan>
        </div>
      )}

      <div className="mb-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Panel judul="Total peternakan" keterangan="T(n) pada simpul akar.">
          <Nilai label="Pakan tercatat" nilai={hasil ? formatGram(hasil.total) : '—'} />
        </Panel>
        <Panel judul="Kedalaman" keterangan="Simpul akar bernilai 1.">
          <Nilai label="Tinggi pohon" nilai={kedalaman} satuan="tingkat" />
        </Panel>
        <Panel judul="Pemanggilan" keterangan="Satu baris per pemanggilan fungsi.">
          <Nilai label="Jumlah" nilai={hasil?.jejak.length ?? '—'} satuan="kali" />
        </Panel>
        <Panel judul="Jumlah node" keterangan="recursiveCount per tipe.">
          {hitung ? (
            <div className="font-mono text-[12px] leading-relaxed">
              farm {hitung['farm']} · area {hitung['area']} · kolam {hitung['pond']} · feeder{' '}
              {hitung['feeder']}
            </div>
          ) : (
            <p className="text-[12px] text-muted-foreground">Tekan "Hitung jumlah node".</p>
          )}
        </Panel>
      </div>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid gap-3">
          <Panel judul="Pohon pemanggilan" keterangan="Urutan penyelesaian, menjorok sesuai kedalaman.">
            {!pohon ? (
              <Kosong
                judul="Data hierarki belum termuat"
                langkah="Pastikan sudah masuk (peran apa pun boleh membaca) lalu muat ulang halaman ini."
              />
            ) : hasil ? (
              <RecursiveViz jejak={hasil.jejak} kedalamanMaks={hasil.kedalamanMaks} total={hasil.total} />
            ) : (
              <Kosong
                judul="Rekursi belum dijalankan"
                langkah="Tekan Hitung total di kanan atas. Setiap pemanggilan akan muncul sebagai satu baris beserta kedalaman dan nilainya."
              />
            )}
          </Panel>

          <Panel judul="Rincian per area" keterangan="Total tiap anak langsung dari akar.">
            {rincian.length === 0 ? (
              <Kosong judul="Belum ada area" langkah="Tambahkan area dan kolam pada data peternakan." />
            ) : (
              <table className="tabel">
                <thead>
                  <tr>
                    <th>Simpul</th>
                    <th>Tipe</th>
                    <th className="text-right">Total pakan</th>
                    <th className="text-right">Porsi</th>
                  </tr>
                </thead>
                <tbody>
                  {rincian.map(({ anak, total }) => {
                    const porsi = totalAkar > 0 ? (total / totalAkar) * 100 : 0;
                    return (
                      <tr key={anak.id}>
                        <td>{anak.nama}</td>
                        <td className="font-mono text-[11px] text-muted-foreground">{anak.tipe}</td>
                        <td className="text-right font-mono">{formatGram(total)}</td>
                        <td className="text-right font-mono text-muted-foreground">{porsi.toFixed(1)}%</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={2}>Total peternakan</td>
                    <td className="text-right font-mono">
                      {formatGram(hasil?.total ?? 0)}
                    </td>
                    <td className="text-right font-mono">100%</td>
                  </tr>
                </tfoot>
              </table>
            )}
          </Panel>

          <Panel judul="Log langkah" keterangan="Satu baris per pemanggilan fungsi rekursif.">
            <DaftarLangkah langkah={log} />
          </Panel>
        </div>

        <div className="grid gap-3">
          <Panel judul="Pakan per kolam" keterangan="Nilai u(n) yang menjadi kasus dasar.">
            {!pohon || rincian.length === 0 ? (
              <Kosong judul="Belum ada kolam" langkah="Isi data kolam terlebih dahulu." />
            ) : (
              <table className="tabel">
                <thead>
                  <tr>
                    <th>Kolam</th>
                    <th className="text-right">Pakan</th>
                  </tr>
                </thead>
                <tbody>
                  {rincian.flatMap(({ anak }) =>
                    anak.children.map((kolam) => (
                      <tr key={kolam.id}>
                        <td>{kolam.nama}</td>
                        <td className="text-right font-mono">{formatGram(kolam.pakan_g)}</td>
                      </tr>
                    )),
                  )}
                </tbody>
              </table>
            )}
            <CatatanKompleksitas>
              Waktu <strong className="text-foreground">O(n)</strong> untuk n simpul karena setiap simpul
              dikunjungi sekali · ruang <strong className="text-foreground">O(h)</strong> untuk kedalaman h.
              Penjumlahan yang sama bisa dilakukan agregasi SQL; rekursi dipilih karena mengikuti
              bentuk hierarki, bukan karena satu-satunya cara.
            </CatatanKompleksitas>
          </Panel>
        </div>
      </div>
    </>
  );
}
