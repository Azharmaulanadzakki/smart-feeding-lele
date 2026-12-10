# Smart Feeding Ikan Lele

Aplikasi web pengelolaan pakan tambak lele, sekaligus **laboratorium tujuh struktur data** untuk
naskah jurnal PETISI. Aplikasi ini mendampingi simulasi perangkat ESP32 di Wokwi.

- **Aplikasi daring:** https://smart-feeding-lele-app.web.app
- Antarmuka dan komentar: Bahasa Indonesia
- Seluruh kode: TypeScript `strict`
- Satu-satunya huruf: **Poppins**

---

## 1. Stack

| Bagian | Pilihan |
| --- | --- |
| Kerangka | React 19 + Vite 6 + TypeScript strict |
| Rute | React Router 7 |
| Komponen UI | **shadcn/ui** (Radix + cva + tailwind-merge), di-vendor di `src/components/ui/` |
| Ikon | lucide-react |
| Notifikasi | sonner |
| Gaya | Tailwind CSS v4 (plugin Vite), token biru/putih di `src/index.css` |
| Database & auth | Supabase (PostgreSQL, Auth, Row Level Security) |
| Hash kata sandi | bcrypt (server: Supabase Auth; demo: bcryptjs) |
| Hosting | Firebase Hosting (rewrite SPA, tanpa Cloud Functions) |
| Uji | Vitest + React Testing Library |

Tidak ada pustaka chart, tidak ada gradien, tidak ada komponen yang membawa gaya bawaan sendiri.

---

## 2. Struktur folder

```text
.
├─ arduino/smart_feeding_esp32/     sketch ESP32 (terpisah dari kode web)
├─ scripts/rekam-tes.mjs            menulis src/data/testSummary.json
├─ supabase/schema.sql              tabel, relasi, RLS, view, fungsi, seed
├─ src/
│  ├─ components/
│  │  ├─ ui/                        komponen shadcn (button, dialog, alert-dialog, select, table, …)
│  │  ├─ AppShell.tsx               sidebar + topbar + outlet
│  │  ├─ LabLayout.tsx              kerangka laboratorium (/lab)
│  │  ├─ Markdown.tsx               perender dokumentasi
│  │  └─ ui.tsx                     Panel, Nilai, Meter, Kosong, StatusChip, DaftarLangkah, …
│  ├─ data/testSummary.json         ringkasan npm test untuk halaman pengujian
│  ├─ docs/ringkasan.md
│  ├─ ds/                           tujuh struktur data (lihat bagian 5)
│  ├─ lib/
│  │  ├─ auth.tsx                   konteks sesi
│  │  ├─ password.ts                bcrypt: hash, verifikasi, kebijakan sandi
│  │  ├─ formulas.ts                Persamaan (1) dan (2) + unit test
│  │  ├─ deviceSimulator.ts         pengganti perangkat bila Wokwi tak terjangkau
│  │  ├─ commandWorker.ts           worker antrean (timeout, retry, transaksi)
│  │  ├─ configHistory.ts           stack bersama untuk pembatalan perubahan jadwal
│  │  ├─ db/                        seed, kontrak Repo, SupabaseRepo, LocalRepo
│  │  ├─ testing.ts                 skenario Tabel 3 & 4
│  │  ├─ exportHasil.ts             ekspor CSV / JSON
│  │  └─ markdown.ts                parser Markdown
│  └─ pages/                        Login, Dashboard, Jadwal, Persediaan, Perangkat, Riwayat, Lab
├─ components.json                  konfigurasi shadcn
├─ firebase.json                    rewrite semua rute ke index.html
└─ .env.example
```

---

## 3. Setup

### 3.1 Pasang dependensi

```bash
npm install
```

### 3.2 Siapkan Supabase

