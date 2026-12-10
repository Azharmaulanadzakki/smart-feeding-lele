# Tree — hierarki peternakan, area, kolam, feeder

## Tujuan

Mengorganisasikan peternakan sebagai akar, area sebagai cabang, kolam sebagai cabang/daun, dan
perangkat feeder sebagai daun. Struktur ini memenuhi kebutuhan **KF-08** (Menampilkan hierarki
peternakan, area, kolam, dan feeder).

## Pohon umum (n-ary), bukan BST

Hubungan induk–anak di sini bersifat satu-ke-banyak: satu peternakan punya beberapa area, satu area
punya beberapa kolam, satu kolam punya satu feeder. Karena itu dipakai pohon umum di mana setiap
simpul boleh memiliki banyak anak, dan urutan anak mengikuti urutan penyisipan.

Konsekuensinya penting untuk klaim kompleksitas: **tidak ada jaminan O(log n)**, karena pohon ini
bukan pohon pencarian biner dan tidak memiliki aturan pengurutan. Masalah ketidakseimbangan pohon
yang biasa dibahas pada BST juga tidak berlaku. Semua operasi pencarian bersifat O(n).

## Struktur simpul

```ts
interface TreeNode {
  id: string;
  type: 'farm' | 'area' | 'pond' | 'feeder';
  nama: string;
  children: TreeNode[];
  pakan_g?: number; // hanya untuk kolam
}
```

## Operasi

| Operasi | Arti | Kompleksitas |
| --- | --- | --- |
| `insert(parentId, node)` | Tambah simpul sebagai anak | O(n) — induk dicari dulu |
| `delete(id)` | Hapus simpul beserta seluruh turunannya | O(n) |
| `search(id)` | Cari simpul berdasarkan id | O(n) |
| `preorder()` | Akar → anak kiri ke kanan | O(n) |
| `postorder()` | Anak lebih dulu, akar terakhir | O(n) |
| `levelOrder()` | Per tingkat (BFS) | O(n) |
| `depth()` | Kedalaman pohon | O(n) |

## Pseudocode

```text
delete(id):
  jika id = akar: lempar galat        // akar tidak boleh dihapus
  induk <- findParent(id)
  jika induk = null: kembalikan salah
  induk.children <- induk.children tanpa simpul ber-id
  kembalikan benar                    // subtree ikut hilang bersama induknya
```

Penghapusan subtree tidak perlu menelusuri turunan satu per satu: memutus pointer dari induk sudah
membuat seluruh turunan tidak lagi terjangkau.

## Tampilan

Halaman `/farm-tree` menggambar pohon sebagai SVG. Setiap simpul dapat diklik untuk membuka atau
menutup cabangnya; jumlah anak yang tersembunyi ditandai `+n`. Tombol "Tutup semua cabang" dan
"Buka semua" membantu melihat bentuk keseluruhan pada layar kecil.

## Skenario uji (Tabel 4)

Area dan kolam ditambah, lalu satu area dihapus. Hasil yang diharapkan: seluruh turunannya ikut
terhapus dan hierarki tampil benar.

```text
awal   : FARM-1 -> AREA-U -> {POND-1, POND-2}, AREA-S -> {POND-4}   (6 simpul)
hapus  : AREA-U
akhir  : FARM-1 -> AREA-S -> {POND-4}                                (3 simpul)
```

## Keterbatasan

- Halaman demo bekerja pada salinan pohon di memori; penambahan dan penghapusan tidak menulis ke
  tabel `areas`/`ponds`/`feeders`. Hierarki asli dibangun ulang dari database saat halaman dimuat.
- Pencarian id linear; untuk data besar, id sebaiknya diindeks pada peta terpisah.
- Tidak ada operasi pindah simpul (reparent) pada purwarupa ini.
