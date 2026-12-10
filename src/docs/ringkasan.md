# Dokumentasi algoritma

Halaman ini memuat catatan algoritma untuk tujuh struktur data yang dipetakan pada fitur Smart
Feeding, ditambah rumus yang wajib dipakai sistem. Setiap struktur berada pada folder sendiri di
`src/ds/<nama>/` berisi kelas, unit test, contoh data, visualisasi, halaman demo, dan berkas
dokumentasi ini.

## Peta struktur ke kebutuhan

| Kode | Kebutuhan | Struktur | Halaman |
| --- | --- | --- | --- |
| KF-04 | Riwayat pemberian pakan | Linked list | `/history` |
| KF-05 | Membatalkan perubahan konfigurasi terakhir | Stack | `/stack` |
| KF-06 | Mengantrekan perintah antarkolam | Queue | `/queue` |
| KF-07 | Total penggunaan pakan | Rekursif | `/feed-usage` |
| KF-08 | Hierarki peternakan | Tree | `/farm-tree` |
| KF-09 | Jalur operator | Graph | `/route` |
| KF-10 | Data banyak pengguna | Database | `/db` |

## Ringkasan kompleksitas

| Struktur | Operasi | Kompleksitas |
| --- | --- | --- |
| Stack | push, pop, peek | O(1) |
| Queue | enqueue, dequeue | O(1) |
| Linked list | insert di head; search | O(1); O(n) |
| Rekursif | total pada n simpul | O(n) waktu, O(h) ruang |
| Tree | traversal n simpul | O(n) |
| Graph | Dijkstra dengan min-heap | O((V + E) log V) |
| Database | query dengan indeks | O(log n) per lookup |

Angka pada tabel ini bersifat teoretis, bukan hasil pengukuran waktu eksekusi.

## Rumus

**Persediaan pakan (Persamaan 1)**

```text
S = ((H - d) / H) x 100%
```

H = jarak sensor ke dasar wadah saat kosong (cm); d = jarak yang terbaca (cm). Hasil dijepit pada
0–100%. Implementasi: `stockPercent()` di `src/lib/formulas.ts`, diuji pada `formulas.test.ts`.

**Galat takaran (Persamaan 2)**

```text
E = |W_terukur - W_target| / W_target x 100%
```

Implementasi: `portionErrorPct()`. Kedua fungsi melempar `RangeError` bila pembagi nol atau negatif,
sehingga data sensor yang rusak tidak menghasilkan angka menyesatkan.

## Alur ujung ke ujung

```text
jadwal (RTC)  ->  enqueue device_commands  ->  worker ambil perintah
              ->  status sent  ->  perangkat membuka servo & menimbang
              ->  status done + feed_transactions + feed_stock
```

Aplikasi ini berjalan penuh sebagai simulasi. Perangkat virtual di dalam aplikasi memeriksa antrean
tiap empat detik, mengklaim perintah (`queued` → `sent`), menjalankan `simulasiPemberian()`, lalu
menutupnya sebagai `done` sambil mencatat transaksi dan memperbarui persediaan. Tidak ada perangkat
fisik yang diperlukan; seluruh CRUD berjalan normal.

## Catatan tentang Wokwi

Wokwi menjalankan sketch di dalam peramban dan tidak menjamin akses ke server HTTPS publik. Karena
itu jalur utama aplikasi ini adalah **simulasi penuh di dalam web**: perangkat virtual memproses
antrean tanpa perangkat keras. Sketch ESP32 pada `arduino/smart_feeding_esp32/` disertakan sebagai
dokumentasi perangkat sesuai Tabel 2 dan dapat dipakai bila endpoint publik tersedia.

## Batasan yang perlu dinyatakan di naskah

- Pengujian dilakukan pada simulasi, bukan perangkat fisik atau kolam sesungguhnya.
- Mekanik pelepasan pelet, derau load cell, dan permukaan pakan tidak rata tidak dimodelkan.
- Pengaruh terhadap pertumbuhan ikan dan rasio konversi pakan tidak diukur.
- Kinerja struktur data pada data besar tidak diukur; angka kompleksitas bersifat teoretis.
