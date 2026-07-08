import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const NORM_DIR = path.join(__dirname, '../data/normalized');

async function validateIdConsistency() {
  console.log('=== Memulai Validasi Konsistensi ID Wilayah ===');

  // Load data
  const provinsi = JSON.parse(fs.readFileSync(path.join(NORM_DIR, 'provinsi.json'), 'utf-8'));
  const kabupaten = JSON.parse(fs.readFileSync(path.join(NORM_DIR, 'kabupaten.json'), 'utf-8'));
  const kecamatan = JSON.parse(fs.readFileSync(path.join(NORM_DIR, 'kecamatan.json'), 'utf-8'));
  const kelurahan = JSON.parse(fs.readFileSync(path.join(NORM_DIR, 'kelurahan.json'), 'utf-8'));

  let hasError = false;

  // Helper untuk mencatat error
  const logError = (message) => {
    console.error(`[ERROR] ${message}`);
    hasError = true;
  };

  // 1. Validasi Provinsi
  console.log('Memvalidasi Provinsi...');
  const provIds = new Set();
  provinsi.forEach(p => {
    if (typeof p.id !== 'string') logError(`ID Provinsi bukan string: ${JSON.stringify(p)}`);
    if (p.id !== p.kode_tanpa_titik) logError(`ID Provinsi tidak sama dengan kode_tanpa_titik: ${p.id} vs ${p.kode_tanpa_titik}`);
    if (!p.nama) logError(`Nama Provinsi kosong: ${p.id}`);
    if (provIds.has(p.id)) logError(`ID Provinsi duplikat: ${p.id}`);
    provIds.add(p.id);
  });

  // 2. Validasi Kabupaten
  console.log('Memvalidasi Kabupaten...');
  const kabIds = new Set();
  kabupaten.forEach(k => {
    if (typeof k.id !== 'string') logError(`ID Kabupaten bukan string: ${JSON.stringify(k)}`);
    if (k.id !== k.kode_tanpa_titik) logError(`ID Kabupaten tidak sama dengan kode_tanpa_titik: ${k.id} vs ${k.kode_tanpa_titik}`);
    if (!k.nama) logError(`Nama Kabupaten kosong: ${k.id}`);
    if (kabIds.has(k.id)) logError(`ID Kabupaten duplikat: ${k.id}`);
    kabIds.add(k.id);

    // Validasi parent
    if (!provIds.has(k.provinsi_id)) {
      logError(`Parent Provinsi ID ${k.provinsi_id} tidak ditemukan untuk Kabupaten ${k.nama} (${k.id})`);
    }
    // Validasi child-parent prefix
    if (!k.id.startsWith(k.provinsi_id)) {
      logError(`ID Kabupaten ${k.id} tidak diawali dengan provinsi_id ${k.provinsi_id}`);
    }
  });

  // 3. Validasi Kecamatan
  console.log('Memvalidasi Kecamatan...');
  const kecIds = new Set();
  kecamatan.forEach(k => {
    if (typeof k.id !== 'string') logError(`ID Kecamatan bukan string: ${JSON.stringify(k)}`);
    if (k.id !== k.kode_tanpa_titik) logError(`ID Kecamatan tidak sama dengan kode_tanpa_titik: ${k.id} vs ${k.kode_tanpa_titik}`);
    if (!k.nama) logError(`Nama Kecamatan kosong: ${k.id}`);
    if (kecIds.has(k.id)) logError(`ID Kecamatan duplikat: ${k.id}`);
    kecIds.add(k.id);

    // Validasi parent
    if (!kabIds.has(k.kabupaten_id)) {
      logError(`Parent Kabupaten ID ${k.kabupaten_id} tidak ditemukan untuk Kecamatan ${k.nama} (${k.id})`);
    }
    // Validasi child-parent prefix
    if (!k.id.startsWith(k.kabupaten_id)) {
      logError(`ID Kecamatan ${k.id} tidak diawali dengan kabupaten_id ${k.kabupaten_id}`);
    }
  });

  // 4. Validasi Kelurahan
  console.log('Memvalidasi Kelurahan (ini mungkin memakan waktu)...');
  const kelIds = new Set();
  kelurahan.forEach(k => {
    if (typeof k.id !== 'string') logError(`ID Kelurahan bukan string: ${JSON.stringify(k)}`);
    if (k.id !== k.kode_tanpa_titik) logError(`ID Kelurahan tidak sama dengan kode_tanpa_titik: ${k.id} vs ${k.kode_tanpa_titik}`);
    if (!k.nama) logError(`Nama Kelurahan kosong: ${k.id}`);
    if (kelIds.has(k.id)) logError(`ID Kelurahan duplikat: ${k.id}`);
    kelIds.add(k.id);

    // Validasi parent
    if (!kecIds.has(k.kecamatan_id)) {
      logError(`Parent Kecamatan ID ${k.kecamatan_id} tidak ditemukan untuk Kelurahan ${k.nama} (${k.id})`);
    }
    // Validasi child-parent prefix
    if (!k.id.startsWith(k.kecamatan_id)) {
      logError(`ID Kelurahan ${k.id} tidak diawali dengan kecamatan_id ${k.kecamatan_id}`);
    }
  });

  if (hasError) {
    console.error('Validasi Konsistensi ID Gagal!');
    process.exit(1);
  } else {
    console.log('Validasi Konsistensi ID Berhasil.');
  }
}

validateIdConsistency().catch(err => {
  console.error('Terjadi kesalahan saat validasi:', err);
  process.exit(1);
});
