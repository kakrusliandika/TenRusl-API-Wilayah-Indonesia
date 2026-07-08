import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const INPUT_DIR = path.join(__dirname, '../data');
const OUTPUT_DIR = path.join(__dirname, '../data/normalized');

// Pastikan folder output ada
if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

function cleanName(name) {
  if (name === undefined || name === null) return null;
  let cleaned = name.toString()
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned === '' ? null : cleaned;
}

function toTitleCase(str) {
  if (!str) return null;
  return str.toLowerCase().split(' ').map(word => {
    if (word === 'dki') return 'DKI';
    if (word === 'di') return 'DI';
    if (word === 'nad') return 'NAD';
    return word.charAt(0).toUpperCase() + word.slice(1);
  }).join(' ');
}

async function normalizeIds() {
  console.log('=== Memulai Normalisasi ID Wilayah ===');

  // 1. Provinsi
  console.log('Memproses Provinsi...');
  const provinsiRaw = JSON.parse(fs.readFileSync(path.join(INPUT_DIR, 'provinsi.json'), 'utf-8'));
  const normalizedProvinsi = provinsiRaw.map(p => {
    let code = p.code ? String(p.code).trim() : '';
    // Koreksi kode Papua Barat Daya (id: 26) dari 92 menjadi 96
    if (p.id === 26 || p.name === 'Papua Barat Daya') {
      code = '96';
    }
    const name = cleanName(p.name);
    return {
      id: code,
      kode: code,
      kode_tanpa_titik: code,
      nama: name ? name.toUpperCase() : null,
      nama_normal: toTitleCase(name),
      level: 'provinsi'
    };
  });
  fs.writeFileSync(path.join(OUTPUT_DIR, 'provinsi.json'), JSON.stringify(normalizedProvinsi, null, 2), 'utf-8');

  // Buat map provinsi untuk lookup kode berdasarkan id numerik lama
  const provMap = new Map(provinsiRaw.map(p => {
    let code = p.code ? String(p.code).trim() : '';
    if (p.id === 26 || p.name === 'Papua Barat Daya') {
      code = '96';
    }
    return [p.id, code];
  }));

  // 2. Kabupaten
  console.log('Memproses Kabupaten...');
  const kabupatenRaw = JSON.parse(fs.readFileSync(path.join(INPUT_DIR, 'kabupaten.json'), 'utf-8'));
  const normalizedKabupaten = kabupatenRaw.map(k => {
    const provCode = provMap.get(k.provinsi_id);
    if (!provCode) {
      throw new Error(`Provinsi ID ${k.provinsi_id} tidak ditemukan untuk kabupaten ${k.name}`);
    }
    const kabCode = k.code ? String(k.code).trim() : '';
    const fullCode = provCode + kabCode;
    const name = cleanName(k.name);
    const type = k.type ? k.type.toLowerCase() : (name && name.toUpperCase().startsWith('KOTA') ? 'kota' : 'kabupaten');
    
    return {
      id: fullCode,
      kode: `${provCode}.${kabCode}`,
      kode_tanpa_titik: fullCode,
      nama: name ? name.toUpperCase() : null,
      nama_normal: toTitleCase(name),
      jenis: type,
      level: 'kabupaten',
      provinsi_id: provCode
    };
  });
  fs.writeFileSync(path.join(OUTPUT_DIR, 'kabupaten.json'), JSON.stringify(normalizedKabupaten, null, 2), 'utf-8');

  // Buat map kabupaten untuk lookup kode berdasarkan id numerik lama
  const kabMap = new Map(kabupatenRaw.map(k => {
    const provCode = provMap.get(k.provinsi_id);
    const kabCode = k.code ? String(k.code).trim() : '';
    const fullCode = provCode + kabCode;
    return [k.id, fullCode];
  }));

  // 3. Kecamatan
  console.log('Memproses Kecamatan...');
  const kecamatanRaw = JSON.parse(fs.readFileSync(path.join(INPUT_DIR, 'kecamatan.json'), 'utf-8'));
  const normalizedKecamatan = kecamatanRaw.map(k => {
    const kabFullCode = kabMap.get(k.kabupaten_id);
    if (!kabFullCode) {
      throw new Error(`Kabupaten ID ${k.kabupaten_id} tidak ditemukan untuk kecamatan ${k.name}`);
    }
    const provCode = kabFullCode.substring(0, 2);
    const kabCode = kabFullCode.substring(2, 4);
    const kecCode = k.code ? String(k.code).trim() : '';
    const fullCode = kabFullCode + kecCode;
    const name = cleanName(k.name);

    return {
      id: fullCode,
      kode: `${provCode}.${kabCode}.${kecCode}`,
      kode_tanpa_titik: fullCode,
      nama: name ? name.toUpperCase() : null,
      nama_normal: toTitleCase(name),
      level: 'kecamatan',
      provinsi_id: provCode,
      kabupaten_id: kabFullCode
    };
  });
  fs.writeFileSync(path.join(OUTPUT_DIR, 'kecamatan.json'), JSON.stringify(normalizedKecamatan, null, 2), 'utf-8');

  // Buat map kecamatan untuk lookup kode berdasarkan id numerik lama
  const kecMap = new Map(kecamatanRaw.map(k => {
    const kabFullCode = kabMap.get(k.kabupaten_id);
    const kecCode = k.code ? String(k.code).trim() : '';
    const fullCode = kabFullCode + kecCode;
    return [k.id, fullCode];
  }));

  // 4. Kelurahan
  console.log('Memproses Kelurahan (ini mungkin memakan waktu)...');
  const kelurahanRaw = JSON.parse(fs.readFileSync(path.join(INPUT_DIR, 'kelurahan.json'), 'utf-8'));
  const normalizedKelurahan = kelurahanRaw.map(k => {
    const kecFullCode = kecMap.get(k.kecamatan_id);
    if (!kecFullCode) {
      throw new Error(`Kecamatan ID ${k.kecamatan_id} tidak ditemukan untuk kelurahan ${k.name}`);
    }
    const provCode = kecFullCode.substring(0, 2);
    const kabCode = kecFullCode.substring(2, 4);
    const kecCode = kecFullCode.substring(4, 6);
    const kelCode = k.code ? String(k.code).trim() : '';
    const fullCode = kecFullCode + kelCode;
    const name = cleanName(k.name);
    
    const isDesa = kelCode.startsWith('2');
    const jenis = isDesa ? 'desa' : 'kelurahan';

    return {
      id: fullCode,
      kode: `${provCode}.${kabCode}.${kecCode}.${kelCode}`,
      kode_tanpa_titik: fullCode,
      nama: name ? name.toUpperCase() : null,
      nama_normal: toTitleCase(name),
      jenis: jenis,
      level: 'kelurahan',
      provinsi_id: provCode,
      kabupaten_id: provCode + kabCode,
      kecamatan_id: kecFullCode,
      pos_code: k.pos_code ? String(k.pos_code).trim() : null
    };
  });
  fs.writeFileSync(path.join(OUTPUT_DIR, 'kelurahan.json'), JSON.stringify(normalizedKelurahan, null, 2), 'utf-8');

  console.log('Normalisasi ID Wilayah selesai.');
}

normalizeIds().catch(err => {
  console.error('Gagal menormalisasi ID:', err);
  process.exit(1);
});
