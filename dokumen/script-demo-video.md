# Skrip Video Demo — Smart Feeding Ikan Lele

**Durasi total:** 06.30  
**Pembagian:** empat orang, masing-masing **01.30** exactly. Pembukaan (15 detik) dan penutup (15 detik) dibacakan bergiliran satu kalimat per orang, sehingga beban tetap sama.

| Orang | Fokus | Durasi |
| --- | --- | --- |
| **A** | Akun, pendaftaran, dan hak akses | 01.30 |
| **B** | Kolam, feeder, dan jadwal otomatis | 01.30 |
| **C** | Persediaan, simulator, dan konfirmasi tindakan | 01.30 |
| **D** | Laboratorium struktur data dan pengujian | 01.30 |

---

## Persiapan sebelum rekam

1. Pastikan migrasi di Supabase sudah dijalankan: `pembaruan-01` sampai `pembaruan-04`.
   Tanpa `pembaruan-03`, jadwal tidak muncul di antrean. Tanpa `pembaruan-04`, pendaftaran gagal.
2. Siapkan tiga akun: `admin@tambak.id`, `operator@tambak.id`, `viewer@tambak.id`.
   Gunakan kata sandi yang sudah dibuat — **jangan tampilkan kredensial di layar saat tidak perlu**.
3. Database dalam keadaan kosong (baru saja dijalankan `kosongkan-data.sql`) supaya B bisa menunjukkan
   pembuatan kolam dan feeder dari nol.
4. Browser 1440×900, zoom 100%, matikan notifikasi, tutup tab lain, aktifkan highlight kursor.
5. Rekam dengan suara kering; tiap orang latih bagiannya sendiri sebelum gabung.
6. **Jangan pernah menampilkan `sb_secret_...` di layar.** Hanya kunci publishable yang ada di `.env`.

---

## Pembukaan bersama — 00.00–00.15

| Waktu | Pembicara | Narasi | Layar |
| --- | --- | --- | --- |
| 00.00–00.04 | A | "Ini Smart Feeding — aplikasi pakan tambak lele." | Halaman `/login`, logo lengkap terlihat. |
| 00.04–00.08 | B | "Semua pengelolaan dilakukan dari satu dashboard." | Dashboard kosong. |
| 00.08–00.11 | C | "Tanpa perangkat fisik — semuanya disimulasikan." | Halaman `/devices`. |
| 00.11–00.15 | D | "Dan di dalamnya ada tujuh struktur data yang dipetakan langsung ke fiturnya." | Halaman `/lab`. |

---

## BAGIAN A — Akun dan hak akses · 00.15–01.45

| Waktu | Narasi (dibacakan apa adanya) | Aksi di layar |
| --- | --- | --- |
| 00.15–00.32 | "Kita mulai dari akun. Halaman masuk meminta email dan kata sandi. Kata sandi tidak pernah disimpan apa adanya — di Supabase, hashing bcrypt terjadi di server, sedangkan front-end hanya menerima kunci publik." | Tampilkan `/login`. Klik ikon mata untuk tampilkan/sembunyikan sandi. |
| 00.32–00.52 | "Pengguna baru bisa mendaftar sendiri. Klik Daftar, isi nama, email, kata sandi, lalu ulangi. Ada aturan sederhana: minimal delapan karakter, harus ada huruf dan angka. Coba masukkan sandi terlalu pendek — aplikasi langsung menolak sebelum data dikirim." | Buka `/daftar`. Ketik sandi lemah, biarkan pesan galat muncul. Lalu perbaiki dan kirim. |
| 00.52–01.10 | "Setelah berhasil, akun baru otomatis menjadi viewer. Peran ini hanya bisa melihat. Peran ditentukan oleh tabel keanggotaan peternakan dan dijaga oleh Row Level Security di database — bukan cuma oleh tombol di antarmuka." | Tampilkan layar "Pendaftaran berhasil", lalu masuk sebagai operator. Arahkan ke badge peran di kanan atas. |
| 01.10–01.30 | "Dua akun lain — admin dan viewer — punya hak berbeda. Tombol tulis otomatis nonaktif untuk viewer, jadi tidak ada kebingungan saat mencoba mengubah data." | Masuk sebagai viewer bersamaan di tab lain, atau perlihatkan tombol "Tambah kolam" yang abu-abu. |
| 01.30–01.45 | "Berikutnya, teman saya menunjukkan bahwa seluruh data tambak bisa disiapkan langsung dari web." | Serahkan: kursor ke sidebar "Kolam & area". |

