import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const NORM_DIR = path.join(__dirname, '../data/normalized');
const OUTPUT_DIR = path.join(__dirname, '../data/reports');

// Pastikan folder output ada
if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

async function validateRegionRelations() {
  console.log('=== Memulai Validasi Relasi Antar Wilayah ===');

  // Load data resmi ternormalisasi
  const provinsi = JSON.parse(fs.readFileSync(path.join(NORM_DIR, 'provinsi.json'), 'utf-8'));
  const kabupaten = JSON.parse(fs.readFileSync(path.join(NORM_DIR, 'kabupaten.json'), 'utf-8'));
  const kecamatan = JSON.parse(fs.readFileSync(path.join(NORM_DIR, 'kecamatan.json'), 'utf-8'));
  const kelurahan = JSON.parse(fs.readFileSync(path.join(NORM_DIR, 'kelurahan.json'), 'utf-8'));

  const provMap = new Map(provinsi.map(p => [p.id, p]));
  const kabMap = new Map(kabupaten.map(k => [k.id, k]));
  const kecMap = new Map(kecamatan.map(k => [k.id, k]));

  const errors = {
    kabupaten_orphans: [],
    kecamatan_orphans: [],
    kelurahan_orphans: [],
    invalid_codes: []
  };

  // 1. Validasi Kabupaten -> Provinsi
  console.log('Memvalidasi relasi Kabupaten ke Provinsi...');
  kabupaten.forEach(kab => {
    if (!provMap.has(kab.provinsi_id)) {
      errors.kabupaten_orphans.push({
        id: kab.id,
        name: kab.name,
        provinsi_id: kab.provinsi_id,
        issue: 'Kabupaten yatim (parent provinsi tidak ditemukan)'
      });
    }
    // Validasi kode kabupaten harus diawali dengan kode provinsi
    const provCode = kab.full_code.substring(0, 2);
    const parentProv = provinsi.find(p => p.id === kab.provinsi_id);
    if (parentProv && parentProv.code !== provCode) {
      errors.invalid_codes.push({
        level: 'kabupaten',
        id: kab.id,
        name: kab.name,
        code: kab.full_code,
        parent_code: parentProv.code,
        issue: 'Kode kabupaten tidak sinkron dengan kode provinsi'
      });
    }
  });

  // 2. Validasi Kecamatan -> Kabupaten
  console.log('Memvalidasi relasi Kecamatan ke Kabupaten...');
  kecamatan.forEach(kec => {
    if (!kabMap.has(kec.kabupaten_id)) {
      errors.kecamatan_orphans.push({
        id: kec.id,
        name: kec.name,
        kabupaten_id: kec.kabupaten_id,
        issue: 'Kecamatan yatim (parent kabupaten tidak ditemukan)'
      });
    }
    // Validasi kode kecamatan harus diawali dengan kode kabupaten
    const kabCode = kec.full_code.substring(0, 4);
    const parentKab = kabupaten.find(k => k.id === kec.kabupaten_id);
    if (parentKab && parentKab.full_code !== kabCode) {
      errors.invalid_codes.push({
        level: 'kecamatan',
        id: kec.id,
        name: kec.name,
        code: kec.full_code,
        parent_code: parentKab.full_code,
        issue: 'Kode kecamatan tidak sinkron dengan kode kabupaten'
      });
    }
  });

  // 3. Validasi Kelurahan -> Kecamatan
  console.log('Memvalidasi relasi Kelurahan ke Kecamatan...');
  kelurahan.forEach(kel => {
    if (!kecMap.has(kel.kecamatan_id)) {
      errors.kelurahan_orphans.push({
        id: kel.id,
        name: kel.name,
        kecamatan_id: kel.kecamatan_id,
        issue: 'Kelurahan yatim (parent kecamatan tidak ditemukan)'
      });
    }
    // Validasi kode kelurahan harus diawali dengan kode kecamatan
    const kecCode = kel.full_code.substring(0, 6);
    const parentKec = kecamatan.find(k => k.id === kel.kecamatan_id);
    if (parentKec && parentKec.full_code !== kecCode) {
      errors.invalid_codes.push({
        level: 'kelurahan',
        id: kel.id,
        name: kel.name,
        code: kel.full_code,
        parent_code: parentKec.full_code,
        issue: 'Kode kelurahan tidak sinkron dengan kode kecamatan'
      });
    }
  });

  // Tulis output JSON
  fs.writeFileSync(
    path.join(OUTPUT_DIR, 'tenrusl-data-relations-validation.json'),
    JSON.stringify(errors, null, 2),
    'utf-8'
  );

  console.log(`Hasil validasi relasi disimpan di data/reports/tenrusl-data-relations-validation.json`);
  console.log(`- Kabupaten Yatim: ${errors.kabupaten_orphans.length}`);
  console.log(`- Kecamatan Yatim: ${errors.kecamatan_orphans.length}`);
  console.log(`- Kelurahan Yatim: ${errors.kelurahan_orphans.length}`);
  console.log(`- Kode Tidak Sinkron: ${errors.invalid_codes.length}`);
}

validateRegionRelations().catch(err => {
  console.error('Gagal memvalidasi relasi:', err);
  process.exit(1);
});
