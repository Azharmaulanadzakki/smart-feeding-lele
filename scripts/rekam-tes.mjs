/**
 * Menjalankan seluruh unit test lalu menulis ringkasannya ke
 * src/data/testSummary.json supaya dapat ditampilkan pada halaman /pengujian.
 *
 * Pemakaian: npm run test:summary
 */

import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';

const akar = resolve(process.cwd());
const berkasLaporan = resolve(akar, '.vitest-report.json');

execSync(`npx vitest run --reporter=json --outputFile="${berkasLaporan}"`, {
  stdio: 'inherit',
  cwd: akar,
});

const mentah = JSON.parse(readFileSync(berkasLaporan, 'utf8'));

const berkas = (mentah.testResults ?? []).map((r) => {
  const hasil = r.assertionResults ?? [];
  const lulus = hasil.filter((a) => a.status === 'passed').length;
  const gagal = hasil.length - lulus;
  return {
    nama: relative(akar, r.name ?? '').replace(/\\/g, '/'),
    tes: hasil.length,
    lulus,
    gagal,
  };
});

const totalTes = berkas.reduce((n, b) => n + b.tes, 0);
const lulus = berkas.reduce((n, b) => n + b.lulus, 0);
const gagal = totalTes - lulus;

const keluaran = {
  dijalankanPada: new Date().toISOString(),
  totalBerkas: berkas.length,
  totalTes,
  lulus,
  gagal,
  durasiMs: Math.round(mentah.testResults?.reduce?.((n, r) => n + (r.endTime ?? 0) - (r.startTime ?? 0), 0) ?? 0),
  berkas: berkas.sort((a, b) => a.nama.localeCompare(b.nama)),
};

const tujuan = resolve(akar, 'src/data/testSummary.json');
mkdirSync(dirname(tujuan), { recursive: true });
writeFileSync(tujuan, `${JSON.stringify(keluaran, null, 2)}\n`, 'utf8');

console.log(`\nRingkasan ditulis ke ${relative(akar, tujuan)}`);
console.log(`${lulus}/${totalTes} tes lulus pada ${berkas.length} berkas.`);
if (gagal > 0) process.exitCode = 1;
