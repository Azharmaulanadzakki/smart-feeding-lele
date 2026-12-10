-- =============================================================================
-- Pembaruan 02 — CRUD persediaan dari aplikasi
--
-- Kapan dijalankan:
--   Sekali, pada database yang dibuat sebelum halaman Persediaan memiliki
--   fitur tambah/hapus catatan. Proyek baru tidak perlu: schema.sql terbaru
--   sudah memuat policy ini.
--
-- Kenapa perlu:
--   Sebelumnya feed_stock hanya memiliki policy SELECT dan UPDATE. Tanpa policy
--   INSERT dan DELETE, tombol "Tambah persediaan" dan "Hapus" akan ditolak RLS
--   (kode 42501) meskipun peran pengguna operator atau admin.
--
-- Aman dijalankan berulang.
-- =============================================================================

drop policy if exists "stok ditambah operator" on public.feed_stock;
create policy "stok ditambah operator" on public.feed_stock
  for insert with check (
    exists (
      select 1 from public.feeders f
      where f.id = feed_stock.feeder_id
        and public.peran_saya(f.farm_id) in ('admin', 'operator')
    )
  );

drop policy if exists "stok dihapus operator" on public.feed_stock;
create policy "stok dihapus operator" on public.feed_stock
  for delete using (
    exists (
      select 1 from public.feeders f
      where f.id = feed_stock.feeder_id
        and public.peran_saya(f.farm_id) in ('admin', 'operator')
    )
  );

-- Periksa hasilnya: harus ada empat policy pada feed_stock.
select policyname, cmd
from pg_policies
where schemaname = 'public' and tablename = 'feed_stock'
order by policyname;
