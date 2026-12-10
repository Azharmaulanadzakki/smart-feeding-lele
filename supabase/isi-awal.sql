-- =============================================================================
-- Mengisi master data awal pada peternakan yang sudah ada.
--
-- Dipakai setelah supabase/kosongkan-data.sql, atau pada instalasi baru yang
-- ingin mulai dari struktur minimal. Akun dan peran tidak disentuh.
--
-- Hasil: 1 area, 2 kolam, 2 feeder, 2 jadwal, dan catatan persediaan awal.
-- Aman dijalankan berulang: bila area sudah ada, tidak ada yang ditambahkan.
-- =============================================================================

do $$
declare
  v_farm  uuid;
  v_area  uuid;
  v_kolam1 uuid;
  v_kolam2 uuid;
  v_feed1 uuid;
  v_feed2 uuid;
begin
  select id into v_farm from public.farms order by created_at limit 1;

  if v_farm is null then
    raise exception 'Belum ada baris pada tabel farms. Jalankan schema.sql terlebih dahulu.';
  end if;

  if exists (select 1 from public.areas where farm_id = v_farm) then
    raise notice 'Master data sudah ada. Tidak ada yang ditambahkan.';
    return;
  end if;

  insert into public.areas (farm_id, nama, kode)
  values (v_farm, 'Area Utama', 'U')
  returning id into v_area;

  insert into public.ponds (farm_id, area_id, nama, jumlah_ikan)
  values (v_farm, v_area, 'Kolam 1', 3000)
  returning id into v_kolam1;

  insert into public.ponds (farm_id, area_id, nama, jumlah_ikan)
  values (v_farm, v_area, 'Kolam 2', 2500)
  returning id into v_kolam2;

  insert into public.feeders (farm_id, pond_id, nama, device_key)
  values (v_farm, v_kolam1, 'Feeder 1', 'esp32-01')
  returning id into v_feed1;

  insert into public.feeders (farm_id, pond_id, nama, device_key)
  values (v_farm, v_kolam2, 'Feeder 2', 'esp32-02')
  returning id into v_feed2;

  insert into public.schedules (farm_id, pond_id, feeder_id, waktu, takaran_g, aktif) values
    (v_farm, v_kolam1, v_feed1, '06:00', 250, true),
    (v_farm, v_kolam2, v_feed2, '17:00', 220, true);

  -- H = 60 cm; jarak awal menunjukkan persediaan sekitar 70% dan 50%.
  insert into public.feed_stock (feeder_id, tinggi_wadah_cm, jarak_cm) values
    (v_feed1, 60, 18.0),
    (v_feed2, 60, 30.0);

  raise notice 'Master data awal dibuat: 1 area, 2 kolam, 2 feeder, 2 jadwal.';
end
$$;

select p.nama as kolam, f.nama as feeder, f.device_key,
       coalesce(s.takaran_g, 0) as takaran_g, s.waktu,
       round(st.persen, 1) as persediaan_persen
from public.ponds p
join public.feeders f on f.pond_id = p.id
left join public.schedules s on s.feeder_id = f.id
left join public.feed_stock st on st.feeder_id = f.id
order by p.nama;
