-- =============================================================================
-- Pembaruan 04 — pendaftaran akun lewat aplikasi
--
-- Kapan dijalankan:
--   Sekali pada proyek Supabase. Proyek baru tidak perlu: schema.sql terbaru
--   sudah memuat fungsi dan trigger ini.
--
-- Kenapa perlu:
--   Pendaftaran Supabase Auth membuat baris di auth.users. Tanpa trigger ini,
--   pengguna baru tidak punya baris farm_members, sehingga login ditolak dengan
--   pesan "Akun ini belum terdaftar pada peternakan".
--
-- Peran awal yang diberikan: viewer (hak paling rendah). Admin dapat menaikkan
-- ke operator dari halaman Pengguna & peran di aplikasi.
--
-- Aman dijalankan berulang.
-- =============================================================================

create or replace function public.anggota_baru_dari_auth()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_farm uuid;
begin
  select id into v_farm from public.farms order by created_at limit 1;

  if v_farm is null then
    return new;
  end if;

  insert into public.farm_members (farm_id, user_id, email, peran)
  values (v_farm, new.id, coalesce(new.email, ''), 'viewer')
  on conflict (farm_id, user_id) do nothing;

  return new;
end
$$;

drop trigger if exists pada_pengguna_baru on auth.users;
create trigger pada_pengguna_baru
  after insert on auth.users
  for each row execute function public.anggota_baru_dari_auth();

-- Periksa hasilnya: harus ada satu trigger pada auth.users.
select tgname, tgrelid::regclass as tabel
from pg_trigger
where tgname = 'pada_pengguna_baru'
  and not tgisinternal;
