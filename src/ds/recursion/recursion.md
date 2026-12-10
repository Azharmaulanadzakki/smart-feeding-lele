# Rekursif — total penggunaan pakan

## Tujuan

Menghitung total penggunaan pakan pada tingkat kolam, area, dan peternakan. Hierarki yang bersarang
secara alami diselesaikan dengan pemanggilan fungsi terhadap simpul anak. Struktur ini memenuhi
kebutuhan **KF-07** bersama tree.

## Definisi (Persamaan 3)

```text
T(n) = u(n)                  jika n adalah kolam
T(n) = Σ T(c), c ∈ anak(n)   jika n adalah area atau peternakan
```

`u(n)` adalah pakan yang tercatat pada kolam n. Pada sistem ini, `u(n)` diambil dari jumlah
`measured_g` transaksi kolam tersebut.

## Fungsi

| Fungsi | Arti | Kompleksitas |
| --- | --- | --- |
| `recursiveTotal(n)` | Total pakan pada simpul n | O(n) waktu, O(h) ruang |
| `recursiveTotalTrace(n)` | Sama, sekaligus merekam pohon pemanggilan | O(n) waktu, O(n) ruang jejak |
| `recursiveCount(n)` | Jumlah simpul per tipe | O(n) |
| `recursiveDepth(n)` | Kedalaman pohon | O(n) |

## Pseudocode

```text
recursiveTotal(n):
  jika n.tipe = "kolam":            // kasus dasar
    kembalikan n.pakan
  total <- 0
  untuk setiap anak pada n:        // kasus rekursif
    total <- total + recursiveTotal(anak)
  kembalikan total
```

## Pohon pemanggilan

Halaman `/feed-usage` menampilkan setiap pemanggilan sebagai satu baris, menjorok sesuai kedalaman
rekursi. Urutan yang ditampilkan adalah **urutan penyelesaian** (post-order), yaitu saat nilai
dikembalikan ke pemanggil. Contoh untuk pohon uji:

```text
d3  POND-1  kolam    -> 250 g   (kasus dasar)
d3  POND-2  kolam    -> 220 g   (kasus dasar)
d2  AREA-U  area     -> 470 g   (rekursif, 2 anak)
d3  POND-4  kolam    -> 280 g   (kasus dasar)
d2  AREA-S  area     -> 280 g   (rekursif, 1 anak)
d1  FARM-1  peternakan -> 750 g (rekursif, 2 anak)
```

Kedalaman maksimum 3 berarti tumpukan rekursi paling dalam tiga tingkat. Untuk hierarki empat
tingkat (peternakan, area, kolam, feeder), risiko kedalaman berlebih sangat rendah.

## Skenario uji (Tabel 4)

Total area harus sama dengan jumlah total kolam anaknya; total peternakan sama dengan jumlah total
area.

```text
T(Area Utara)   = 250 + 220      = 470 g
T(Area Selatan) = 280            = 280 g
T(Peternakan)   = 470 + 280      = 750 g
```

## Catatan desain

Penjumlahan yang sama dapat dilakukan dengan agregasi SQL (`SUM` dan `GROUP BY`). Rekursi dipilih
bukan karena satu-satunya cara, tetapi karena bentuk fungsi mengikuti bentuk hierarki sehingga
mudah ditelusuri dan diajarkan. Pada produksi, agregasi database lebih hemat untuk data besar.

## Keterbatasan

- Rekursi bekerja pada pohon di memori; bila data berubah di database, pohon harus dibangun ulang.
- `recursiveTotalTrace` menyimpan seluruh jejak sehingga memori O(n); versi tanpa jejak cukup O(h).
- Tidak ada memoization karena setiap simpul hanya dikunjungi sekali.
