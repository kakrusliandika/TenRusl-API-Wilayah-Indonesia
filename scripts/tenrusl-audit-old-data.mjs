import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OLD_JSON_DIR = path.join(__dirname, '../data');
const OLD_SQL_DIR = path.join(__dirname, '../archive/sql');
const OUTPUT_DIR = path.join(__dirname, '../data/audited');

// Pastikan folder output ada
if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

function parseSqlInsert(sqlContent) {
  const records = [];
  // Regex untuk mencocokkan INSERT INTO ... VALUES (...)
  // Contoh: INSERT INTO api_provinsi(id,name,code) VALUES (1,'Aceh (NAD)',11);
  const regex = /VALUES\s*\(([^)]+)\)/gi;
  let match;
  while ((match = regex.exec(sqlContent)) !== null) {
    const valuesStr = match[1];
    // Pisahkan nilai dengan koma, tapi hati-hati dengan koma di dalam string
    // Kita gunakan parser sederhana yang memisahkan koma di luar tanda kutip
    const values = [];
    let current = '';
    let inString = false;
    for (let i = 0; i < valuesStr.length; i++) {
      const char = valuesStr[i];
      if (char === "'") {
        inString = !inString;
      } else if (char === ',' && !inString) {
        values.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    values.push(current.trim());
    
    // Bersihkan tanda kutip
    const cleanedValues = values.map(v => {
      if (v.startsWith("'") && v.endsWith("'")) {
        return v.substring(1, v.length - 1);
      }
      return v;
    });
    records.push(cleanedValues);
  }
  return records;
}

async function auditOldData() {
  console.log('=== Memulai Audit Data Lama ===');

  // 1. Baca data JSON lama
  console.log('Membaca data JSON lama...');
  const oldProvinsiJson = JSON.parse(fs.readFileSync(path.join(OLD_JSON_DIR, 'provinsi.json'), 'utf-8'));
  const oldKabupatenJson = JSON.parse(fs.readFileSync(path.join(OLD_JSON_DIR, 'kabupaten.json'), 'utf-8'));
  const oldKecamatanJson = JSON.parse(fs.readFileSync(path.join(OLD_JSON_DIR, 'kecamatan.json'), 'utf-8'));
  const oldKelurahanJson = JSON.parse(fs.readFileSync(path.join(OLD_JSON_DIR, 'kelurahan.json'), 'utf-8'));

  console.log(`Jumlah data JSON lama:`);
  console.log(`- Provinsi: ${oldProvinsiJson.length}`);
  console.log(`- Kabupaten: ${oldKabupatenJson.length}`);
  console.log(`- Kecamatan: ${oldKecamatanJson.length}`);
  console.log(`- Kelurahan: ${oldKelurahanJson.length}`);

  // 2. Baca data SQL lama
  console.log('Membaca data SQL lama...');
  const sqlProvinsiContent = fs.readFileSync(path.join(OLD_SQL_DIR, 'api_provinsi.sql'), 'utf-8');
  const sqlKabupatenContent = fs.readFileSync(path.join(OLD_SQL_DIR, 'api_kabupaten.sql'), 'utf-8');
  const sqlKecamatanContent = fs.readFileSync(path.join(OLD_SQL_DIR, 'api_kecamatan.sql'), 'utf-8');
  const sqlKelurahanContent = fs.readFileSync(path.join(OLD_SQL_DIR, 'api_kelurahan.sql'), 'utf-8');

  const sqlProvinsiRecords = parseSqlInsert(sqlProvinsiContent);
  const sqlKabupatenRecords = parseSqlInsert(sqlKabupatenContent);
  const sqlKecamatanRecords = parseSqlInsert(sqlKecamatanContent);
  const sqlKelurahanRecords = parseSqlInsert(sqlKelurahanContent);

  console.log(`Jumlah data SQL lama:`);
  console.log(`- Provinsi: ${sqlProvinsiRecords.length}`);
  console.log(`- Kabupaten: ${sqlKabupatenRecords.length}`);
  console.log(`- Kecamatan: ${sqlKecamatanRecords.length}`);
  console.log(`- Kelurahan: ${sqlKelurahanRecords.length}`);

  // 3. Validasi dasar data JSON lama
  const validationErrors = [];

  // Helper untuk validasi format
  const validateFormat = (item, type, fields) => {
    fields.forEach(field => {
      if (item[field] === undefined || item[field] === null || item[field] === '') {
        validationErrors.push({
          type,
          id: item.id,
          error: `Field '${field}' kosong atau tidak ada`
        });
      }
    });
    
    // Validasi ID dan kode wajib string di data baru, tapi di data lama kita cek tipenya
    if (typeof item.id !== 'string' && typeof item.id !== 'number') {
      validationErrors.push({
        type,
        id: item.id,
        error: `ID bukan string atau number`
      });
    }
  };

  oldProvinsiJson.forEach(p => validateFormat(p, 'provinsi', ['id', 'name', 'code']));
  oldKabupatenJson.forEach(k => validateFormat(k, 'kabupaten', ['id', 'name', 'code', 'full_code', 'provinsi_id']));
  oldKecamatanJson.forEach(k => validateFormat(k, 'kecamatan', ['id', 'name', 'code', 'full_code', 'kabupaten_id']));
  oldKelurahanJson.forEach(k => validateFormat(k, 'kelurahan', ['id', 'name', 'code', 'full_code', 'kecamatan_id']));

  console.log(`Jumlah error validasi format data lama: ${validationErrors.length}`);

  // Simpan hasil audit data lama
  const auditResult = {
    summary: {
      json: {
        provinsi: oldProvinsiJson.length,
        kabupaten: oldKabupatenJson.length,
        kecamatan: oldKecamatanJson.length,
        kelurahan: oldKelurahanJson.length
      },
      sql: {
        provinsi: sqlProvinsiRecords.length,
        kabupaten: sqlKabupatenRecords.length,
        kecamatan: sqlKecamatanRecords.length,
        kelurahan: sqlKelurahanRecords.length
      }
    },
    validation_errors: validationErrors
  };

  fs.writeFileSync(
    path.join(OUTPUT_DIR, 'old-data-audit.json'),
    JSON.stringify(auditResult, null, 2),
    'utf-8'
  );

  console.log('Hasil audit data lama disimpan di data/audited/old-data-audit.json');
}

auditOldData().catch(err => {
  console.error('Gagal mengaudit data lama:', err);
  process.exit(1);
});
