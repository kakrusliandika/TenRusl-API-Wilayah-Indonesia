import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, '../public/data/v1.0.1');
const NORM_DIR = path.join(__dirname, '../data/normalized');

// Fungsi untuk rekursif mencari file
function walk(dir, filelist = []) {
  const files = fs.readdirSync(dir);
  files.forEach(file => {
    const filepath = path.join(dir, file);
    if (fs.statSync(filepath).isDirectory()) {
      filelist = walk(filepath, filelist);
    } else {
      // Tambahkan semua file, bukan hanya yang tidak ada di root
      filelist.push(path.relative(DATA_DIR, filepath).replace(/\\/g, '/'));
    }
  });
  return filelist;
}

async function generateManifest() {
  console.log('=== Memulai Pembuatan Manifest dan Metadata ===');

  // 1. Buat meta.json
  console.log('Membuat meta.json...');
  const provinsiCount = JSON.parse(fs.readFileSync(path.join(NORM_DIR, 'provinsi.json'), 'utf-8')).length;
  const kabupatenCount = JSON.parse(fs.readFileSync(path.join(NORM_DIR, 'kabupaten.json'), 'utf-8')).length;
  const kecamatanCount = JSON.parse(fs.readFileSync(path.join(NORM_DIR, 'kecamatan.json'), 'utf-8')).length;
  const kelurahanCount = JSON.parse(fs.readFileSync(path.join(NORM_DIR, 'kelurahan.json'), 'utf-8')).length;

  const meta = {
    version: 'v1.0.1',
    generated_at: new Date().toISOString(),
    stats: {
      provinsi: provinsiCount,
      kabupaten: kabupatenCount,
      kecamatan: kecamatanCount,
      kelurahan: kelurahanCount,
      total: provinsiCount + kabupatenCount + kecamatanCount + kelurahanCount
    }
  };
  fs.writeFileSync(path.join(DATA_DIR, 'meta.json'), JSON.stringify(meta, null, 2), 'utf-8');

  // 2. Buat manifest.json
  console.log('Membuat manifest.json...');
  const fileList = walk(DATA_DIR).sort();
  const manifest = {
    last_updated: new Date().toISOString(),
    files: fileList
  };
  fs.writeFileSync(path.join(DATA_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf-8');

  console.log('Pembuatan Manifest dan Metadata selesai.');
}

generateManifest().catch(err => {
  console.error('Gagal membuat manifest:', err);
  process.exit(1);
});
