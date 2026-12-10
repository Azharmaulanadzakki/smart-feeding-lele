/**
 * Memeriksa kesiapan proyek Supabase memakai kunci PUBLIK saja.
 *
 * Pemakaian:
 *   npm run cek:supabase
 *
 * Yang diperiksa:
 *   1. Kunci publik diterima (dibuktikan dengan query tabel, bukan root REST —
 *      endpoint OpenAPI /rest/v1/ kini hanya menerima secret key).
 *   2. Kesepuluh tabel hasil supabase/schema.sql sudah ada.
 *   3. Row Level Security menahan pembacaan anonim.
 *   4. Fungsi agregasi dan Supabase Auth tersedia.
 *
 * Skrip ini tidak pernah memakai secret key / service_role.
 */

const url = (process.env.VITE_SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
const kunci = (
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ??
  process.env.VITE_SUPABASE_ANON_KEY ??
  ''
).trim();

if (!url || !kunci) {
  console.error('VITE_SUPABASE_URL dan VITE_SUPABASE_PUBLISHABLE_KEY belum diisi pada .env.');
  process.exit(1);
}

if (kunci.startsWith('sb_secret_') || kunci.includes('service_role')) {
  console.error('Kunci yang dipakai adalah kunci rahasia. Hentikan: secret key tidak boleh dipakai di frontend.');
  process.exit(1);
}

const TABEL = [
  'farms',
  'farm_members',
  'areas',
  'ponds',
  'feeders',
  'schedules',
  'feed_stock',
  'feed_transactions',
  'device_commands',
  'config_history',
];

const kepala = { apikey: kunci, Authorization: `Bearer ${kunci}` };
let masalah = 0;

async function ambil(path, opsi = {}) {
  const { headers: tambahan, ...sisa } = opsi;
  const res = await fetch(`${url}${path}`, { ...sisa, headers: { ...kepala, ...(tambahan ?? {}) } });
  let isi = null;
  try {
    isi = await res.clone().json();
  } catch {
    isi = null;
  }
  return { res, isi };
}

console.log(`Proyek : ${url}`);
console.log(`Kunci  : ${kunci.slice(0, 18)}… (publik)\n`);

// 1. Kunci dan tabel
const hilang = [];
let kunciDitolak = false;

for (const t of TABEL) {
  const { res, isi } = await ambil(`/rest/v1/${t}?select=*&limit=1`, {
    headers: { Prefer: 'count=exact' },
  });

  if (res.status === 401 || res.status === 403) {
    kunciDitolak = true;
    break;
  }
  if (res.status === 404) {
    hilang.push(`${t}${isi?.code === 'PGRST205' ? '' : ` (${isi?.code ?? res.status})`}`);
  }
}

if (kunciDitolak) {
  console.log('1. Kunci publik   : DITOLAK (401/403)');
  console.log('   -> Periksa apakah kunci disalin utuh dan berasal dari proyek yang sama dengan URL.');
  process.exitCode = 1;
  process.exit(1);
}

console.log(`1. Kunci publik   : diterima (${kunci.slice(0, 18)}…)`);

if (hilang.length > 0) {
  masalah += 1;
  console.log(`2. Tabel          : ${TABEL.length - hilang.length}/${TABEL.length} ada`);
  console.log(`   -> Belum ada: ${hilang.join(', ')}`);
  console.log('   -> Jalankan seluruh isi supabase/schema.sql di SQL Editor, lalu ulangi perintah ini.');
} else {
  console.log(`2. Tabel          : ${TABEL.length}/${TABEL.length} ada`);
}

// 3. RLS menahan pembacaan anonim
if (hilang.length === 0) {
  const { res } = await ambil('/rest/v1/farms?select=id', { headers: { Prefer: 'count=exact' } });
  const rentang = res.headers.get('content-range') ?? '';
  const jumlah = Number(rentang.split('/')[1]);

  if (res.ok && Number.isFinite(jumlah)) {
    if (jumlah === 0) {
      console.log('3. RLS            : aktif (anonim tidak melihat baris)');
    } else {
      masalah += 1;
      console.log(`3. RLS            : PERIKSA — anonim dapat membaca ${jumlah} baris farms`);
      console.log('   -> Policy seharusnya membatasi farms pada anggota peternakan.');
    }
  } else {
    masalah += 1;
    console.log(`3. RLS            : tidak dapat diperiksa (${res.status})`);
  }

  // 4. Fungsi agregasi
  const rpc = await fetch(`${url}/rest/v1/rpc/agregat_peternakan`, {
    method: 'POST',
    headers: { ...kepala, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_farm_id: '00000000-0000-0000-0000-000000000000' }),
  });
  if (rpc.status === 404) {
    masalah += 1;
    console.log('4. Fungsi agregasi: TIDAK ADA');
    console.log('   -> Bagian fungsi agregat_peternakan pada schema.sql belum dijalankan.');
  } else {
    console.log(`4. Fungsi agregasi: tersedia (${rpc.status})`);
  }
}

// 5. Auth
const auth = await fetch(`${url}/auth/v1/settings`, { headers: kepala });
if (auth.ok) {
  const isi = await auth.json().catch(() => null);
  const aktif = isi?.external
    ? Object.entries(isi.external)
        .filter(([, v]) => v)
        .map(([k]) => k)
    : [];
  console.log(`5. Supabase Auth  : siap (${aktif.length ? aktif.join(', ') : 'email/sandi'})`);
} else {
  masalah += 1;
  console.log(`5. Supabase Auth  : ${auth.status}`);
}

console.log('');
if (masalah > 0) {
  console.log('Masih ada yang perlu diselesaikan sebelum aplikasi memakai Supabase.');
  process.exitCode = 1;
} else {
  console.log('Siap dipakai. Langkah berikutnya:');
  console.log('  - buat pengguna di Authentication -> Users');
  console.log('  - jalankan supabase/tautan-pengguna.sql');
  console.log('  - npm run dev, lalu masuk dengan akun tersebut');
}
