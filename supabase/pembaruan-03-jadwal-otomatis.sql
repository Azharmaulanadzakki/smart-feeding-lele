-- =============================================================================
-- Pembaruan 03 — jadwal dijalankan pada jam sebenarnya
--
-- Kapan dijalankan:
--   Sekali, pada database yang dibuat sebelum penjadwal otomatis ada.
--   Proyek baru tidak perlu: schema.sql terbaru sudah memuat kolom ini.
--
-- Kenapa perlu:
--   Penjadwal membandingkan jam perangkat dengan tabel schedules, lalu membuat
--   perintah pada antrean. Dua kolom di bawah dipakai untuk menandai perintah
--   mana yang berasal dari jadwal mana, dan pada tanggal berapa. Indeks unik
--   memastikan satu jadwal hanya menghasilkan satu perintah per hari, bahkan
--   bila dua tab aplikasi terbuka bersamaan.
--
-- Aman dijalankan berulang.
-- =============================================================================

alter table public.device_commands
  add column if not exists schedule_id uuid references public.schedules(id) on delete set null;

alter table public.device_commands
  add column if not exists run_date date;

create unique index if not exists ux_perintah_jadwal_harian
  on public.device_commands (schedule_id, run_date)
  where schedule_id is not null;

-- Periksa hasilnya: dua kolom baru harus muncul.
select column_name, data_type, is_nullable
from information_schema.columns
where table_schema = 'public'
  and table_name = 'device_commands'
  and column_name in ('schedule_id', 'run_date')
order by column_name;