**Caption di layar:** `bcrypt · RLS · peran viewer/operator/admin`

---

## BAGIAN B — Kolam, feeder, dan jadwal · 01.45–03.15

| Waktu | Narasi (dibacakan apa adanya) | Aksi di layar |
| --- | --- | --- |
| 01.45–02.03 | "Kondisi awal sengaja dikosongkan. Semua master data dibuat dari aplikasi — tidak perlu membuka SQL Editor. Di halaman Kolam dan Area saya tambahkan satu kolam beserta jumlah ikannya." | Buka `/kolam` dengan operator. Klik **Tambah kolam**, isi nama dan jumlah ikan, simpan. |
| 02.03–02.20 | "Setelah kolam ada, saya tambahkan feeder dari halaman Perangkat. Feeder baru otomatis mendapat catatan persediaan, jadi langsung terpantau di dashboard. Kunci perangkat harus unik." | Buka `/devices`, klik **Tambah feeder**, pilih kolam, isi `esp32-demo`, simpan. |
| 02.20–02.42 | "Sekarang jadwal. Saya buat satu jadwal dua menit dari sekarang. Pilihan kolam otomatis hanya menampilkan kolam yang sudah punya feeder — tidak ada jadwal yang menggantung." | Buka `/schedules`. Klik **Tambah jadwal**, atur waktu dua menit ke depan, takaran 250 gram. Simpan. |
| 02.42–03.03 | "Kolom 'Hari ini' menunjukkan status jadwal: belum, diproses, atau sudah. Penjadwal memeriksa jam perangkat setiap tiga puluh detik. Perhatikan jadwal ini — nanti di bagian D akan berubah menjadi 'Sudah' dengan sendirinya." | Arahkan kursor ke badge **Belum**. Tunjukkan teks keterangan panel. |
| 03.03–03.15 | "Sambil menunggu, teman saya menunjukkan sisi persediaan dan perangkat virtual." | Serahkan: klik sidebar **Persediaan**. |

**Caption di layar:** `CRUD dari web · jadwal otomatis · 1 jadwal = 1 perintah per hari`

---

## BAGIAN C — Persediaan, simulator, konfirmasi · 03.15–04.45

| Waktu | Narasi (dibacakan apa adanya) | Aksi di layar |
| --- | --- | --- |
| 03.15–03.35 | "Persediaan dihitung dari jarak sensor: S sama dengan H dikurangi d, dibagi H, dikali seratus persen. Saya bisa menambah catatan, memperbarui pembacaan, atau menghapusnya — semuanya lewat halaman ini." | Di `/feed-stock`, klik **Perbarui** pada feeder, ubah jarak, lihat pratinjau persentase berubah, simpan. |
| 03.35–03.58 | "Setiap tindakan berbahaya ada konfirmasi. Saya coba hapus catatan persediaan — muncul dialog yang menjelaskan apa yang terjadi. Saya pilih Batal dulu, datanya tetap utuh." | Klik ikon hapus → dialog muncul → klik **Batal**. Tunjukkan baris masih ada. |
| 03.58–04.18 | "Sekarang pemberian pakan manual. Saya kirim perintah 250 gram. Statusnya masuk antrean, lalu dalam beberapa detik perangkat virtual mengambilnya, menimbang takaran, mencatat transaksi, dan mengurangi persediaan." | Buka `/devices` → **Beri pakan manual** → kirim. Tunggu status berubah jadi **Selesai** (±4 detik). |
| 04.18–04.35 | "Panel Simulator perangkat menunjukkan statusnya. Perangkat fisik tidak diperlukan; sketch ESP32 tetap disertakan sebagai dokumentasi, tapi jalannya aplikasi sepenuhnya simulasi." | Tunjukkan panel **Simulator perangkat** — indikator aktif dan hasil terakhir. |
| 04.35–04.45 | "Riwayat transaksinya bisa difilter dan diekspor. Berikutnya, bagian laboratorium struktur data." | Buka `/history` sebentar, lalu klik sidebar **Data Structure Lab**. |

