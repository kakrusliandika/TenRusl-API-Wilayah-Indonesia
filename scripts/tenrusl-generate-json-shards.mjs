import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const NORM_DIR = path.join(__dirname, '../data/normalized');
const OUTPUT_BASE = path.join(__dirname, '../public/data/v1.0.1');

// Fungsi pembantu untuk memastikan folder ada
function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

// Fungsi pembantu untuk menulis JSON
function writeJson(filePath, data, minify = false) {
  ensureDir(path.dirname(filePath));
  const content = minify ? JSON.stringify(data) : JSON.stringify(data, null, 2);
  fs.writeFileSync(filePath, content, 'utf-8');
}

// Fungsi pembantu untuk menulis CSV sederhana
function writeCsv(filePath, headers, rows) {
  ensureDir(path.dirname(filePath));
  const headerLine = headers.join(',');
  const csvRows = rows.map(row => {
    return headers.map(header => {
      let val = row[header];
      if (val === null || val === undefined) {
        return '';
      }
      val = String(val);
      // Jika mengandung koma, kutip dua, atau baris baru, bungkus dengan kutip dua
      if (val.includes(',') || val.includes('"') || val.includes('\n') || val.includes('\r')) {
        val = `"${val.replace(/"/g, '""')}"`;
      }
      return val;
    }).join(',');
  });
  fs.writeFileSync(filePath, [headerLine, ...csvRows].join('\n'), 'utf-8');
}

// Fungsi pembantu untuk menulis NDJSON
function writeNdjson(filePath, rows) {
  ensureDir(path.dirname(filePath));
  const content = rows.map(row => JSON.stringify(row)).join('\n');
  fs.writeFileSync(filePath, content, 'utf-8');
}

async function generateShards() {
  console.log('=== Memulai Pemecahan Data Wilayah Menjadi Shard Bertingkat ===');

  // Bersihkan folder output terlebih dahulu
  if (fs.existsSync(OUTPUT_BASE)) {
    console.log('Membersihkan folder output lama...');
    fs.rmSync(OUTPUT_BASE, { recursive: true, force: true });
  }

  // Load data ternormalisasi
  console.log('Membaca data ternormalisasi...');
  const provinsi = JSON.parse(fs.readFileSync(path.join(NORM_DIR, 'provinsi.json'), 'utf-8'));
  const kabupaten = JSON.parse(fs.readFileSync(path.join(NORM_DIR, 'kabupaten.json'), 'utf-8'));
  const kecamatan = JSON.parse(fs.readFileSync(path.join(NORM_DIR, 'kecamatan.json'), 'utf-8'));
  const kelurahan = JSON.parse(fs.readFileSync(path.join(NORM_DIR, 'kelurahan.json'), 'utf-8'));

  // 1. Provinsi
  console.log('Menulis shard Provinsi...');
  writeJson(path.join(OUTPUT_BASE, 'provinsi/index.json'), provinsi);

  // 2. Kabupaten
  console.log('Menulis shard Kabupaten...');
  // Kelompokkan kabupaten berdasarkan provinsi_id
  const kabByProv = new Map();
  kabupaten.forEach(k => {
    if (!kabByProv.has(k.provinsi_id)) {
      kabByProv.set(k.provinsi_id, []);
    }
    kabByProv.get(k.provinsi_id).push(k);
  });

  // Tulis kabupaten index per provinsi dan file kabupaten individual
  for (const [provId, kabs] of kabByProv.entries()) {
    writeJson(path.join(OUTPUT_BASE, `kabupaten/${provId}/index.json`), kabs);
    kabs.forEach(kab => {
      writeJson(path.join(OUTPUT_BASE, `kabupaten/${provId}/${kab.id}.json`), kab);
    });
  }

  // 3. Kecamatan
  console.log('Menulis shard Kecamatan...');
  // Kelompokkan kecamatan berdasarkan provinsi_id dan kabupaten_id
  const kecByKab = new Map();
  kecamatan.forEach(k => {
    const key = `${k.provinsi_id}/${k.kabupaten_id}`;
    if (!kecByKab.has(key)) {
      kecByKab.set(key, []);
    }
    kecByKab.get(key).push(k);
  });

  for (const [key, kecs] of kecByKab.entries()) {
    writeJson(path.join(OUTPUT_BASE, `kecamatan/${key}/index.json`), kecs);
    kecs.forEach(kec => {
      writeJson(path.join(OUTPUT_BASE, `kecamatan/${key}/${kec.id}.json`), kec);
    });
  }

  // 4. Kelurahan
  console.log('Menulis shard Kelurahan (ini mungkin memakan waktu)...');
  // Kelompokkan kelurahan berdasarkan provinsi_id, kabupaten_id, dan kecamatan_id
  const kelByKec = new Map();
  kelurahan.forEach(k => {
    const key = `${k.provinsi_id}/${k.kabupaten_id}/${k.kecamatan_id}`;
    if (!kelByKec.has(key)) {
      kelByKec.set(key, []);
    }
    kelByKec.get(key).push(k);
  });

  for (const [key, kels] of kelByKec.entries()) {
    writeJson(path.join(OUTPUT_BASE, `kelurahan/${key}/index.json`), kels);
    kels.forEach(kel => {
      writeJson(path.join(OUTPUT_BASE, `kelurahan/${key}/${kel.id}.json`), kel);
    });
  }

  // 5. Download Files
  console.log('Menulis file download full data...');
  const downloadDir = path.join(OUTPUT_BASE, 'download');
  
  // JSON terpisah
  writeJson(path.join(downloadDir, 'provinsi.json'), provinsi);
  writeJson(path.join(downloadDir, 'kabupaten.json'), kabupaten);
  writeJson(path.join(downloadDir, 'kecamatan.json'), kecamatan);
  writeJson(path.join(downloadDir, 'kelurahan.json'), kelurahan);

  // all.min.json (gabungan semua data, diminifikasi)
  const allData = {
    provinsi,
    kabupaten,
    kecamatan,
    kelurahan
  };
  writeJson(path.join(downloadDir, 'all.min.json'), allData, true);

  // all.ndjson (gabungan semua data dalam format NDJSON)
  // Kita gabungkan semua baris data dengan penanda level
  const allRows = [
    ...provinsi.map(p => ({ ...p, level: 'provinsi' })),
    ...kabupaten.map(k => ({ ...k, level: 'kabupaten' })),
    ...kecamatan.map(k => ({ ...k, level: 'kecamatan' })),
    ...kelurahan.map(k => ({ ...k, level: 'kelurahan' }))
  ];
  writeNdjson(path.join(downloadDir, 'all.ndjson'), allRows);

  // all.csv
  const csvHeaders = [
    'id', 'kode', 'kode_tanpa_titik', 'nama', 'nama_normal', 'jenis', 'level', 'provinsi_id', 'kabupaten_id', 'kecamatan_id', 'pos_code'
  ];
  writeCsv(path.join(downloadDir, 'all.csv'), csvHeaders, allRows);

  console.log('Pemecahan Data Wilayah selesai.');
}

generateShards().catch(err => {
  console.error('Gagal memecah data wilayah:', err);
  process.exit(1);
});
