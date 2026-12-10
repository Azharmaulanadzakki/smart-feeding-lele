# Database multi-pengguna

## Tujuan

Menyimpan data pengguna, peternakan, area, kolam, feeder, jadwal, persediaan, transaksi, dan perintah
secara persisten dan terbagi antarpengguna. Struktur ini memenuhi kebutuhan **KF-10**.

Berbeda dari enam struktur sebelumnya, "struktur data" di sini adalah **basis data relasional**
beserta aturan aksesnya — bukan struktur di memori. Perbandingan ini disengaja: naskah memetakan
tujuh struktur pada tujuh kebutuhan, dan yang ketujuh adalah persistensi multi-pengguna.

## Skema tabel

| Tabel | Isi | Kunci asing |
| --- | --- | --- |
| `farms` | Peternakan | — |
| `farm_members` | Keanggotaan dan peran | `farm_id`, `user_id` |
| `areas` | Area di dalam peternakan | `farm_id` |
| `ponds` | Kolam | `farm_id`, `area_id` |
| `feeders` | Perangkat feeder | `farm_id`, `pond_id` |
| `schedules` | Waktu dan takaran | `farm_id`, `pond_id`, `feeder_id` |
| `feed_stock` | Persediaan (jarak, persen) | `feeder_id` |
| `feed_transactions` | Riwayat pemberian | `farm_id`, `pond_id`, `feeder_id` |
| `device_commands` | Antrean perintah | `farm_id`, `pond_id`, `feeder_id` |
| `config_history` | Snapshot konfigurasi (stack) | `farm_id`, `user_id` |

Berkas lengkap: `supabase/schema.sql` (dapat dijalankan ulang).

## Operasi

CRUD penuh pada jadwal dan persediaan, ditambah dua query khusus:

**1. Relational query** — menggabungkan jadwal, kolam, area, dan feeder:

```sql
select s.id, s.waktu, s.takaran_g, s.aktif,
       p.nama as pond_nama, a.nama as area_nama,
       f.nama as feeder_nama, f.device_key
from schedules s
join ponds  p on p.id = s.pond_id
join areas  a on a.id = p.area_id
join feeders f on f.id = s.feeder_id
where s.farm_id = $1
order by s.waktu;
```

**2. Agregasi per peternakan** — jumlah kolam, feeder, jadwal aktif, total pakan, rata-rata galat:

```sql
select count(distinct p.id) as jumlah_kolam,
       count(distinct f.id) as jumlah_feeder,
       count(distinct s.id) filter (where s.aktif) as jumlah_jadwal_aktif,
       coalesce(sum(t.measured_g), 0) as total_pakan_g,
       coalesce(avg(t.error_pct), 0) as rata_galat_persen
from farms fa
left join ponds p on p.farm_id = fa.id
...
```

Fungsi SQL-nya: `agregat_peternakan(p_farm_id uuid)`.

## Row Level Security

Hak akses tidak diperiksa di frontend, melainkan di server melalui policy. Setiap policy memakai
`farm_members` untuk menentukan apakah pengguna berhak atas baris tersebut.

| Peran | Baca | Tulis operasional | Hapus jadwal | Kelola anggota |
| --- | --- | --- | --- | --- |
| viewer | ya | tidak | tidak | tidak |
| operator | ya | ya | tidak | tidak |
| admin | ya | ya | ya | ya |

Contoh policy:

```sql
create policy "jadwal terbaca anggota"
  on schedules for select
  using (exists (
    select 1 from farm_members m
    where m.farm_id = schedules.farm_id
      and m.user_id = auth.uid()
  ));

create policy "jadwal ditulis operator ke atas"
  on schedules for insert
  with check (exists (
    select 1 from farm_members m
    where m.farm_id = schedules.farm_id
      and m.user_id = auth.uid()
      and m.peran in ('admin', 'operator')
  ));
```

## Menampilkan penolakan RLS

Halaman `/db` menyediakan tombol yang **sengaja** melanggar policy. Ketika ditolak, PostgreSQL
mengembalikan SQLSTATE `42501` dengan pesan `new row violates row-level security policy for table
"schedules"`. Pesan itu ditampilkan apa adanya di kotak peringatan.

Pada mode demo (tanpa Supabase), perilaku ini ditiru oleh `assertBoleh()` di
`src/ds/database/Database.ts`, yang melempar `RlsError` dengan kode dan format pesan yang sama.
Matriks pada berkas itu harus dijaga sama dengan policy di `schema.sql`.

## Skenario uji (Tabel 4)

Dua pengguna berperan berbeda. Hasil yang diharapkan: hak akses sesuai peran, dan data tetap ada
setelah aplikasi dimuat ulang.

```text
admin    : insert, update, delete schedules -> berhasil
operator : insert, update -> berhasil ; delete -> 42501
viewer   : insert -> 42501 ; select -> berhasil
muat ulang halaman -> baris yang dibuat admin masih ada
```

## Keterbatasan

- Penanganan akses bersamaan (dua operator mengubah jadwal yang sama) belum diimplementasikan.
- Kredensial ditangani Supabase Auth; pada mode demo kata sandi hanya ada di peramban dan tidak
  boleh dipakai untuk data nyata.
- `service_role` key tidak boleh berada di frontend karena akan melewati seluruh policy.