**Caption di layar:** `S = ((H − d) / H) × 100% · konfirmasi hapus · perangkat virtual`

---

## BAGIAN D — Laboratorium dan penutup · 04.45–06.15

| Waktu | Narasi (dibacakan apa adanya) | Aksi di layar |
| --- | --- | --- |
| 04.45–05.03 | "Laboratorium sengaja dipisahkan dari alur operasional. Tujuh struktur data dipetakan ke kebutuhan aplikasi: stack, queue, linked list, rekursi, tree, graph, dan database." | Tampilkan `/lab` dengan tujuh kartu dan tab navigasi. |
| 05.03–05.22 | "Contoh nyata: stack menyimpan snapshot konfigurasi. Setiap jadwal diubah, keadaan lama masuk ke stack, lalu tombol Batalkan perubahan mengembalikannya. Ini bukan sekadar contoh — ia menulis ke tabel yang sama." | Buka `/lab/stack`, lakukan satu push, lalu tampilkan daftar langkah. |
| 05.22–05.45 | "Graph memetakan jalur dari gudang ke kolam. Dijkstra dengan min-heap menemukan jalur terpendek ke feeder enam: seratus lima puluh satu meter. BFS dan DFS juga tersedia untuk perbandingan." | Buka `/lab/graph`, klik **Dijkstra**, soroti jalur dan langkah relaksasi. |
| 05.45–06.03 | "Halaman pengujian menjalankan skenario perangkat dan struktur data, menampilkan harapan versus aktual, lalu mengekspor hasilnya. Di sisi kode ada seratus delapan puluh tujuh unit test." | Buka `/lab/testing`, klik **Jalankan semua**, tunggu tabel terisi. |
| 06.03–06.15 | "Dan jadwal yang dibuat teman saya tadi — dua menit lalu — kini otomatis selesai. Ini bukti alurnya berjalan dari jam ke antrean ke transaksi." | Kembali ke `/schedules`. Badge **Hari ini** kini **Sudah**. Tampilkan transaksi baru di `/history`. |

**Caption di layar:** `KF-04 … KF-10 · 187 unit test · jam → antrean → transaksi`

---

## Penutup bersama — 06.15–06.30

| Waktu | Pembicara | Narasi |
| --- | --- | --- |
| 06.15–06.18 | A | "Smart Feeding — akun aman dengan peran yang jelas." |
| 06.18–06.21 | B | "Data tambak dikelola penuh dari web." |
| 06.21–06.24 | C | "Perangkat virtual menjalankan jadwal tanpa alat fisik." |
| 06.24–06.27 | D | "Tujuh struktur data menjadi bagian dari aplikasi, bukan sekadar teori." |
| 06.27–06.30 | A+B+C+D | "Terima kasih." |

---

## Catatan produksi

- **Benang merah:** jadwal yang dibuat B di menit 02.20 harus selesai tepat saat D menutup. Kalau timing meleset, cukup jeda rekaman dan tunggu badge berubah — jangan dipaksa.
- **Penggantian pembicara:** lakukan di sidebar, bukan di tengah narasi. Beri jeda 0,5 detik supaya hasil edit tidak tersentak.
- **Kursor:** gerakkan pelan, berhenti 1 detik pada elemen yang disebutkan narasi.
- **Jangan** menampilkan secret key, email pribadi, atau notifikasi masuk.
- **Kalau database tidak kosong:** lewati aksi tambah kolam di B dan katakan "kolam sudah tersedia dari data awal" — durasi tetap sama.
- **Audio:** rekam per orang lalu gabungkan; lebih mudah menjaga durasi 01.30 masing-masing.
- **Subtitle:** gunakan narasi di kolom "Narasi" sebagai file SRT — sudah terbagi per waktu.

## Durasi per orang (ringkasan)

| Orang | Solo | Bersama | Total |
| --- | --- | --- | --- |
| A | 01.30 | 00.07 | 01.37 |
| B | 01.30 | 00.07 | 01.37 |
| C | 01.30 | 00.07 | 01.37 |
| D | 01.30 | 00.07 | 01.37 |

Begitu juga besarnya: masing-masing membacakan satu blok penuh, satu kalimat pembuka, dan satu kalimat penutup.
