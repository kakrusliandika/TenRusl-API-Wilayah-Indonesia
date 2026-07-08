import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, '../public/data/v1.0.1');
const MAX_RUNTIME_FILE_SIZE_KB = 500; // Ukuran file runtime maksimal (misal: 500KB)

let errorCount = 0;

function logError(message) {
  console.error(`[ERROR] ${message}`);
  errorCount++;
}

function getFileSizeKB(filePath) {
  if (!fs.existsSync(filePath)) return 0;
  const stats = fs.statSync(filePath);
  return stats.size / 1024;
}

function validateJsonFile(filePath) {
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    JSON.parse(content);
    return true;
  } catch (e) {
    logError(`JSON tidak valid: ${filePath} - ${e.message}`);
    return false;
  }
}

async function validateShards() {
  console.log('=== Memulai Validasi Shard JSON Bertingkat ===');

  const manifestPath = path.join(DATA_DIR, 'manifest.json');
  if (!fs.existsSync(manifestPath)) {
    logError('File manifest.json tidak ditemukan.');
    process.exit(1);
  }

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
  const files = manifest.files;

  // Validasi file-file utama
  ['meta.json', 'tree.json'].forEach(f => {
    const filePath = path.join(DATA_DIR, f);
    if (!fs.existsSync(filePath)) {
      logError(`File metadata utama tidak ditemukan: ${f}`);
    }
  });

  // Validasi setiap file di manifest
  for (const relativePath of files) {
    const absolutePath = path.join(DATA_DIR, relativePath);

    // 1. Validasi keberadaan file
    if (!fs.existsSync(absolutePath)) {
      logError(`File di manifest tidak ditemukan di disk: ${relativePath}`);
      continue;
    }

    // 2. Validasi JSON
    if (relativePath.endsWith('.json')) {
      if (!validateJsonFile(absolutePath)) {
        continue;
      }
    }

    const parts = relativePath.split('/');
    
    // 3. Validasi struktur path dan ID
    if (parts.includes('kabupaten') && parts.length === 3 && parts[2] !== 'index.json') {
      const provId = parts[1];
      const kabId = parts[2].replace('.json', '');
      if (!kabId.startsWith(provId)) {
        logError(`ID Kabupaten tidak cocok dengan path provinsi: ${relativePath}`);
      }
    } else if (parts.includes('kecamatan') && parts.length === 4 && parts[3] !== 'index.json') {
      const provId = parts[1];
      const kabId = parts[2];
      const kecId = parts[3].replace('.json', '');
      if (!kecId.startsWith(kabId)) {
        logError(`ID Kecamatan tidak cocok dengan path kabupaten: ${relativePath}`);
      }
    } else if (parts.includes('kelurahan') && parts.length === 5 && parts[4] !== 'index.json') {
      const kabId = parts[2];
      const kecId = parts[3];
      const kelId = parts[4].replace('.json', '');
      if (!kelId.startsWith(kecId)) {
        logError(`ID Kelurahan tidak cocok dengan path kecamatan: ${relativePath}`);
      }
    }

    // 4. Validasi ukuran file runtime
    if (relativePath.includes('index.json')) {
      const fileSize = getFileSizeKB(absolutePath);
      if (fileSize > MAX_RUNTIME_FILE_SIZE_KB) {
        logError(`File runtime terlalu besar (${fileSize.toFixed(2)} KB): ${relativePath}`);
      }
      // Pastikan file index tidak kosong
      const content = JSON.parse(fs.readFileSync(absolutePath, 'utf-8'));
      if (!Array.isArray(content) || content.length === 0) {
        // Empty index file is not allowed; it indicates missing data without justification.
        logError(`File index kosong atau tidak berisi data: ${relativePath}`);
      }
    }
  }

  if (errorCount > 0) {
    console.error(`\nValidasi Gagal dengan ${errorCount} error.`);
    process.exit(1);
  } else {
    console.log('\nValidasi Shard JSON Berhasil. Semua file tampak konsisten.');
  }
}

validateShards().catch(err => {
  console.error('Terjadi kesalahan tak terduga saat validasi:', err);
  process.exit(1);
});
