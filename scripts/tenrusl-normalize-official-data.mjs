import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const INPUT_DIR = path.join(__dirname, '../data/official');
const OUTPUT_DIR = path.join(__dirname, '../data/normalized');

// Pastikan folder output ada
if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

function cleanName(name) {
  if (!name) return '';
  // Hapus spasi ganda, karakter aneh, perbaiki encoding jika ada
  let cleaned = name.toString()
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  
  // Perbaiki encoding rusak yang umum jika ada
  cleaned = cleaned.normalize('NFC');
  return cleaned;
}

function normalizeName(name) {
  // Nama normal: huruf kapital semua, tanpa tanda kurung tambahan jika memungkinkan, atau format standar
  return cleanName(name).toUpperCase();
}

async function normalizeOfficialData() {
  console.log('=== Memulai Normalisasi Data Resmi ===');

  // 1. Provinsi
  console.log('Menormalisasi data Provinsi...');
  const provinsiRaw = JSON.parse(fs.readFileSync(path.join(INPUT_DIR, 'provinsi.json'), 'utf-8'));
  const normalizedProvinsi = provinsiRaw.map(p => {
    const originalName = cleanName(p.name);
    return {
      id: String(p.id),
      name: originalName,
      name_normalized: normalizeName(originalName),
      code: String(p.code).padStart(2, '0'),
      code_dot: String(p.code).padStart(2, '0')
    };
  });
  fs.writeFileSync(path.join(OUTPUT_DIR, 'provinsi.json'), JSON.stringify(normalizedProvinsi, null, 2), 'utf-8');

  // 2. Kabupaten
  console.log('Menormalisasi data Kabupaten...');
  const kabupatenRaw = JSON.parse(fs.readFileSync(path.join(INPUT_DIR, 'kabupaten.json'), 'utf-8'));
  const normalizedKabupaten = kabupatenRaw.map(k => {
    const originalName = cleanName(k.name);
    const provCode = String(k.full_code).substring(0, 2).padStart(2, '0');
    const kabCode = String(k.code).padStart(2, '0');
    return {
      id: String(k.id),
      type: k.type || (originalName.toUpperCase().startsWith('KOTA') ? 'Kota' : 'Kabupaten'),
      name: originalName,
      name_normalized: normalizeName(originalName),
      code: kabCode,
      full_code: provCode + kabCode,
      code_dot: `${provCode}.${kabCode}`,
      provinsi_id: String(k.provinsi_id)
    };
  });
  fs.writeFileSync(path.join(OUTPUT_DIR, 'kabupaten.json'), JSON.stringify(normalizedKabupaten, null, 2), 'utf-8');

  // 3. Kecamatan
  console.log('Menormalisasi data Kecamatan...');
  const kecamatanRaw = JSON.parse(fs.readFileSync(path.join(INPUT_DIR, 'kecamatan.json'), 'utf-8'));
  const normalizedKecamatan = kecamatanRaw.map(k => {
    const originalName = cleanName(k.name);
    const fullCode = String(k.full_code).padStart(6, '0');
    const provCode = fullCode.substring(0, 2);
    const kabCode = fullCode.substring(2, 4);
    const kecCode = String(k.code).padStart(2, '0');
    return {
      id: String(k.id),
      name: originalName,
      name_normalized: normalizeName(originalName),
      code: kecCode,
      full_code: provCode + kabCode + kecCode,
      code_dot: `${provCode}.${kabCode}.${kecCode}`,
      kabupaten_id: String(k.kabupaten_id)
    };
  });
  fs.writeFileSync(path.join(OUTPUT_DIR, 'kecamatan.json'), JSON.stringify(normalizedKecamatan, null, 2), 'utf-8');

  // 4. Kelurahan
  console.log('Menormalisasi data Kelurahan (ini mungkin memakan waktu)...');
  const kelurahanRaw = JSON.parse(fs.readFileSync(path.join(INPUT_DIR, 'kelurahan.json'), 'utf-8'));
  const normalizedKelurahan = kelurahanRaw.map(k => {
    const originalName = cleanName(k.name);
    const fullCode = String(k.full_code).padStart(10, '0');
    const provCode = fullCode.substring(0, 2);
    const kabCode = fullCode.substring(2, 4);
    const kecCode = fullCode.substring(4, 6);
    const kelCode = String(k.code).padStart(4, '0');
    return {
      id: String(k.id),
      name: originalName,
      name_normalized: normalizeName(originalName),
      code: kelCode,
      full_code: provCode + kabCode + kecCode + kelCode,
      code_dot: `${provCode}.${kabCode}.${kecCode}.${kelCode}`,
      pos_code: k.pos_code ? String(k.pos_code).trim() : '',
      kecamatan_id: String(k.kecamatan_id)
    };
  });
  fs.writeFileSync(path.join(OUTPUT_DIR, 'kelurahan.json'), JSON.stringify(normalizedKelurahan, null, 2), 'utf-8');

  console.log('Semua data resmi berhasil dinormalisasi di data/normalized/');
}

normalizeOfficialData().catch(err => {
  console.error('Gagal menormalisasi data resmi:', err);
  process.exit(1);
});
