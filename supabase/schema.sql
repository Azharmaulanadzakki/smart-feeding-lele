-- =============================================================================
-- Smart Feeding Ikan Lele — skema database (Supabase / PostgreSQL)
--
-- Berkas ini dapat dijalankan ulang: seluruh objek dibuat ulang dari nol.
-- PERINGATAN: menjalankan ulang akan MENGHAPUS data yang ada.
--
-- Cara pakai:
--   1. Buka Supabase Dashboard -> SQL Editor.
--   2. Tempel seluruh isi berkas ini, lalu Run.
--   3. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY pada .env aplikasi.
--
-- Yang tercakup: 10 tabel, relasi kunci asing, kolom terhitung untuk kedua
-- rumus (Persamaan 1 dan 2), view gabungan, fungsi agregasi, policy RLS per
-- peran (admin/operator/viewer), dan data seed.
-- =============================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------- bersihkan
drop view if exists public.v_jadwal_lengkap cascade;
drop function if exists public.agregat_peternakan(uuid) cascade;
drop function if exists public.peran_saya(uuid) cascade;
drop function if exists public.anggota(uuid) cascade;
drop function if exists public.set_updated_at() cascade;

drop table if exists public.config_history cascade;
drop table if exists public.device_commands cascade;
drop table if exists public.feed_transactions cascade;
drop table if exists public.feed_stock cascade;
drop table if exists public.schedules cascade;
drop table if exists public.feeders cascade;
drop table if exists public.ponds cascade;
drop table if exists public.areas cascade;
drop table if exists public.farm_members cascade;
drop table if exists public.farms cascade;

-- ------------------------------------------------------------------- tabel
create table public.farms (
  id          uuid primary key default gen_random_uuid(),
  nama        text not null,
  lokasi      text not null default '',
  created_at  timestamptz not null default now()
);

create table public.farm_members (
  id          uuid primary key default gen_random_uuid(),
  farm_id     uuid not null references public.farms(id) on delete cascade,
  user_id     uuid not null,
  email       text not null,
  peran       text not null check (peran in ('admin', 'operator', 'viewer')),
  created_at  timestamptz not null default now(),
  unique (farm_id, user_id)
);

comment on column public.farm_members.user_id is
  'Mengacu ke auth.users(id). Sengaja tanpa foreign key agar berkas ini dapat dijalankan pada proyek baru sebelum pengguna auth dibuat. Setelah pengguna ada, aktifkan constraint pada bagian AKHIR berkas.';

create table public.areas (
  id          uuid primary key default gen_random_uuid(),
  farm_id     uuid not null references public.farms(id) on delete cascade,
  nama        text not null,
  kode        text not null default '',
  unique (farm_id, kode)
);

create table public.ponds (
  id          uuid primary key default gen_random_uuid(),
  farm_id     uuid not null references public.farms(id) on delete cascade,
  area_id     uuid references public.areas(id) on delete set null,
  nama        text not null,
  jumlah_ikan integer not null default 0 check (jumlah_ikan >= 0)
);

create table public.feeders (
  id          uuid primary key default gen_random_uuid(),
  farm_id     uuid not null references public.farms(id) on delete cascade,
  pond_id     uuid not null references public.ponds(id) on delete cascade,
  nama        text not null,
  device_key  text not null unique,
  created_at  timestamptz not null default now()
);

