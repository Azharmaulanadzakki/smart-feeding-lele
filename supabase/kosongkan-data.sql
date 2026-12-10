-- =============================================================================
-- Mengosongkan seluruh data operasional, menyisakan akun dan peran.
--
-- Yang DIHAPUS : area, kolam, feeder, jadwal, persediaan, transaksi,
--                perintah, dan riwayat konfigurasi.
-- Yang DIPERTAHANKAN : farms (peternakan) dan farm_members (peran pengguna),
--                serta pengguna di Authentication.
--
-- Setelah ini aplikasi tampil seperti instalasi baru: dashboard kosong,
-- belum ada kolam maupun feeder. Untuk mengisi master data kembali, jalankan
-- supabase/isi-awal.sql.
--
-- PERINGATAN: tindakan ini permanen. Jalankan hanya bila data memang boleh hilang.
-- =============================================================================

begin;

delete from public.config_history;
delete from public.device_commands;
delete from public.feed_transactions;
delete from public.feed_stock;
delete from public.schedules;
delete from public.feeders;
delete from public.ponds;
delete from public.areas;

commit;

-- Periksa hasilnya: semua harus 0 kecuali farms dan farm_members.
select 'farms' as tabel, count(*) from public.farms
union all select 'farm_members', count(*) from public.farm_members
union all select 'areas', count(*) from public.areas
union all select 'ponds', count(*) from public.ponds
union all select 'feeders', count(*) from public.feeders
union all select 'schedules', count(*) from public.schedules
union all select 'feed_stock', count(*) from public.feed_stock
union all select 'feed_transactions', count(*) from public.feed_transactions
union all select 'device_commands', count(*) from public.device_commands
union all select 'config_history', count(*) from public.config_history;
