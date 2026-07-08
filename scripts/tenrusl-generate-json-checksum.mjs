import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, '../public/data/v1.0.1');

// Fungsi untuk rekursif mencari file
function walk(dir, filelist = []) {
  const files = fs.readdirSync(dir);
  files.forEach(file => {
    const filepath = path.join(dir, file);
    if (fs.statSync(filepath).isDirectory()) {
      filelist = walk(filepath, filelist);
    } else {
      filelist.push(filepath);
    }
  });
  return filelist;
}

// Fungsi untuk menghitung hash SHA-256 dari file
function getSha256(filePath) {
  const fileBuffer = fs.readFileSync(filePath);
  const hashSum = crypto.createHash('sha256');
  hashSum.update(fileBuffer);
  return hashSum.digest('hex');
}

async function generateChecksum() {
  console.log('=== Memulai Pembuatan Checksum SHA-256 ===');

  // Baca manifest untuk mendapatkan daftar file
  const manifestPath = path.join(DATA_DIR, 'manifest.json');
  if (!fs.existsSync(manifestPath)) {
    throw new Error('File manifest.json tidak ditemukan. Jalankan script manifest terlebih dahulu.');
  }

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
  const filesToHash = manifest.files;

  console.log(`Menghitung checksum untuk ${filesToHash.length} file...`);

  const checksums = {};
  filesToHash.forEach(relativeFilePath => {
    // Jangan hash file checksum itu sendiri
    if (relativeFilePath === 'checksum.json') {
      return;
    }
    const absoluteFilePath = path.join(DATA_DIR, relativeFilePath);
    if (fs.existsSync(absoluteFilePath)) {
      checksums[relativeFilePath] = getSha256(absoluteFilePath);
    } else {
      console.warn(`[PERINGATAN] File yang tercantum di manifest tidak ditemukan: ${relativeFilePath}`);
    }
  });

  // Tulis checksum.json
  const checksumFilePath = path.join(DATA_DIR, 'checksum.json');
  fs.writeFileSync(checksumFilePath, JSON.stringify(checksums, null, 2), 'utf-8');

  console.log(`Pembuatan checksum.json selesai. File disimpan di: ${checksumFilePath}`);
}

generateChecksum().catch(err => {
  console.error('Gagal membuat checksum:', err);
  process.exit(1);
});