create table public.schedules (
  id          uuid primary key default gen_random_uuid(),
  farm_id     uuid not null references public.farms(id) on delete cascade,
  pond_id     uuid not null references public.ponds(id) on delete cascade,
  feeder_id   uuid not null references public.feeders(id) on delete cascade,
  waktu       time not null,
  takaran_g   numeric(8,1) not null check (takaran_g > 0),
  aktif       boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.feed_stock (
  id               uuid primary key default gen_random_uuid(),
  feeder_id        uuid not null unique references public.feeders(id) on delete cascade,
  tinggi_wadah_cm  numeric(6,2) not null check (tinggi_wadah_cm > 0),
  jarak_cm         numeric(6,2) not null check (jarak_cm >= 0),
  -- Persamaan (1): S = ((H - d) / H) x 100, dijepit 0..100
  persen           numeric(6,2) generated always as (
                     least(100, greatest(0,
                       (tinggi_wadah_cm - jarak_cm) / nullif(tinggi_wadah_cm, 0) * 100
                     ))
                   ) stored,
  updated_at       timestamptz not null default now()
);

create table public.feed_transactions (
  id           uuid primary key default gen_random_uuid(),
  farm_id      uuid not null references public.farms(id) on delete cascade,
  pond_id      uuid not null references public.ponds(id) on delete cascade,
  feeder_id    uuid not null references public.feeders(id) on delete cascade,
  scheduled_g  numeric(8,1) not null check (scheduled_g > 0),
  measured_g   numeric(8,1) not null check (measured_g >= 0),
  -- Persamaan (2): E = |W_terukur - W_target| / W_target x 100
  error_pct    numeric(8,3) generated always as (
                 abs(measured_g - scheduled_g) / nullif(scheduled_g, 0) * 100
               ) stored,
  delay_s      numeric(6,2) not null default 0 check (delay_s >= 0),
  executed_at  timestamptz not null default now()
);

create table public.device_commands (
  id           uuid primary key default gen_random_uuid(),
  farm_id      uuid not null references public.farms(id) on delete cascade,
  feeder_id    uuid not null references public.feeders(id) on delete cascade,
  pond_id      uuid not null references public.ponds(id) on delete cascade,
  portion_g    numeric(8,1) not null check (portion_g > 0),
  status       text not null default 'queued'
                 check (status in ('queued', 'sent', 'done', 'failed', 'cancelled')),
  sumber       text not null default 'jadwal'
                 check (sumber in ('jadwal', 'manual')),
  -- Diisi bila perintah berasal dari jadwal; mencegah perintah ganda sehari.
  schedule_id  uuid references public.schedules(id) on delete set null,
  run_date     date,
  attempts     integer not null default 0 check (attempts >= 0),
  pesan        text,
  created_at   timestamptz not null default now(),
  sent_at      timestamptz,
  finished_at  timestamptz
);

create table public.config_history (
  id          uuid primary key default gen_random_uuid(),
  farm_id     uuid not null references public.farms(id) on delete cascade,
  user_id     uuid not null,
  label       text not null default '',
  snapshot    jsonb not null,
  created_at  timestamptz not null default now()
);

-- ------------------------------------------------------------------ indeks
create index idx_schedules_farm_waktu on public.schedules (farm_id, waktu);
create index idx_transactions_farm_waktu on public.feed_transactions (farm_id, executed_at desc);
create index idx_commands_queued on public.device_commands (created_at)
  where status = 'queued';
create unique index ux_perintah_jadwal_harian
  on public.device_commands (schedule_id, run_date)
  where schedule_id is not null;
create index idx_commands_farm on public.device_commands (farm_id, created_at desc);
create index idx_ponds_farm on public.ponds (farm_id);
create index idx_feeders_pond on public.feeders (pond_id);
create index idx_members_user on public.farm_members (user_id);

-- ------------------------------------------------------- trigger updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trg_schedules_updated
  before update on public.schedules
  for each row execute function public.set_updated_at();

create trigger trg_feed_stock_updated
  before update on public.feed_stock
  for each row execute function public.set_updated_at();

-- ------------------------------------------------- pendaftaran pengguna baru
-- Pengguna yang mendaftar lewat aplikasi otomatis menjadi anggota peternakan
-- dengan peran viewer. Tanpa ini, akun baru tidak dapat masuk karena tidak punya
-- baris farm_members.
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

create trigger pada_pengguna_baru
  after insert on auth.users
  for each row execute function public.anggota_baru_dari_auth();

-- --------------------------------------------------------- bantuan RLS
-- security definer: membaca farm_members tanpa memicu policy farm_members
-- sendiri, sehingga tidak terjadi rekursi tak berujung.
create or replace function public.peran_saya(p_farm uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select m.peran
  from public.farm_members m
  where m.farm_id = p_farm
    and m.user_id = auth.uid()
  limit 1;
$$;

create or replace function public.anggota(p_farm uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.farm_members m
    where m.farm_id = p_farm
      and m.user_id = auth.uid()
  );
$$;

-- --------------------------------------------------------------- aktifkan RLS
alter table public.farms             enable row level security;
alter table public.farm_members      enable row level security;
alter table public.areas             enable row level security;
alter table public.ponds             enable row level security;
alter table public.feeders           enable row level security;
alter table public.schedules         enable row level security;
alter table public.feed_stock        enable row level security;
alter table public.feed_transactions enable row level security;
alter table public.device_commands   enable row level security;
alter table public.config_history    enable row level security;

-- farms
create policy "farms dibaca anggota" on public.farms
  for select using (public.anggota(id));
create policy "farms diubah admin" on public.farms
  for update using (public.peran_saya(id) = 'admin')
  with check (public.peran_saya(id) = 'admin');
create policy "farms dibuat pengguna terautentikasi" on public.farms
  for insert with check (auth.uid() is not null);

-- farm_members
create policy "anggota dibaca sesama anggota" on public.farm_members
  for select using (public.anggota(farm_id));
create policy "anggota dikelola admin" on public.farm_members
  for all using (public.peran_saya(farm_id) = 'admin')
  with check (public.peran_saya(farm_id) = 'admin');

-- areas, ponds, feeders
create policy "areas dibaca anggota" on public.areas
  for select using (public.anggota(farm_id));
create policy "areas ditulis operator" on public.areas
  for all using (public.peran_saya(farm_id) in ('admin', 'operator'))
  with check (public.peran_saya(farm_id) in ('admin', 'operator'));

create policy "ponds dibaca anggota" on public.ponds
  for select using (public.anggota(farm_id));
create policy "ponds ditulis operator" on public.ponds
  for all using (public.peran_saya(farm_id) in ('admin', 'operator'))
  with check (public.peran_saya(farm_id) in ('admin', 'operator'));

create policy "feeders dibaca anggota" on public.feeders
  for select using (public.anggota(farm_id));
create policy "feeders ditulis operator" on public.feeders
  for all using (public.peran_saya(farm_id) in ('admin', 'operator'))
  with check (public.peran_saya(farm_id) in ('admin', 'operator'));

-- schedules: viewer baca; operator tambah/ubah; hanya admin hapus
create policy "jadwal dibaca anggota" on public.schedules
  for select using (public.anggota(farm_id));
create policy "jadwal ditambah operator" on public.schedules
  for insert with check (public.peran_saya(farm_id) in ('admin', 'operator'));
create policy "jadwal diubah operator" on public.schedules
  for update using (public.peran_saya(farm_id) in ('admin', 'operator'))
  with check (public.peran_saya(farm_id) in ('admin', 'operator'));
create policy "jadwal dihapus admin" on public.schedules
  for delete using (public.peran_saya(farm_id) = 'admin');

-- feed_stock: feeder tidak menyimpan farm_id, jadi lewat join ke feeders
create policy "stok dibaca anggota" on public.feed_stock
  for select using (
    exists (
      select 1 from public.feeders f
      where f.id = feed_stock.feeder_id
        and public.anggota(f.farm_id)
    )
  );
create policy "stok diubah operator" on public.feed_stock
  for update using (
    exists (
      select 1 from public.feeders f
      where f.id = feed_stock.feeder_id
        and public.peran_saya(f.farm_id) in ('admin', 'operator')
    )
  )
  with check (
    exists (
      select 1 from public.feeders f
      where f.id = feed_stock.feeder_id
        and public.peran_saya(f.farm_id) in ('admin', 'operator')
    )
  );
create policy "stok ditambah operator" on public.feed_stock
  for insert with check (
    exists (
      select 1 from public.feeders f
      where f.id = feed_stock.feeder_id
        and public.peran_saya(f.farm_id) in ('admin', 'operator')
    )
  );
create policy "stok dihapus operator" on public.feed_stock
  for delete using (
    exists (
      select 1 from public.feeders f
      where f.id = feed_stock.feeder_id
        and public.peran_saya(f.farm_id) in ('admin', 'operator')
    )
  );

-- feed_transactions: ditulis oleh worker/operator; tidak boleh diubah sembarangan
create policy "transaksi dibaca anggota" on public.feed_transactions
  for select using (public.anggota(farm_id));
create policy "transaksi ditambah operator" on public.feed_transactions
  for insert with check (public.peran_saya(farm_id) in ('admin', 'operator'));

-- device_commands: perangkat mengambil yang queued lewat anon key,
-- karena itu policy baca dibuat lebih longgar untuk baris queued.
create policy "perintah dibaca anggota" on public.device_commands
  for select using (public.anggota(farm_id) or status = 'queued');
create policy "perintah ditambah operator" on public.device_commands
  for insert with check (public.peran_saya(farm_id) in ('admin', 'operator'));
create policy "perintah diubah operator" on public.device_commands
  for update using (public.peran_saya(farm_id) in ('admin', 'operator'))
  with check (public.peran_saya(farm_id) in ('admin', 'operator'));

-- config_history
create policy "riwayat dibaca anggota" on public.config_history
  for select using (public.anggota(farm_id));
create policy "riwayat ditambah operator" on public.config_history
  for insert with check (public.peran_saya(farm_id) in ('admin', 'operator'));

-- ------------------------------------------------------------- view gabungan
-- security_invoker agar RLS tabel dasar tetap berlaku pada view.
create view public.v_jadwal_lengkap
with (security_invoker = true)
as
select
  s.id            as schedule_id,
  s.waktu,
  s.takaran_g,
  s.aktif,
  s.pond_id,
  p.nama          as pond_nama,
  a.nama          as area_nama,
  f.nama          as feeder_nama,
  f.device_key,
  s.farm_id
from public.schedules s
join public.ponds   p on p.id = s.pond_id
left join public.areas a on a.id = p.area_id
join public.feeders f on f.id = s.feeder_id;

-- --------------------------------------------------------- fungsi agregasi
create or replace function public.agregat_peternakan(p_farm_id uuid)
returns table (
  farm_id              uuid,
  farm_nama            text,
  jumlah_kolam         bigint,
  jumlah_feeder        bigint,
  jumlah_jadwal_aktif  bigint,
  total_pakan_g        numeric,
  rata_galat_persen    numeric,
  transaksi_terakhir   timestamptz
)
language sql
stable
security invoker
set search_path = public
as $$
  select
    fa.id,
    fa.nama,
    (select count(*) from public.ponds p where p.farm_id = fa.id),
    (select count(*) from public.feeders f where f.farm_id = fa.id),
    (select count(*) from public.schedules s where s.farm_id = fa.id and s.aktif),
    coalesce((select sum(t.measured_g) from public.feed_transactions t where t.farm_id = fa.id), 0),
    coalesce((select avg(t.error_pct) from public.feed_transactions t where t.farm_id = fa.id), 0),
    (select max(t.executed_at) from public.feed_transactions t where t.farm_id = fa.id)
  from public.farms fa
  where fa.id = p_farm_id;
$$;

-- -------------------------------------------------------------------- seed
-- UUID tetap supaya hasil dapat dibandingkan dengan data demo pada aplikasi.
insert into public.farms (id, nama, lokasi) values
  ('11111111-1111-1111-1111-111111111101', 'Tambak Lele Sumber Rejeki', 'Sleman, DI Yogyakarta');

insert into public.farm_members (farm_id, user_id, email, peran) values
  ('11111111-1111-1111-1111-111111111101', '22222222-2222-2222-2222-222222222201', 'admin@tambak.id',    'admin'),
  ('11111111-1111-1111-1111-111111111101', '22222222-2222-2222-2222-222222222202', 'operator@tambak.id', 'operator'),
  ('11111111-1111-1111-1111-111111111101', '22222222-2222-2222-2222-222222222203', 'viewer@tambak.id',   'viewer');

insert into public.areas (id, farm_id, nama, kode) values
  ('33333333-3333-3333-3333-333333333301', '11111111-1111-1111-1111-111111111101', 'Area Utara',   'U'),
  ('33333333-3333-3333-3333-333333333302', '11111111-1111-1111-1111-111111111101', 'Area Selatan', 'S');

insert into public.ponds (id, farm_id, area_id, nama, jumlah_ikan) values
  ('44444444-4444-4444-4444-444444444401', '11111111-1111-1111-1111-111111111101', '33333333-3333-3333-3333-333333333301', 'Kolam A1', 3200),
  ('44444444-4444-4444-4444-444444444402', '11111111-1111-1111-1111-111111111101', '33333333-3333-3333-3333-333333333301', 'Kolam A2', 2800),
  ('44444444-4444-4444-4444-444444444403', '11111111-1111-1111-1111-111111111101', '33333333-3333-3333-3333-333333333301', 'Kolam A3', 3500),
  ('44444444-4444-4444-4444-444444444404', '11111111-1111-1111-1111-111111111101', '33333333-3333-3333-3333-333333333302', 'Kolam B1', 3000),
  ('44444444-4444-4444-4444-444444444405', '11111111-1111-1111-1111-111111111101', '33333333-3333-3333-3333-333333333302', 'Kolam B2', 2600),
  ('44444444-4444-4444-4444-444444444406', '11111111-1111-1111-1111-111111111101', '33333333-3333-3333-3333-333333333302', 'Kolam B3', 2200);

insert into public.feeders (id, farm_id, pond_id, nama, device_key) values
  ('55555555-5555-5555-5555-555555555501', '11111111-1111-1111-1111-111111111101', '44444444-4444-4444-4444-444444444401', 'Feeder A1', 'esp32-01'),
  ('55555555-5555-5555-5555-555555555502', '11111111-1111-1111-1111-111111111101', '44444444-4444-4444-4444-444444444402', 'Feeder A2', 'esp32-02'),
  ('55555555-5555-5555-5555-555555555503', '11111111-1111-1111-1111-111111111101', '44444444-4444-4444-4444-444444444403', 'Feeder A3', 'esp32-03'),
  ('55555555-5555-5555-5555-555555555504', '11111111-1111-1111-1111-111111111101', '44444444-4444-4444-4444-444444444404', 'Feeder B1', 'esp32-04'),
  ('55555555-5555-5555-5555-555555555505', '11111111-1111-1111-1111-111111111101', '44444444-4444-4444-4444-444444444405', 'Feeder B2', 'esp32-05'),
  ('55555555-5555-5555-5555-555555555506', '11111111-1111-1111-1111-111111111101', '44444444-4444-4444-4444-444444444406', 'Feeder B3', 'esp32-06');

insert into public.schedules (farm_id, pond_id, feeder_id, waktu, takaran_g, aktif) values
  ('11111111-1111-1111-1111-111111111101', '44444444-4444-4444-4444-444444444401', '55555555-5555-5555-5555-555555555501', '06:00', 250, true),
  ('11111111-1111-1111-1111-111111111101', '44444444-4444-4444-4444-444444444402', '55555555-5555-5555-5555-555555555502', '06:00', 220, true),
  ('11111111-1111-1111-1111-111111111101', '44444444-4444-4444-4444-444444444403', '55555555-5555-5555-5555-555555555503', '12:00', 300, true),
  ('11111111-1111-1111-1111-111111111101', '44444444-4444-4444-4444-444444444404', '55555555-5555-5555-5555-555555555504', '12:00', 280, true),
  ('11111111-1111-1111-1111-111111111101', '44444444-4444-4444-4444-444444444405', '55555555-5555-5555-5555-555555555505', '17:00', 240, true),
  ('11111111-1111-1111-1111-111111111101', '44444444-4444-4444-4444-444444444406', '55555555-5555-5555-5555-555555555506', '17:00', 200, false);

insert into public.feed_stock (feeder_id, tinggi_wadah_cm, jarak_cm) values
  ('55555555-5555-5555-5555-555555555501', 60, 12.4),
  ('55555555-5555-5555-5555-555555555502', 60, 27.8),
  ('55555555-5555-5555-5555-555555555503', 60, 41.2),
  ('55555555-5555-5555-5555-555555555504', 60, 55.6),
  ('55555555-5555-5555-5555-555555555505', 60, 8.1),
  ('55555555-5555-5555-5555-555555555506', 60, 33.5);

insert into public.feed_transactions (farm_id, pond_id, feeder_id, scheduled_g, measured_g, delay_s, executed_at) values
  ('11111111-1111-1111-1111-111111111101', '44444444-4444-4444-4444-444444444401', '55555555-5555-5555-5555-555555555501', 250, 247.5, 1.2, '2026-12-09 06:00:01+07'),
  ('11111111-1111-1111-1111-111111111101', '44444444-4444-4444-4444-444444444402', '55555555-5555-5555-5555-555555555502', 220, 221.8, 2.4, '2026-12-09 06:00:04+07'),
  ('11111111-1111-1111-1111-111111111101', '44444444-4444-4444-4444-444444444403', '55555555-5555-5555-5555-555555555503', 300, 296.1, 1.8, '2026-12-08 12:00:02+07'),
  ('11111111-1111-1111-1111-111111111101', '44444444-4444-4444-4444-444444444404', '55555555-5555-5555-5555-555555555504', 280, 283.4, 3.1, '2026-12-08 12:00:05+07'),
  ('11111111-1111-1111-1111-111111111101', '44444444-4444-4444-4444-444444444405', '55555555-5555-5555-5555-555555555505', 240, 236.9, 1.5, '2026-12-07 17:00:01+07'),
  ('11111111-1111-1111-1111-111111111101', '44444444-4444-4444-4444-444444444401', '55555555-5555-5555-5555-555555555501', 250, 249.2, 0.9, '2026-12-07 17:00:02+07'),
  ('11111111-1111-1111-1111-111111111101', '44444444-4444-4444-4444-444444444406', '55555555-5555-5555-5555-555555555506', 200, 198.4, 2.0, '2026-12-06 17:00:03+07'),
  ('11111111-1111-1111-1111-111111111101', '44444444-4444-4444-4444-444444444402', '55555555-5555-5555-5555-555555555502', 220, 224.6, 4.2, '2026-12-06 06:00:06+07');

insert into public.device_commands (farm_id, feeder_id, pond_id, portion_g, status, sumber, attempts, created_at, sent_at, finished_at, pesan) values
  ('11111111-1111-1111-1111-111111111101', '55555555-5555-5555-5555-555555555501', '44444444-4444-4444-4444-444444444401', 250, 'done', 'jadwal', 1, '2026-12-09 05:59:58+07', '2026-12-09 06:00:00+07', '2026-12-09 06:00:01+07', null),
  ('11111111-1111-1111-1111-111111111101', '55555555-5555-5555-5555-555555555502', '44444444-4444-4444-4444-444444444402', 220, 'done', 'jadwal', 1, '2026-12-09 05:59:58+07', '2026-12-09 06:00:02+07', '2026-12-09 06:00:04+07', null),
  ('11111111-1111-1111-1111-111111111101', '55555555-5555-5555-5555-555555555503', '44444444-4444-4444-4444-444444444403', 300, 'failed', 'manual', 3, '2026-12-09 09:14:00+07', '2026-12-09 09:14:01+07', '2026-12-09 09:14:36+07', 'Timeout 15 s pada percobaan ke-3');

-- =============================================================================
-- OPSIONAL — aktifkan setelah pengguna auth benar-benar ada.
-- Ganti <uid-admin> dan seterusnya dengan id dari Authentication > Users,
-- lalu jalankan blok ini. Dengan begitu integritas relasi ke auth.users
-- ikut terjaga.
--
-- alter table public.farm_members
--   add constraint farm_members_user_fk
--   foreign key (user_id) references auth.users(id) on delete cascade;
--
-- update public.farm_members set user_id = '<uid-admin>'    where email = 'admin@tambak.id';
-- update public.farm_members set user_id = '<uid-operator>' where email = 'operator@tambak.id';
-- update public.farm_members set user_id = '<uid-viewer>'   where email = 'viewer@tambak.id';
-- =============================================================================
