import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const NORM_DIR = path.join(__dirname, '../data/normalized');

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

async function normalizeNames() {
  console.log('=== Memulai Normalisasi Nama Wilayah ===');

  const files = ['provinsi.json', 'kabupaten.json', 'kecamatan.json', 'kelurahan.json'];

  for (const file of files) {
    const filePath = path.join(NORM_DIR, file);
    console.log(`Memproses nama di ${file}...`);
    const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    
    const normalizedData = data.map(item => {
      const cleaned = cleanName(item.nama);
      
      // Buat objek baru dengan field yang dinormalisasi
      const newItem = { ...item };
      newItem.nama = cleaned ? cleaned.toUpperCase() : null;
      newItem.nama_normal = toTitleCase(cleaned);
      
      // Ubah semua field kosong menjadi null
      for (const key in newItem) {
        if (newItem[key] === '') {
          newItem[key] = null;
        }
      }
      
      return newItem;
    });

    fs.writeFileSync(filePath, JSON.stringify(normalizedData, null, 2), 'utf-8');
  }

  console.log('Normalisasi Nama Wilayah selesai.');
}

normalizeNames().catch(err => {
  console.error('Gagal menormalisasi nama:', err);
  process.exit(1);
});
