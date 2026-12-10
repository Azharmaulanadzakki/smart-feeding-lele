-- =============================================================================
-- Pembaruan 01 — status "cancelled" pada device_commands
--
-- Kapan dijalankan:
--   Bila database sudah dibuat dengan schema.sql versi sebelumnya, jalankan
--   berkas ini SEKALI di SQL Editor. Proyek baru tidak perlu: schema.sql
--   terbaru sudah memuat status ini.
--
-- Kenapa perlu:
--   Perintah yang masih menunggu (queued) dapat dibatalkan operator sebelum
--   diambil perangkat. Tanpa status ini, perintah yang batal akan tercatat
--   sebagai "failed" sehingga metrik kegagalan jadi menyesatkan.
--
-- Aman dijalankan berulang.
-- =============================================================================

alter table public.device_commands
  drop constraint if exists device_commands_status_check;

alter table public.device_commands
  add constraint device_commands_status_check
  check (status in ('queued', 'sent', 'done', 'failed', 'cancelled'));

-- Periksa hasilnya: constraint harus memuat kelima status.
select conname, pg_get_constraintdef(oid) as definisi
from pg_constraint
where conrelid = 'public.device_commands'::regclass
  and conname = 'device_commands_status_check';
