-- =============================================================================
-- Menautkan pengguna Supabase Auth ke keanggotaan peternakan.
--
-- URUTAN PEMAKAIAN
--   1. Jalankan supabase/schema.sql (membuat tabel, RLS, dan data seed).
--   2. Buat pengguna di Dashboard -> Authentication -> Users:
--        admin@tambak.id     (kata sandi bebas, minimal 8 karakter)
--        operator@tambak.id
--        viewer@tambak.id
--      atau minta pengguna mendaftar sendiri bila pendaftaran diaktifkan.
--   3. Jalankan berkas ini di SQL Editor. Baris farm_members akan ditautkan
--      ke auth.users berdasarkan kesamaan email, sehingga tidak perlu menyalin
--      UUID satu per satu.
--
-- Berkas ini aman dijalankan berulang: baris yang sudah tertaut tidak berubah.
-- =============================================================================

-- 1. Tautkan berdasarkan email.
update public.farm_members m
set user_id = u.id
from auth.users u
where lower(u.email) = lower(m.email)
  and m.user_id <> u.id;

-- 2. Tautkan juga pengguna yang belum punya baris keanggotaan sama sekali.
--    Peran default: operator. Ubah bila perlu.
insert into public.farm_members (farm_id, user_id, email, peran)
select
  f.id,
  u.id,
  u.email,
  'operator'
from auth.users u
cross join (select id from public.farms order by created_at limit 1) f
where not exists (
  select 1 from public.farm_members m where m.user_id = u.id
)
  and u.email is not null;

-- 3. Aktifkan foreign key ke auth.users, tetapi hanya bila semua baris sudah
--    tertaut. Bila masih ada yang menggantung, beri pemberitahuan agar tidak
--    gagal dengan pesan constraint yang membingungkan.
do $$
begin
  if exists (
    select 1
    from public.farm_members m
    left join auth.users u on u.id = m.user_id
    where u.id is null
  ) then
    raise notice 'Masih ada farm_members tanpa pengguna Auth. Buat pengguna dengan email yang sama, lalu jalankan ulang berkas ini.';
  elsif not exists (
    select 1 from pg_constraint where conname = 'farm_members_user_fk'
  ) then
    alter table public.farm_members
      add constraint farm_members_user_fk
      foreign key (user_id) references auth.users(id) on delete cascade;
    raise notice 'Foreign key farm_members_user_fk diaktifkan.';
  end if;
end
$$;

-- 4. Periksa hasilnya. Harusnya setiap baris punya user_id yang cocok
--    dengan salah satu pengguna Auth, dan perannya sesuai harapan.
select
  m.email,
  m.peran,
  m.user_id,
  (u.id is not null) as tertaut
from public.farm_members m
left join auth.users u on u.id = m.user_id
order by m.peran, m.email;
