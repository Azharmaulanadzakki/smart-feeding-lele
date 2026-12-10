import { simulasiPemberian } from './deviceSimulator';
import { portionErrorPct, scheduleDeltaS, stockPercent } from './formulas';
import { Stack } from '../ds/stack/Stack';
import { Queue } from '../ds/queue/Queue';
import { LinkedList } from '../ds/linkedlist/LinkedList';
import { recursiveTotal, type SimpulPakan } from '../ds/recursion/Recursive';
import { buatNode, FarmTree } from '../ds/tree/Tree';
import { buatGraf, sisiAwal, titikAwal } from '../ds/graph/examples';
import { boleh, peranPadaFarm } from '../ds/database/Database';
import type { Repo } from './db/repo';
import type { FarmMember, FeedTransaction } from './types';

/**
 * Definisi skenario pengujian untuk halaman /pengujian.
 *
 * Skenario perangkat (Tabel 3) memakai simulator deterministik; skenario struktur
 * data (Tabel 4) menjalankan kelas yang sama dengan halaman demo, sehingga hasil
 * pengujian benar-benar mencerminkan implementasi, bukan angka yang ditulis tetap.
 */

export type KelompokSkenario = 'Tabel 3' | 'Tabel 4';

export interface HasilJalan {
  lulus: boolean;
  aktual: string;
  metrik: Record<string, number>;
}

export interface DefinisiSkenario {
  id: string;
  kelompok: KelompokSkenario;
  nama: string;
  harapan: string;
  jalankan: (ulangan: number) => Promise<HasilJalan>;
}

export interface BarisHasil {
  id: string;
  kelompok: KelompokSkenario;
  nama: string;
  harapan: string;
  aktual: string;
  lulus: boolean;
  ulangan: number;
  metrik: Record<string, number>;
}

/** Toleransi yang dipakai sebagai batas lulus. Dinyatakan juga di halaman. */
export const TOLERANSI = {
  selisihJadwalS: 5,
  galatTakaranPersen: 3,
  galatPersediaanPersen: 0.01,
  delayS: 5,
} as const;

function maks(nilai: number[]): number {
  return nilai.length === 0 ? 0 : Math.max(...nilai);
}

function rata(nilai: number[]): number {
  return nilai.length === 0 ? 0 : nilai.reduce((a, b) => a + b, 0) / nilai.length;
}

function bulat(n: number, d = 2): number {
  const f = 10 ** d;
  return Math.round(n * f) / f;
}

const pohonUji: SimpulPakan = {
  id: 'FARM-1',
  nama: 'Tambak',
  tipe: 'farm',
  pakan_g: 0,
  children: [
    {
      id: 'AREA-U',
      nama: 'Area Utara',
      tipe: 'area',
      pakan_g: 0,
      children: [
        { id: 'POND-1', nama: 'Kolam A1', tipe: 'pond', pakan_g: 250, children: [] },
        { id: 'POND-2', nama: 'Kolam A2', tipe: 'pond', pakan_g: 220, children: [] },
      ],
    },
    {
      id: 'AREA-S',
      nama: 'Area Selatan',
      tipe: 'area',
      pakan_g: 0,
      children: [{ id: 'POND-4', nama: 'Kolam B1', tipe: 'pond', pakan_g: 280, children: [] }],
    },
  ],
};

