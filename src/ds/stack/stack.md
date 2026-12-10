# Stack — riwayat konfigurasi dan undo

## Tujuan

Stack menyimpan salinan konfigurasi jadwal atau takaran **sebelum** diubah. Ketika pengguna memilih
undo, salinan teratas diambil dan diterapkan kembali. Struktur ini memenuhi kebutuhan **KF-05**
(Membatalkan perubahan konfigurasi terakhir) pada Tabel 1 naskah.

## Mengapa LIFO

Perubahan yang paling wajar dibatalkan adalah perubahan **terbaru**. Urutan last in, first out
(LIFO) persis mengikuti sifat itu: snapshot yang terakhir masuk adalah yang pertama keluar. Bila
pengguna ingin membatalkan perubahan yang lebih lama, semua perubahan sesudahnya harus dibatalkan
lebih dulu.

## Operasi

| Operasi | Arti | Kompleksitas |
| --- | --- | --- |
| `push(snapshot)` | Simpan snapshot di puncak | O(1) |
| `pop()` | Ambil dan hapus snapshot puncak | O(1) |
| `peek()` | Lihat snapshot puncak tanpa menghapus | O(1) |
| `isEmpty()` | Periksa apakah stack kosong | O(1) |
| `display()` | Daftar isi dari puncak ke dasar | O(n) |
| `setMaxSize(n)` | Ubah batas kedalaman | O(n) bila batas mengecil |

Ruang yang dipakai O(n) untuk n snapshot tersimpan.

## Pseudocode

```text
push(x):
  jika size = maxSize:  lempar StackPenuhError
  items[size] <- x
  size <- size + 1

pop():
  jika size = 0:  kembalikan kosong
  size <- size - 1
  kembalikan items[size]
```

## Integrasi dengan database

Satu hal penting yang sering terlewat: **pop tidak membatalkan apa pun**. Operasi pop hanya
mengeluarkan elemen dari struktur. Pemulihan ke database ditulis eksplisit pada pemanggil:

```text
ubahJadwal(id, nilaiBaru):
  lama <- bacaJadwal(id)
  stack.push(lama)                 // 1. simpan konfigurasi lama
  config_history.insert(lama)      //    catat juga ke tabel
  updateJadwal(id, nilaiBaru)      // 2. baru ubah database

undo():
  lama <- stack.pop()              // 1. keluarkan snapshot
  jika lama kosong: berhenti
  updateJadwal(lama.id, lama.nilai) // 2. pulihkan secara eksplisit
```

Bila langkah 2 gagal (misalnya ditolak policy RLS), snapshot dikembalikan ke stack agar riwayat
tidak hilang. Perilaku ini diuji pada `src/ds/stack/Stack.test.ts`.

## Batas kedalaman

Batas `maxSize` mencegah riwayat tumbuh tanpa batas. Dua aturan yang dipakai:

- Saat stack penuh, `push` **melempar galat**, bukan menimpa snapshot tertua secara diam-diam.
  Pengguna perlu tahu bahwa riwayatnya tidak lagi lengkap.
- Saat batas diperkecil, snapshot terdalam dibuang lebih dulu, dan jumlah yang dibuang dilaporkan.

## Skenario uji (Tabel 4)

Jadwal diubah dua kali, lalu undo sekali. Hasil yang diharapkan: konfigurasi kembali ke versi
sebelum perubahan terakhir, bukan ke versi awal.

```text
awal      : 06:00 / 250 g
ubah 1    : 07:00 / 250 g   (push 06:00/250)
ubah 2    : 07:00 / 300 g   (push 07:00/250)
undo      : pop -> 07:00/250
```

## Keterbatasan

- Riwayat disimpan di memori dan dicerminkan ke `localStorage`; pada mode Supabase, sumber
  persistensinya adalah tabel `config_history`.
- Undo bersifat lokal per pengguna: dua operator yang mengubah jadwal bersamaan dapat saling
  menimpa. Penanganan akses bersamaan belum diimplementasikan pada purwarupa ini.
- Stack tidak menyimpan alasan perubahan, hanya nilai konfigurasi.
