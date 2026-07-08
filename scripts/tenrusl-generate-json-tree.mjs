import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const NORM_DIR = path.join(__dirname, '../data/normalized');
const OUTPUT_BASE = path.join(__dirname, '../public/data/v1.0.1');

async function generateTree() {
  console.log('=== Memulai Pembuatan tree.json ===');

  // Load data ternormalisasi
  console.log('Membaca data ternormalisasi...');
  const provinsi = JSON.parse(fs.readFileSync(path.join(NORM_DIR, 'provinsi.json'), 'utf-8'));
  const kabupaten = JSON.parse(fs.readFileSync(path.join(NORM_DIR, 'kabupaten.json'), 'utf-8'));
  const kecamatan = JSON.parse(fs.readFileSync(path.join(NORM_DIR, 'kecamatan.json'), 'utf-8'));
  const kelurahan = JSON.parse(fs.readFileSync(path.join(NORM_DIR, 'kelurahan.json'), 'utf-8'));

  // Buat struktur tree bertingkat
  console.log('Membangun struktur tree...');
  
  // Map untuk mempermudah lookup
  const tree = provinsi.map(p => ({
    id: p.id,
    kode: p.kode,
    nama: p.nama,
    nama_normal: p.nama_normal,
    level: p.level,
    children: []
  }));

  const provMap = new Map(tree.map(p => [p.id, p]));

  // Tambahkan kabupaten ke provinsi
  const kabMap = new Map();
  kabupaten.forEach(k => {
    const kabNode = {
      id: k.id,
      kode: k.kode,
      nama: k.nama,
      nama_normal: k.nama_normal,
      jenis: k.jenis,
      level: k.level,
      children: []
    };
    kabMap.set(k.id, kabNode);

    const provNode = provMap.get(k.provinsi_id);
    if (provNode) {
      provNode.children.push(kabNode);
    }
  });

  // Tambahkan kecamatan ke kabupaten
  const kecMap = new Map();
  kecamatan.forEach(k => {
    const kecNode = {
      id: k.id,
      kode: k.kode,
      nama: k.nama,
      nama_normal: k.nama_normal,
      level: k.level,
      children: []
    };
    kecMap.set(k.id, kecNode);

    const kabNode = kabMap.get(k.kabupaten_id);
    if (kabNode) {
      kabNode.children.push(kecNode);
    }
  });

  // Tambahkan kelurahan ke kecamatan
  kelurahan.forEach(k => {
    const kelNode = {
      id: k.id,
      kode: k.kode,
      nama: k.nama,
      nama_normal: k.nama_normal,
      jenis: k.jenis,
      level: k.level,
      pos_code: k.pos_code
    };

    const kecNode = kecMap.get(k.kecamatan_id);
    if (kecNode) {
      kecNode.children.push(kelNode);
    }
  });

  // Tulis tree.json
  console.log('Menulis tree.json...');
  if (!fs.existsSync(OUTPUT_BASE)) {
    fs.mkdirSync(OUTPUT_BASE, { recursive: true });
  }
  fs.writeFileSync(path.join(OUTPUT_BASE, 'tree.json'), JSON.stringify(tree, null, 2), 'utf-8');

  console.log('Pembuatan tree.json selesai.');
}

generateTree().catch(err => {
  console.error('Gagal membuat tree.json:', err);
  process.exit(1);
});