export function buatSkenario(repo: Repo, farmId: string): DefinisiSkenario[] {
  return [
    // ------------------------------------------------------------- Tabel 3
    {
      id: 'T3-1',
      kelompok: 'Tabel 3',
      nama: 'Ketepatan waktu jadwal RTC',
      harapan: `Servo aktif pada waktu terjadwal, selisih ≤ ${TOLERANSI.selisihJadwalS} s`,
      jalankan: async (ulangan) => {
        const selisih: number[] = [];
        for (let i = 0; i < ulangan; i += 1) {
          const hasil = simulasiPemberian(250, { seed: 4000 + i });
          selisih.push(scheduleDeltaS(21600, 21600 + hasil.delay_s));
        }
        const tertinggi = maks(selisih);
        return {
          lulus: tertinggi <= TOLERANSI.selisihJadwalS,
          aktual: `selisih maksimum ${bulat(tertinggi, 1)} s dari ${ulangan} ulangan`,
          metrik: { selisih_jadwal_s: bulat(tertinggi, 2) },
        };
      },
    },
    {
      id: 'T3-2',
      kelompok: 'Tabel 3',
      nama: 'Buka–tutup servo',
      harapan: 'Katup terbuka dan menutup sesuai perintah (durasi > 0)',
      jalankan: async (ulangan) => {
        const durasi: number[] = [];
        for (let i = 0; i < ulangan; i += 1) {
          durasi.push(simulasiPemberian(250, { seed: 4100 + i }).durasi_servo_s);
        }
        const semuaTerbuka = durasi.every((d) => d > 0);
        return {
          lulus: semuaTerbuka,
          aktual: `durasi servo ${bulat(Math.min(...durasi), 2)}–${bulat(maks(durasi), 2)} s`,
          metrik: { durasi_servo_s: bulat(rata(durasi), 2) },
        };
      },
    },
    {
      id: 'T3-3',
      kelompok: 'Tabel 3',
      nama: 'Pembacaan load cell',
      harapan: 'Berat terbaca sesuai beban simulasi (±5%)',
      jalankan: async (ulangan) => {
        const galat: number[] = [];
        for (let i = 0; i < ulangan; i += 1) {
          const h = simulasiPemberian(250, { seed: 4200 + i });
          galat.push(portionErrorPct(h.measured_g, 250));
        }
        const tertinggi = maks(galat);
        return {
          lulus: tertinggi <= 5,
          aktual: `galat maksimum ${bulat(tertinggi, 2)}% terhadap 250 g`,
          metrik: { galat_load_cell_pct: bulat(tertinggi, 2) },
        };
      },
    },
    {
      id: 'T3-4',
      kelompok: 'Tabel 3',
      nama: 'Takaran pakan',
      harapan: `Galat takaran (Persamaan 2) ≤ ${TOLERANSI.galatTakaranPersen}%`,
      jalankan: async (ulangan) => {
        const galat: number[] = [];
        const delay: number[] = [];
        for (let i = 0; i < ulangan; i += 1) {
          const h = simulasiPemberian(250, { seed: 4300 + i });
          galat.push(h.error_pct);
          delay.push(h.delay_s);
        }
        const tertinggi = maks(galat);
        return {
          lulus: tertinggi <= TOLERANSI.galatTakaranPersen,
          aktual: `galat maksimum ${bulat(tertinggi, 2)}%, rata-rata ${bulat(rata(galat), 2)}%`,
          metrik: {
            galat_takaran_pct: bulat(tertinggi, 2),
            galat_takaran_rata_pct: bulat(rata(galat), 2),
            delay_s: bulat(rata(delay), 2),
          },
        };
      },
    },
    {
      id: 'T3-5',
      kelompok: 'Tabel 3',
      nama: 'Pembacaan persediaan',
      harapan: 'Persentase sesuai jarak simulasi (Persamaan 1)',
      jalankan: async (ulangan) => {
        const selisih: number[] = [];
        for (let i = 0; i < ulangan; i += 1) {
          const h = simulasiPemberian(250, { seed: 4400 + i });
          const manual = stockPercent(60, h.jarak_cm);
          selisih.push(Math.abs(manual - h.persen));
        }
        const tertinggi = maks(selisih);
        return {
          lulus: tertinggi <= TOLERANSI.galatPersediaanPersen,
          aktual: `selisih maksimum ${bulat(tertinggi, 4)} poin persen`,
          metrik: { galat_persediaan_pct: bulat(tertinggi, 4) },
        };
      },
    },
    {
      id: 'T3-6',
      kelompok: 'Tabel 3',
      nama: 'Pengiriman data ke aplikasi web',
      harapan: 'Data tiba dan tersimpan pada database',
      jalankan: async (ulangan) => {
        let berhasil = 0;
        let pesan = '';
        for (let i = 0; i < ulangan; i += 1) {
          try {
            const perintah = await repo.enqueueCommand({
              farm_id: farmId,
              feeder_id: 'FEED-1',
              pond_id: 'POND-1',
              portion_g: 250,
              sumber: 'manual',
            });
            await repo.setCommandStatus(perintah.id, 'sent');
            await repo.setCommandStatus(perintah.id, 'done');
            berhasil += 1;
          } catch (e) {
            pesan = e instanceof Error ? e.message : String(e);
          }
        }
        return {
          lulus: berhasil === ulangan,
          aktual:
            berhasil === ulangan
              ? `${berhasil}/${ulangan} perintah tersimpan dengan status done`
              : `${berhasil}/${ulangan} berhasil. ${pesan}`,
          metrik: { perintah_tersimpan: berhasil },
        };
      },
    },

    // ------------------------------------------------------------- Tabel 4
    {
      id: 'T4-1',
      kelompok: 'Tabel 4',
      nama: 'Stack — undo konfigurasi',
      harapan: 'Dua perubahan lalu satu undo: kembali ke versi sebelum perubahan terakhir',
      jalankan: async (ulangan) => {
        let lulus = 0;
        for (let i = 0; i < ulangan; i += 1) {
          const s = new Stack<{ waktu: string; takaran: number }>({ maxSize: 10 });
          s.push({ waktu: '06:00', takaran: 250 });
          s.push({ waktu: '07:00', takaran: 250 });
          const pulih = s.pop();
          if (pulih?.waktu === '07:00' && pulih.takaran === 250 && s.size === 1) lulus += 1;
        }
        return {
          lulus: lulus === ulangan,
          aktual: `${lulus}/${ulangan} ulangan mengembalikan 07:00 / 250 g`,
          metrik: { lulus: lulus },
        };
      },
    },
    {
      id: 'T4-2',
      kelompok: 'Tabel 4',
      nama: 'Queue — urutan tiga perintah',
      harapan: 'Tiga perintah kolam berbeda dilaksanakan sesuai urutan masuk',
      jalankan: async (ulangan) => {
        let lulus = 0;
        for (let i = 0; i < ulangan; i += 1) {
          const q = new Queue<string>();
          q.enqueue('A1');
          q.enqueue('A2');
          q.enqueue('B1');
          const urutan = [q.dequeue(), q.dequeue(), q.dequeue()];
          if (urutan.join(',') === 'A1,A2,B1') lulus += 1;
        }
        return {
          lulus: lulus === ulangan,
          aktual: `${lulus}/${ulangan} ulangan menghasilkan A1 → A2 → B1`,
          metrik: { lulus: lulus },
        };
      },
    },
    {
      id: 'T4-3',
      kelompok: 'Tabel 4',
      nama: 'Linked list — tambah, hapus, telusuri',
      harapan: 'Transaksi terbaru tampil pertama; simpul terhapus tidak muncul',
      jalankan: async (ulangan) => {
        let lulus = 0;
        for (let i = 0; i < ulangan; i += 1) {
          const l = new LinkedList<FeedTransaction>();
          const buat = (id: string): FeedTransaction => ({
            id,
            farm_id: farmId,
            pond_id: 'POND-1',
            feeder_id: 'FEED-1',
            scheduled_g: 250,
            measured_g: 248,
            error_pct: 0.8,
            delay_s: 1,
            executed_at: '2026-12-09T06:00:00+07:00',
          });
          l.insertHead(buat('TRX-001'));
          l.insertHead(buat('TRX-002'));
          l.insertHead(buat('TRX-003'));
          l.delete({ id: 'TRX-002' } as FeedTransaction, (a, b) => a.id === b.id);
          const ids = l.traverse().map((t) => t.id);
          if (ids.join(',') === 'TRX-003,TRX-001') lulus += 1;
        }
        return {
          lulus: lulus === ulangan,
          aktual: `${lulus}/${ulangan} ulangan menghasilkan [TRX-003, TRX-001]`,
          metrik: { lulus: lulus },
        };
      },
    },
    {
      id: 'T4-4',
      kelompok: 'Tabel 4',
      nama: 'Rekursif — total pakan',
      harapan: 'Total area = jumlah kolam anak; total peternakan = jumlah area',
      jalankan: async (ulangan) => {
        let lulus = 0;
        let total = 0;
        for (let i = 0; i < ulangan; i += 1) {
          total = recursiveTotal(pohonUji);
          const utara = recursiveTotal(pohonUji.children[0] as SimpulPakan);
          const selatan = recursiveTotal(pohonUji.children[1] as SimpulPakan);
          if (total === 750 && utara === 470 && selatan === 280 && utara + selatan === total) lulus += 1;
        }
        return {
          lulus: lulus === ulangan,
          aktual: `${lulus}/${ulangan} ulangan menghasilkan 470 + 280 = ${total} g`,
          metrik: { total_g: total },
        };
      },
    },
    {
      id: 'T4-5',
      kelompok: 'Tabel 4',
      nama: 'Tree — hapus area beserta turunan',
      harapan: 'Seluruh turunan ikut terhapus dan hierarki tampil benar',
      jalankan: async (ulangan) => {
        let lulus = 0;
        let sisa = 0;
        for (let i = 0; i < ulangan; i += 1) {
          const t = new FarmTree(buatNode('FARM-1', 'farm', 'Tambak'));
          t.insert('FARM-1', buatNode('AREA-U', 'area', 'Area Utara'));
          t.insert('AREA-U', buatNode('POND-1', 'pond', 'Kolam A1'));
          t.insert('AREA-U', buatNode('POND-2', 'pond', 'Kolam A2'));
          t.insert('FARM-1', buatNode('AREA-S', 'area', 'Area Selatan'));
          t.insert('AREA-S', buatNode('POND-4', 'pond', 'Kolam B1'));
          t.delete('AREA-U');
          sisa = t.size();
          if (sisa === 3 && t.search('POND-1') === null) lulus += 1;
        }
        return {
          lulus: lulus === ulangan,
          aktual: `${lulus}/${ulangan} ulangan menyisakan ${sisa} simpul`,
          metrik: { simpul_sisa: sisa },
        };
      },
    },
    {
      id: 'T4-6',
      kelompok: 'Tabel 4',
      nama: 'Graph — jalur terpendek gudang–kolam',
      harapan: 'Jalur dan total jarak sama dengan hitungan manual (151 m)',
      jalankan: async (ulangan) => {
        let lulus = 0;
        let jarak = 0;
        for (let i = 0; i < ulangan; i += 1) {
          const g = buatGraf(titikAwal, sisiAwal);
          const h = g.dijkstra('G', 'K6');
          jarak = h.jarak;
          if (h.jarak === 151 && h.jalur.join('-') === 'G-K1-K3-K4-K6') lulus += 1;
        }
        return {
          lulus: lulus === ulangan,
          aktual: `${lulus}/${ulangan} ulangan menghasilkan 151 m via G-K1-K3-K4-K6 (${jarak} m)`,
          metrik: { jarak_m: jarak },
        };
      },
    },
    {
      id: 'T4-7',
      kelompok: 'Tabel 4',
      nama: 'Database — hak akses dan persistensi',
      harapan: 'Hak akses sesuai peran; data tetap ada setelah dimuat ulang',
      jalankan: async (ulangan) => {
        let lulus = 0;
        let keterangan = '';
        for (let i = 0; i < ulangan; i += 1) {
          try {
            const anggota: FarmMember[] = await repo.listMembers(farmId);
            const jadwal = await repo.listSchedules(farmId);
            const peranAdmin = peranPadaFarm(anggota, 'USR-ADMIN', farmId);
            const peranViewer = peranPadaFarm(anggota, 'USR-VIEW', farmId);
            const viewerTidakBolehTulis = peranViewer !== null && !boleh(peranViewer, 'schedules', 'insert');
            const adminBolehHapus = peranAdmin !== null && boleh(peranAdmin, 'schedules', 'delete');
            const adaData = jadwal.length > 0;
            if (viewerTidakBolehTulis && adminBolehHapus && adaData) lulus += 1;
            keterangan = `${jadwal.length} jadwal terbaca; viewer tolak-tulis=${viewerTidakBolehTulis}, admin hapus=${adminBolehHapus}`;
          } catch (e) {
            keterangan = e instanceof Error ? e.message : String(e);
          }
        }
        return {
          lulus: lulus === ulangan,
          aktual: `${lulus}/${ulangan} ulangan. ${keterangan}`,
          metrik: { lulus: lulus },
        };
      },
    },
  ];
}
