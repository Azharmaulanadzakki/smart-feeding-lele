import { Queue } from '../ds/queue/Queue';
import type { Repo } from './db/repo';
import type { DeviceCommand } from './types';
import { simulasiPemberian, type HasilPemberian, type OpsiSimulasi } from './deviceSimulator';

/**
 * Worker antrean perintah.
 *
 * Aturan yang dipakai (dan ditampilkan di halaman /queue):
 *  - satu perintah diproses sampai selesai sebelum perintah berikutnya diambil;
 *  - setiap percobaan menunggu paling lama `timeoutMs`;
 *  - bila gagal/timeout, perintah diulang sampai `maxRetry` kali;
 *  - setelah percobaan terakhir gagal, status ditulis "failed" dan worker lanjut
 *    ke perintah berikutnya (antrean tidak macet).
 */

export interface KonfigurasiWorker {
  timeoutMs: number;
  maxRetry: number;
  jedaMs: number;
}

export const KONFIGURASI_WORKER: KonfigurasiWorker = {
  timeoutMs: 15000,
  maxRetry: 2,
  jedaMs: 300,
};

export type TahapKejadian = 'ambil' | 'kirim' | 'selesai' | 'gagal' | 'ulang';

export interface KejadianWorker {
  waktu: string;
  perintahId: string;
  tahap: TahapKejadian;
  pesan: string;
}

export interface HasilSatuPerintah {
  perintah: DeviceCommand;
  hasil: HasilPemberian;
  percobaan: number;
  status: 'done' | 'failed';
}

interface DependensiWorker {
  repo: Repo;
  /** Pengganti simulasi perangkat; default memakai simulasiPemberian. */
  perangkat?: (targetG: number, opsi?: OpsiSimulasi) => HasilPemberian;
  /** Pengganti penunggu waktu; default setTimeout. */
  tunggu?: (ms: number) => Promise<void>;
  catat?: (k: KejadianWorker) => void;
  seed?: number;
  paksaGagal?: boolean;
}

function jam(): string {
  return new Date().toLocaleTimeString('id-ID', { hour12: false });
}

export class WorkerPerintah {
  readonly antrean = new Queue<DeviceCommand>();
  private readonly deps: DependensiWorker;
  private readonly opsi: KonfigurasiWorker;
  private berjalan = false;

  constructor(deps: DependensiWorker, opsi: KonfigurasiWorker = KONFIGURASI_WORKER) {
    this.deps = deps;
    this.opsi = opsi;
  }

  get sedangBerjalan(): boolean {
    return this.berjalan;
  }

  private catat(tahap: TahapKejadian, perintahId: string, pesan: string): void {
    this.deps.catat?.({ waktu: jam(), perintahId, tahap, pesan });
  }

  /** Muat perintah berstatus queued dari database ke antrean (urutan masuk). */
  async isiDariDatabase(farmId: string): Promise<number> {
    const semua = await this.deps.repo.listCommands(farmId, 100);
    const queued = semua
      .filter((c) => c.status === 'queued')
      .sort((a, b) => (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : 0));
    this.antrean.clear();
    for (const c of queued) this.antrean.enqueue(c);
    return queued.length;
  }

  masukkan(perintah: DeviceCommand): void {
    this.antrean.enqueue(perintah);
  }

  lihatAntrean(): DeviceCommand[] {
    return this.antrean.display();
  }

  /**
   * Proses satu perintah terdepan. Mengembalikan null bila antrean kosong.
   */
  async jalankanSatu(): Promise<HasilSatuPerintah | null> {
    const perintah = this.antrean.dequeue();
    if (!perintah) return null;

    this.berjalan = true;
    const perangkat = this.deps.perangkat ?? simulasiPemberian;
    const tunggu = this.deps.tunggu ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
    const maksPercobaan = this.opsi.maxRetry + 1;

    this.catat('ambil', perintah.id, `dequeue ${perintah.id} (${perintah.portion_g} g) untuk ${perintah.pond_id}`);

    let hasil: HasilPemberian | null = null;
    let percobaan = 0;

    try {
      for (percobaan = 1; percobaan <= maksPercobaan; percobaan += 1) {
        await this.deps.repo.setCommandStatus(perintah.id, 'sent', { attempts: percobaan });
        this.catat('kirim', perintah.id, `percobaan ${percobaan}/${maksPercobaan} → status "sent"`);

        const kandidat = perangkat(perintah.portion_g, {
          seed: (this.deps.seed ?? 20261209) + percobaan * 17,
          gagal: this.deps.paksaGagal === true,
        });

        // Waktu tunggu tidak melebihi batas; bila perangkat gagal, tunggu sampai timeout.
        await tunggu(Math.min(kandidat.durasi_servo_s * 1000, this.opsi.timeoutMs));

        if (kandidat.status === 'done') {
          hasil = kandidat;
          break;
        }

        if (percobaan < maksPercobaan) {
          this.catat('ulang', perintah.id, `percobaan ${percobaan} gagal: ${kandidat.pesan ?? 'timeout'}`);
          await tunggu(this.opsi.jedaMs);
        } else {
          hasil = kandidat;
          break;
        }
      }

      const akhir = hasil ?? perangkat(perintah.portion_g, { gagal: true });

      if (akhir.status === 'done') {
        await this.deps.repo.setCommandStatus(perintah.id, 'done', { attempts: percobaan, pesan: null });
        await this.deps.repo.createTransaction({
          farm_id: perintah.farm_id,
          pond_id: perintah.pond_id,
          feeder_id: perintah.feeder_id,
          scheduled_g: perintah.portion_g,
          measured_g: akhir.measured_g,
          delay_s: akhir.delay_s,
        });
        // Persediaan diperbarui dari pembacaan ultrasonik terbaru (best effort).
        try {
          await this.deps.repo.updateFeedStock(perintah.feeder_id, akhir.jarak_cm);
        } catch {
          // Peran viewer tidak boleh menulis feed_stock; alur tetap dianggap selesai.
        }
        this.catat(
          'selesai',
          perintah.id,
          `status "done" · ${akhir.measured_g} g · galat ${akhir.error_pct}% · delay ${akhir.delay_s} s`,
        );
        return { perintah, hasil: akhir, percobaan, status: 'done' };
      }

      await this.deps.repo.setCommandStatus(perintah.id, 'failed', {
        attempts: percobaan,
        pesan: akhir.pesan ?? 'Gagal setelah seluruh percobaan',
      });
      this.catat('gagal', perintah.id, `status "failed" setelah ${percobaan} percobaan: ${akhir.pesan ?? ''}`);
      return { perintah, hasil: akhir, percobaan, status: 'failed' };
    } finally {
      this.berjalan = false;
    }
  }

  /** Proses seluruh antrean, satu per satu. */
  async jalankanSemua(batas = 20): Promise<HasilSatuPerintah[]> {
    const keluaran: HasilSatuPerintah[] = [];
    for (let i = 0; i < batas; i += 1) {
      const hasil = await this.jalankanSatu();
      if (!hasil) break;
      keluaran.push(hasil);
      if (this.opsi.jedaMs > 0) {
        const tunggu = this.deps.tunggu ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
        await tunggu(this.opsi.jedaMs);
      }
    }
    return keluaran;
  }
}