1. Buat proyek di [supabase.com](https://supabase.com).
2. Buka **SQL Editor**, tempel seluruh isi `supabase/schema.sql`, lalu **Run**.
   Bila database sudah dibuat sebelum penambahan status "dibatalkan", jalankan juga
   `supabase/pembaruan-01-status-batal.sql` (satu kali, aman diulang).
   Berkas ini membuat 10 tabel, relasi, kolom terhitung untuk kedua rumus, view gabungan, fungsi
   agregasi, seluruh policy RLS, dan data seed.
   > Menjalankan ulang berkas ini akan menghapus data yang ada.
3. Buat pengguna di **Authentication → Users** (`admin@tambak.id`, `operator@tambak.id`,
   `viewer@tambak.id`), lalu jalankan `supabase/tautan-pengguna.sql`. Berkas itu menautkan
   `farm_members.user_id` ke `auth.users` berdasarkan kesamaan email, menambahkan keanggotaan yang
   belum ada, dan mengaktifkan foreign key. Aman dijalankan berulang.

### 3.3 Variabel lingkungan

Salin `.env.example` menjadi `.env`:

```env
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

Kunci publik (publishable, dahulu disebut anon key) memang dirancang untuk dikirim ke peramban;
keamanan data dijaga policy RLS di server. Nama lama `VITE_SUPABASE_ANON_KEY` masih didukung sebagai
cadangan.

> **Jangan** menaruh secret key (`sb_secret_...`) atau `service_role` di frontend. Kunci itu melewati
> seluruh policy RLS. Pada proyek ini kunci tersebut tidak diperlukan sama sekali.

Periksa koneksi dan kesiapan skema tanpa membuka aplikasi:

```bash
npm run cek:supabase
```

**Tanpa `.env`**, aplikasi berjalan dalam **mode demo lokal**: data seed disimpan di `localStorage`,
kata sandi diverifikasi dengan bcrypt terhadap hash di seed, dan penolakan RLS ditiru sehingga
halaman laboratorium database tetap dapat didemonstrasikan. Mode aktif terlihat pada kaki sidebar.

### 3.4 Jalankan

```bash
npm run dev        # http://localhost:5173
```

### 3.5 Mengosongkan atau mengisi ulang data

| Berkas | Kegunaan |
| --- | --- |
| `supabase/kosongkan-data.sql` | Menghapus seluruh data operasional (area, kolam, feeder, jadwal, persediaan, transaksi, perintah, riwayat konfigurasi). Peternakan dan peran pengguna tetap. |
| `supabase/isi-awal.sql` | Mengisi master data minimal (1 area, 2 kolam, 2 feeder, 2 jadwal) pada peternakan yang sudah ada. Aman diulang. |
| `supabase/pembaruan-01-status-batal.sql` | Menambah status `cancelled` pada database yang dibuat sebelum fitur pembatalan ada. |
| `supabase/pembaruan-02-master-data.sql` | Menambah policy INSERT/DELETE pada `feed_stock` agar persediaan dapat ditambah dan dihapus dari aplikasi. |
| `supabase/pembaruan-03-jadwal-otomatis.sql` | Menambah kolom `schedule_id` dan `run_date` pada `device_commands` agar jadwal berjalan otomatis pada jam sebenarnya. |
| `supabase/pembaruan-04-registrasi.sql` | Membuat trigger pada `auth.users` yang otomatis menambahkan anggota baru dengan peran viewer. |
| `supabase/tautan-pengguna.sql` | Menautkan pengguna Auth ke keanggotaan peternakan berdasarkan email. |

Seluruh master data kini dapat dikelola dari aplikasi, tanpa SQL Editor:

| Halaman | Dapat dilakukan |
| --- | --- |
| **Kolam & area** | tambah/ubah/hapus area, tambah/ubah/hapus kolam, ubah identitas peternakan (khusus admin) |
| **Perangkat** | tambah/ubah/hapus feeder, beri pakan manual, batalkan perintah |
| **Jadwal pakan** | tambah/ubah/hapus jadwal |
| **Persediaan** | tambah/hapus catatan persediaan, perbarui pembacaan sensor |

Menghapus kolam juga menghapus feeder, jadwal, catatan persediaan, serta riwayat transaksi kolam
tersebut — dialog konfirmasi menyebutkan jumlahnya lebih dulu.

`supabase/isi-awal.sql` tetap tersedia bila Anda ingin mengisi struktur contoh dengan cepat.

### 3.6 Pendaftaran dan peran

Halaman **`/daftar`** tersedia tanpa login. Pendaftaran memakai aturan kata sandi minimal 8 karakter
dan harus memuat huruf serta angka. Kata sandi di-hash bcrypt (cost 10); pada mode Supabase hashing
dilakukan server Auth.

Akun baru selalu mendapat peran **viewer**. Trigger pada `auth.users` otomatis membuat baris
`farm_members`, sehingga akun baru langsung bisa masuk (atau harus verifikasi email bila fitur itu
aktif di Supabase). Admin dapat menaikkan peran ke operator dari halaman **Pengguna & peran**:
pemberian peran admin sengaja tidak tersedia di aplikasi dan tetap lewat dashboard Supabase.

Beberapa pengaman: email duplikat ditolak, admin terakhir tidak bisa diturunkan atau dihapus, dan
akun sendiri tidak bisa dihapus dari daftar.

### 3.7 Akun demo (mode lokal)

| Email | Kata sandi | Peran |
| --- | --- | --- |
| `admin@tambak.id` | `admin123` | admin |
| `operator@tambak.id` | `operator123` | operator |
| `viewer@tambak.id` | `viewer123` | viewer |

Kata sandi disimpan sebagai hash bcrypt (cost 10) di `src/lib/db/seed.ts`, bukan sebagai teks biasa.
Daftar ini hanya untuk mode demo; pada mode Supabase akun dibuat lewat dashboard Supabase.

---

## 4. Halaman dan rute

### Operasional

| Rute | Isi |
| --- | --- |
| `/login` | Masuk (email + kata sandi, bcrypt) |
| `/daftar` | Buat akun baru (peran awal viewer) |
| `/` | Dashboard: pakan hari ini, jadwal aktif, galat, peringatan persediaan |
| `/schedules` | CRUD jadwal: tabel, dialog tambah/ubah, konfirmasi hapus |
| `/feed-stock` | Persediaan per feeder + dialog perbarui pembacaan sensor |
| `/devices` | Feeder terpasang, status perintah, kirim pakan manual |
| `/history` | Riwayat transaksi + filter kolam + ekspor CSV |
| `/anggota` | Daftar pengguna & peran (khusus admin) |

### Laboratorium (`/lab`)

| Rute | Isi |
| --- | --- |
| `/lab` | Ikhtisar tujuh struktur |
| `/lab/stack` | Stack: push, pop, peek, display, batas kedalaman, undo ke database |
| `/lab/queue` | Queue + worker: timeout, retry, status perintah |
| `/lab/linkedlist` | Linked list riwayat transaksi |
| `/lab/recursion` | Rekursif: total pakan, pohon pemanggilan, kedalaman |
| `/lab/tree` | Tree n-ary: insert, delete subtree, tiga traversal, SVG buka-tutup |
| `/lab/graph` | Graph: BFS, DFS, Dijkstra min-heap, langkah relaksasi |
| `/lab/database` | CRUD, relational query, agregasi, uji penolakan RLS per peran |
| `/lab/docs` | Dokumentasi algoritma (Markdown dirender di halaman) |
| `/lab/testing` | Skenario Tabel 3 & 4, metrik, ekspor CSV/JSON, ringkasan `npm test` |

Alamat lama tetap berfungsi dan dialihkan: `/stack`, `/queue`, `/feed-usage`, `/farm-tree`, `/route`,
`/db`, `/docs`, `/pengujian`, `/ds/:name`.

---

## 5. Tujuh struktur data

Setiap struktur punya folder sendiri di `src/ds/<nama>/` berisi kelas, unit test, contoh data,
visualisasi SVG, halaman demo, dan dokumentasi Markdown.

| Struktur | Kebutuhan | Operasi utama | Kompleksitas |
| --- | --- | --- | --- |
| Stack | KF-05 | push, pop, peek, display, maxSize | O(1) |
| Queue | KF-06 | enqueue, dequeue, front | O(1) |
| Linked list | KF-04 | insert head/posisi, delete, search, traverse | O(1) / O(n) |
| Rekursif | KF-07 | recursiveTotal, recursiveCount, jejak | O(n), ruang O(h) |
| Tree | KF-08 | insert, delete subtree, preorder/postorder/level-order | O(n) |
| Graph | KF-09 | addVertex/Edge, BFS, DFS, Dijkstra | O((V+E) log V) |
| Database | KF-10 | CRUD, relational query, agregasi, RLS | O(log n) terindeks |

---

## 6. Rumus

```text
Persediaan  S = ((H − d) / H) × 100%                        (Persamaan 1)
Galat       E = |W_terukur − W_target| / W_target × 100%     (Persamaan 2)
```

Keduanya di `src/lib/formulas.ts` dengan unit test, dipakai bersama oleh dashboard, halaman
persediaan, simulator perangkat, halaman pengujian, dan kolom terhitung pada `schema.sql`.

---

## 7. Keamanan

| Aspek | Penerapan |
| --- | --- |
| Hash kata sandi | bcrypt cost 10. Pada Supabase, hashing dilakukan server (GoTrue); frontend tidak pernah menerima hash |
| Otorisasi data | Row Level Security per peran (admin/operator/viewer) di `supabase/schema.sql` |
| Kunci frontend | Hanya anon key; `service_role` dilarang |
| Pesan galat masuk | Selalu "Email atau kata sandi salah" agar email tidak dapat ditebak |
| Pembatasan percobaan | 5 kegagalan → akun dikunci 60 detik (mode demo) |
| Umur sesi | 8 jam, setelah itu harus masuk lagi |
| Transport | Firebase Hosting menyajikan via HTTPS |

Catatan jujur: pada **mode demo** verifikasi bcrypt berjalan di peramban, sehingga hash dapat dibaca
lewat DevTools. Itu hanya untuk memperagakan alur tanpa backend. Pada mode Supabase, verifikasi
sepenuhnya di server.

---

## 8. Deploy ke Firebase Hosting

Proyek: **smart-feeding-lele-app** (`.firebaserc` sudah menunjuk ke sana).
Alamat: https://smart-feeding-lele-app.web.app

```bash
firebase login              # sekali saja
firebase use smart-feeding-lele-app
npm run deploy              # build + firebase deploy --only hosting
```

Yang sudah diatur pada `firebase.json`:

- `public: "dist"` — hanya hasil build yang diunggah.
- Rewrite `** → /index.html` agar semua rute React Router dapat dibuka langsung (sudah diuji:
  `/lab/stack` mengembalikan 200).
- `Cache-Control: no-cache` untuk HTML, `immutable` untuk aset ber-hash, plus `nosniff` dan
  `Referrer-Policy`.
- Tidak ada Cloud Functions.

Variabel `VITE_*` dibaca saat **build**, bukan saat runtime. Setelah mengubah `.env`, jalankan
`npm run deploy` ulang. Untuk menambahkan domain kustom: Firebase Console → Hosting → Add custom
domain, lalu ikuti petunjuk DNS.

---

## 9. Simulasi perangkat (tanpa perangkat fisik)

Aplikasi ini dirancang untuk **simulasi penuh**. Tidak ada perangkat keras yang perlu tersambung:
seluruh CRUD berjalan normal, dan perintah yang masuk antrean diproses sendiri oleh perangkat
virtual di dalam aplikasi.

Alurnya meniru sketch ESP32:

```text
perintah dibuat (jadwal / manual)
   -> perangkat virtual mengklaim (status queued -> sent)
   -> servo & timbangan disimulasikan (simulasiPemberian)
   -> feed_transactions dicatat, feed_stock diperbarui
   -> status menjadi done
```

- **Penjadwal** `src/lib/penjadwal.ts` membandingkan jam perangkat dengan tabel `schedules` tiap 30
  detik, lalu memasukkan perintah ke antrean saat waktunya tiba. Satu jadwal menghasilkan paling
  banyak satu perintah per hari; toleransi keterlambatan 30 menit, selebihnya dicatat sebagai
  terlewat agar pakan tidak diberikan di luar kebiasaan kolam.
- Penggerak: `src/lib/perangkatVirtual.ts`, dijalankan `AppShell` selama aplikasi terbuka, memeriksa
  antrean tiap 4 detik. Dapat dijeda dari halaman **Perangkat**.
- Klaim memakai syarat `status = 'queued'` di database, sehingga dua tab tidak memproses perintah
  yang sama dua kali.
- Angka simulasi deterministik per id perintah, jadi hasilnya dapat diulang untuk naskah.
- `persediaanAman()` dipakai untuk pratinjau pada formulir: input tinggi wadah yang dikosongkan
  tidak menyebabkan galat render. `ErrorBoundary` di `main.tsx` mencegah halaman putih kosong bila
  masih ada kesalahan tak terduga.
- Perintah yang tidak diinginkan dapat dibatalkan (status `cancelled`) sebelum sempat diproses.

**Sketch ESP32** (`arduino/smart_feeding_esp32/`) tetap disertakan sebagai dokumentasi perangkat
sesuai Tabel 2, tetapi tidak diperlukan untuk menjalankan aplikasi. Pemetaan pin, pustaka, dan
kalibrasi dijelaskan pada README folder tersebut.

---

## 10. Hasil `npm test`

```
Test Files  14 passed (14)
Tests      158 passed (158)
```

Rincian terbaru ada di `src/data/testSummary.json` dan ditampilkan pada `/lab/testing`. Jalankan
`npm run test:summary` setelah mengubah kode.

| Berkas | Tes |
| --- | --- |
| `src/App.test.tsx` | 6 |
| `src/lib/pendaftaran.test.ts` | 8 |
| `src/lib/penjadwal.test.ts` | 7 |
| `src/lib/db/masterData.test.ts` | 9 |
| `src/lib/perangkatVirtual.test.ts` | 5 |
| `src/lib/password.test.ts` | 14 |
| `src/lib/formulas.test.ts` | 19 |
| `src/lib/commandWorker.test.ts` | 5 |
| `src/lib/markdown.test.ts` | 9 |
| `src/lib/testing.test.ts` | 4 |
| `src/lib/password.test.ts` | 14 |
| `src/ds/stack/Stack.test.ts` | 14 |
| `src/ds/stack/StackViz.test.tsx` | 4 |
| `src/ds/queue/Queue.test.ts` | 10 |
| `src/ds/linkedlist/LinkedList.test.ts` | 15 |
| `src/ds/recursion/Recursive.test.ts` | 13 |
| `src/ds/tree/Tree.test.ts` | 15 |
| `src/ds/graph/Graph.test.ts` | 16 |
| `src/ds/database/Database.test.ts` | 14 |

---

## 11. Asumsi

1. **Mode demo lokal.** Lingkungan pengembangan ini tidak memakai kredensial Supabase, sehingga
   aplikasi berjalan dengan `LocalRepo` yang meniru policy RLS. Kontrak `Repo` sama untuk kedua mode;
   berpindah ke Supabase cukup mengisi `.env`.
2. **Batas toleransi pengujian** ditetapkan sendiri karena naskah masih menandainya
   `[DATA PERLU DIISI]`: selisih jadwal ≤ 5 s, galat takaran ≤ 3%, galat persediaan ≤ 0,01 poin,
   delay ≤ 5 s (ubah di `src/lib/testing.ts`).
3. **Aturan antrean**: timeout 15 s per percobaan, 2 retry (total 3 percobaan), jeda 300 ms.
4. **Laju pakan servo** 24,04 g/detik mengacu pada Fernanda dan Wellem (2022) sebagai titik awal
   simulasi, bukan hasil pengukuran penelitian ini.
5. **Bobot graph** (gudang + 6 kolam, 10 sisi) adalah data contoh denah.
6. **Halaman tree bekerja pada salinan di memori**; insert/delete tidak menulis ke tabel
   `areas`/`ponds`/`feeders`.
7. **Dijkstra memakai min-heap** → O((V + E) log V), berbeda dari Tabel 5 naskah yang menyebut O(V²)
   untuk versi matriks bobot. Perbedaan ini perlu disebut konsisten pada naskah.
8. **Font** Poppins dari Google Fonts; bila offline jatuh ke cadangan sistem tanpa merusak tata letak.

---

## 12. Yang tidak dapat dipenuhi di lingkungan ini

| Syarat | Status | Alasan |
| --- | --- | --- |
| Uji koneksi Wokwi → server HTTPS publik | tidak dijalankan | aplikasi berjalan penuh sebagai simulasi; Wokwi tidak menjamin akses ke host publik |
| Uji dengan perangkat fisik / kolam | tidak dijalankan | di luar cakupan penelitian |
| Pengukuran waktu eksekusi & memori struktur | tidak diukur | kompleksitas yang dilaporkan bersifat teoretis |
| Deploy Firebase & Supabase | belum dijalankan | menunggu akun/proyek; konfigurasi sudah siap |

---

## 13. Catatan desain

Palet **biru/putih** yang mengikuti tema air tambak: latar `#F5F8FB`, permukaan putih, biru aksi
`#0B6FA4`, garis `#DCE6EE`. Oranye `#B54708` hanya untuk peringatan persediaan, merah hanya untuk
tindakan merusak. Sudut 8 px, garis tipis, tanpa gradien, tanpa blob, tanpa emoji, tanpa kartu
berikon tiga serangkai.

Alur kerja mengikuti kebiasaan aplikasi operasional: sidebar dua bagian (Operasional dan
Laboratorium), tabel padat dengan aksi per baris, dialog untuk formulir, dan **dialog konfirmasi
untuk setiap tindakan merusak** (hapus jadwal, dan sejenisnya). Setiap keadaan kosong menyebut
langkah berikutnya secara konkret.

Logo: `public/logo-mark.jpg` (kepala ikan, dipakai di sidebar dan ikon peramban),
`public/logo-lengkap.jpg` (lockup penuh, dipakai di halaman masuk), `public/apple-touch-icon.png`
(180 px). Berkas asli disimpan terpisah dan tidak ikut diunggah ke hosting.

`dokumen/script-demo-video.md` berisi naskah video demo untuk empat orang dengan durasi sama
(masing-masing 01.30), lengkap dengan waktu, narasi, dan aksi di layar.

Tangkapan layar terbaru ada di `tangkapan-layar/`.
