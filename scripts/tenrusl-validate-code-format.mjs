import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const NORM_DIR = path.join(__dirname, '../data/normalized');

async function validateCodeFormat() {
  console.log('=== Memulai Validasi Format Kode Wilayah ===');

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

  // Regex format kode
  const provRegex = /^\d{2}$/;
  const kabRegex = /^\d{2}\.\d{2}$/;
  const kecRegex = /^\d{2}\.\d{2}\.\d{2}$/;
  const kelRegex = /^\d{2}\.\d{2}\.\d{2}\.\d{4}$/;

  // 1. Validasi Provinsi
  console.log('Memvalidasi format kode Provinsi...');
  provinsi.forEach(p => {
    if (typeof p.kode !== 'string') logError(`Kode Provinsi bukan string: ${JSON.stringify(p)}`);
    if (!provRegex.test(p.kode)) logError(`Format kode Provinsi tidak valid: ${p.kode}`);
  });

  // 2. Validasi Kabupaten
  console.log('Memvalidasi format kode Kabupaten...');
  kabupaten.forEach(k => {
    if (typeof k.kode !== 'string') logError(`Kode Kabupaten bukan string: ${JSON.stringify(k)}`);
    if (!kabRegex.test(k.kode)) logError(`Format kode Kabupaten tidak valid: ${k.kode}`);
  });

  // 3. Validasi Kecamatan
  console.log('Memvalidasi format kode Kecamatan...');
  kecamatan.forEach(k => {
    if (typeof k.kode !== 'string') logError(`Kode Kecamatan bukan string: ${JSON.stringify(k)}`);
    if (!kecRegex.test(k.kode)) logError(`Format kode Kecamatan tidak valid: ${k.kode}`);
  });

  // 4. Validasi Kelurahan
  console.log('Memvalidasi format kode Kelurahan (ini mungkin memakan waktu)...');
  kelurahan.forEach(k => {
    if (typeof k.kode !== 'string') logError(`Kode Kelurahan bukan string: ${JSON.stringify(k)}`);
    if (!kelRegex.test(k.kode)) logError(`Format kode Kelurahan tidak valid: ${k.kode}`);
  });

  if (hasError) {
    console.error('Validasi Format Kode Gagal!');
    process.exit(1);
  } else {
    console.log('Validasi Format Kode Berhasil.');
  }
}

validateCodeFormat().catch(err => {
  console.error('Terjadi kesalahan saat validasi:', err);
  process.exit(1);
});
