# Queue — antrean perintah pemberian pakan

## Tujuan

Queue mengatur urutan pelaksanaan perintah pakan ketika beberapa kolam berjadwal pada jam yang
sama atau ketika perintah manual masuk bersamaan. Struktur ini memenuhi kebutuhan **KF-06**
(Mengantrekan perintah pemberian pakan antarkolam).

## Mengapa FIFO

Perangkat hanya dapat melayani satu penampung pakan pada satu waktu. Perintah yang lebih dahulu
masuk harus dilayani lebih dahulu agar tidak ada kolam yang terus tertunda. Urutan first in, first
out (FIFO) memberi jaminan keadilan sederhana itu.

## Operasi

| Operasi | Arti | Kompleksitas |
| --- | --- | --- |
| `enqueue(perintah)` | Tambah di belakang antrean | O(1) |
| `dequeue()` | Ambil perintah terdepan | O(1) amortisasi |
| `front()` | Lihat perintah terdepan | O(1) |
| `isEmpty()` | Periksa antrean kosong | O(1) |
| `display()` | Daftar dari depan ke belakang | O(n) |

Implementasi memakai penanda `head` sehingga `dequeue` tidak menggeser seluruh array. Ketika jumlah
elemen yang sudah keluar melebihi setengah isi, array dipadatkan — inilah sumber sifat
"O(1) amortisasi".

## Pseudocode

```text
enqueue(x):
  items[tail] <- x
  tail <- tail + 1

dequeue():
  jika head = tail: kembalikan kosong
  x <- items[head]
  head <- head + 1
  jika head > 32 dan head*2 >= tail: padatkan()
  kembalikan x
```

## Peran worker

Antrean baru bermakna bila ada yang mengambil perintah. Worker pada `src/lib/commandWorker.ts`
bekerja dengan aturan berikut:

1. Ambil perintah berstatus `queued` dari tabel `device_commands`, urut `created_at`.
2. Untuk satu perintah, tulis status `sent`, lalu tunggu perangkat melapor.
3. Bila perangkat selesai: tulis `done`, catat transaksi ke `feed_transactions`, perbarui
   `feed_stock`.
4. Bila gagal atau melewati batas waktu: ulangi sampai batas retry.
5. Setelah percobaan terakhir gagal: tulis `failed` beserta pesan, lalu **lanjut** ke perintah
   berikutnya agar antrean tidak macet.

| Parameter | Nilai | Alasan |
| --- | --- | --- |
| Timeout per percobaan | 15 detik | Cukup untuk 250–300 g pada laju 24 g/detik, dengan margin |
| Retry | 2 kali (total 3 percobaan) | Menoleransi satu-dua kegagalan komunikasi |
| Jeda antar perintah | 300 ms | Memberi waktu perangkat menutup katup |

Nilai ini ditampilkan pada halaman `/queue` supaya dapat dicatat ke naskah, dan dapat diubah pada
`KONFIGURASI_WORKER`.

## Skenario uji (Tabel 4)

Tiga perintah untuk kolam berbeda masuk berurutan. Hasil yang diharapkan: dilaksanakan sesuai
urutan masuk.

```text
enqueue CMD-1 (Kolam A1, 250 g)
enqueue CMD-2 (Kolam A2, 220 g)
enqueue CMD-3 (Kolam B1, 280 g)
worker: CMD-1 -> done, CMD-2 -> done, CMD-3 -> done
```

Uji otomatis memakai repositori palsu sehingga tidak menyentuh jaringan: lihat
`src/lib/commandWorker.test.ts`.

## Keterbatasan

- Pelaksanaan berurutan menjamin keadilan, tetapi satu perintah yang gagal menahan perintah di
  belakangnya sampai timeout dan retry habis. Lama penundaan maksimum = (retry + 1) × timeout.
- Antrean tidak memprioritaskan kolam yang persediaannya menipis; semua perintah diperlakukan sama.
- Antrean tidak bertahan di memori setelah halaman dimuat ulang. Sumber kebenarannya adalah tabel
  `device_commands`, dan worker memuat ulang dari sana.
