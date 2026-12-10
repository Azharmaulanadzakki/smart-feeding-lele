# Linked list — riwayat transaksi pemberian pakan

## Tujuan

Linked list mengelola riwayat transaksi yang jumlahnya terus bertambah. Setiap simpul menyimpan satu
rekaman transaksi: waktu, kolam, takaran terjadwal, takaran terukur, galat, dan delay. Struktur ini
memenuhi kebutuhan **KF-04** (Menyimpan riwayat pemberian pakan).

## Mengapa linked list, bukan array

Jumlah transaksi tidak diketahui di awal dan terus bertambah. Pada array, penambahan di awal
menuntut pergeseran seluruh elemen (O(n)); pada linked list, penambahan di head hanya menyambungkan
satu pointer (O(1)). Simpul juga dapat dihapus tanpa menyisakan ruang kosong seperti pada array
berkapasitas tetap.

## Operasi

| Operasi | Arti | Kompleksitas |
| --- | --- | --- |
| `insertHead(v)` | Tambah simpul di awal | O(1) |
| `insertAt(i, v)` | Sisip pada posisi ke-i | O(n) |
| `delete(v)` | Hapus simpul pertama yang cocok | O(n) |
| `deleteAt(i)` | Hapus simpul posisi ke-i | O(n) |
| `search(v)` | Cari posisi simpul | O(n) |
| `traverse()` | Telusuri seluruh simpul | O(n) |

Ruang O(n). Tidak ada array yang dipakai sebagai pengganti daftar: simpul dan pointer `next`
ditulis eksplisit.

## Pseudocode

```text
insertHead(v):
  baru <- Node(v)
  baru.next <- head
  head <- baru
  size <- size + 1

delete(v):
  sebelumnya <- null
  kini <- head
  selama kini bukan null:
    jika kini.value = v:
      jika sebelumnya = null: head <- kini.next
      selain itu: sebelumnya.next <- kini.next
      size <- size - 1
      kembalikan benar
    sebelumnya <- kini
    kini <- kini.next
  kembalikan salah
```

## Sinkronisasi dengan tabel

Struktur di memori tidak bertahan setelah aplikasi ditutup. Karena itu linked list berfungsi sebagai
**lapisan kerja** yang dibangun dari tabel `feed_transactions`:

- `Muat dari database` menyalin baris menjadi simpul, terbaru di head.
- `insertHead` / `insertAt` membuat baris transaksi lebih dulu, lalu menyisipkan simpulnya.
- `delete` hanya melepas simpul dari daftar; baris di database tetap ada. Penghapusan permanen
  diatur policy RLS (hanya admin).

## Skenario uji (Tabel 4)

Tiga transaksi ditambah, satu dihapus, lalu ditelusuri. Hasil yang diharapkan: transaksi terbaru
tampil pertama, dan simpul terhapus tidak muncul.

```text
insertHead TRX-001, TRX-002, TRX-003
traverse -> [TRX-003, TRX-002, TRX-001]
delete TRX-002
traverse -> [TRX-003, TRX-001]
```

## Keterbatasan

- Pencarian bersifat linear. Untuk riwayat sangat panjang, pencarian sebaiknya dialihkan ke indeks
  database; linked list dipakai untuk menampilkan riwayat terbaru dengan batas jumlah simpul.
- Tidak ada operasi prev: penghapusan memerlukan penelusuran dari head.
- Daftar tidak otomatis menyegarkan diri bila pengguna lain menambah transaksi.
