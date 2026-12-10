# Graph — lokasi peternakan dan jalur distribusi

## Tujuan

Memodelkan hubungan lokasi antarkolam dan gudang pakan, lalu menentukan jalur terpendek bagi
operator menuju lokasi pemeriksaan atau pengisian ulang. Struktur ini memenuhi kebutuhan **KF-09**.

## Representasi

Adjacency list: `Map` dari id titik ke daftar sisi `{ to, weight }`. Bobot adalah jarak tempuh dalam
meter. Graf contoh bersifat tidak berarah karena jalan tambak dapat dilalui dua arah; opsi berarah
tetap tersedia pada `addEdge`.

Contoh data: satu gudang pakan (G) dan enam kolam (K1–K6) dengan 10 sisi.

| Sisi | Jarak (m) |
| --- | --- |
| G–K1 | 40 |
| G–K2 | 75 |
| K1–K2 | 50 |
| K1–K3 | 35 |
| K2–K3 | 28 |
| K2–K5 | 60 |
| K3–K4 | 24 |
| K4–K5 | 30 |
| K4–K6 | 52 |
| K5–K6 | 26 |

## Operasi

| Operasi | Arti | Kompleksitas |
| --- | --- | --- |
| `addVertex(id)` | Tambah titik | O(1) |
| `addEdge(a, b, w)` | Tambah sisi berbobot | O(derajat simpul) |
| `removeVertex(id)` | Hapus titik dan sisi yang menyentuhnya | O(V + E) |
| `removeEdge(a, b)` | Hapus sisi | O(derajat simpul) |
| `bfs(start)` | Telusuri per tingkat | O(V + E) |
| `dfs(start)` | Telusuri sedalam mungkin | O(V + E) |
| `dijkstra(start, tujuan)` | Jalur terpendek berbobot | O((V + E) log V) |

Dijkstra memakai **min-heap** untuk mengambil titik berjarak terkecil. Setiap langkah relaksasi
direkam sehingga dapat disorot pada visualisasi.

## Pseudocode Dijkstra

```text
dijkstra(s, t):
  untuk setiap v: jarak[v] <- tak hingga, sebelumnya[v] <- null
  jarak[s] <- 0
  heap.push(s, 0)
  selama heap tidak kosong:
    (u, d) <- heap.pop()
    jika u sudah final: lanjut
    tandai u final
    jika u = t: berhenti
    untuk setiap sisi (u -> v, w):
      kandidat <- jarak[u] + w
      jika kandidat < jarak[v]:
        jarak[v] <- kandidat
        sebelumnya[v] <- u
        heap.push(v, kandidat)
        catat langkah relaksasi (diperbaiki)
      selain itu:
        catat langkah relaksasi (tidak diperbaiki)
  susun jalur dengan menelusuri sebelumnya dari t
```

## Hasil yang diharapkan (Tabel 4)

Jalur terpendek gudang → Kolam B3:

```text
G -> K1 (40) -> K3 (35) -> K4 (24) -> K6 (52) = 151 m
```

Pembanding yang sengaja menjebak: jalur K4–K5–K6 berjumlah 30 + 26 = 56 m, lebih panjang daripada
K4–K6 langsung 52 m. Dijkstra memilih yang langsung. Jalur G–K2–K5–K6 = 75 + 60 + 26 = 161 m juga
kalah.

## Catatan kompleksitas

Pada naskah, Tabel 5 mencantumkan O(V²) untuk Dijkstra dengan **matriks bobot**. Implementasi di
aplikasi ini memakai **adjacency list + min-heap**, sehingga kompleksitasnya O((V + E) log V) —
lebih baik untuk graf renggang seperti denah tambak. Perbedaan ini perlu disebut konsisten saat
menulis naskah.

## Keterbatasan

- Dijkstra menghasilkan jalur terpendek ke **satu** tujuan, bukan urutan kunjungan optimal untuk
  banyak kolam sekaligus (itu masalah TSP).
- Bobot bersifat statis. Kondisi lapangan seperti jalur tergenang atau sedang diperbaiki tidak
  dimodelkan.
- Bobot harus positif; `addEdge` menolak bobot nol atau negatif.
