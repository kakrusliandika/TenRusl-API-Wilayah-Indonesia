"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
// Path folder input dan output
const INPUT_DIR = path.join(__dirname, '../data/normalized');
const OUTPUT_DIR = path.join(__dirname, '../api/v1');
// Fungsi untuk memastikan folder tujuan ada
function ensureDirectoryExistence(filePath) {
    const dirname = path.dirname(filePath);
    if (fs.existsSync(dirname)) {
        return true;
    }
    ensureDirectoryExistence(dirname);
    fs.mkdirSync(dirname);
}
// Fungsi untuk menulis file JSON secara aman
function writeJsonFile(filePath, data) {
    ensureDirectoryExistence(filePath);
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
}
// Fungsi utama generator
async function generateShards() {
    console.log('=== Memulai Proses Sharding Data Wilayah Indonesia v1.0.1 ===');
    // 1. Baca data mentah
    console.log('Membaca file JSON ternormalisasi...');
    const provinsiRaw = JSON.parse(fs.readFileSync(path.join(INPUT_DIR, 'provinsi.json'), 'utf-8'));
    const kabupatenRaw = JSON.parse(fs.readFileSync(path.join(INPUT_DIR, 'kabupaten.json'), 'utf-8'));
    const kecamatanRaw = JSON.parse(fs.readFileSync(path.join(INPUT_DIR, 'kecamatan.json'), 'utf-8'));
    const kelurahanRaw = JSON.parse(fs.readFileSync(path.join(INPUT_DIR, 'kelurahan.json'), 'utf-8'));
    console.log(`Jumlah data ternormalisasi:`);
    console.log(`- Provinsi: ${provinsiRaw.length}`);
    console.log(`- Kabupaten: ${kabupatenRaw.length}`);
    console.log(`- Kecamatan: ${kecamatanRaw.length}`);
    console.log(`- Kelurahan: ${kelurahanRaw.length}`);
    // Hapus folder api/v1 terlebih dahulu agar bersih dari file lama yang menggunakan ID numerik
    if (fs.existsSync(OUTPUT_DIR)) {
        console.log('Membersihkan folder api/v1 lama...');
        fs.rmSync(OUTPUT_DIR, { recursive: true, force: true });
    }
    // 2. Tulis data Provinsi (Daftar Utama)
    console.log('Menulis shard provinsi...');
    const provinsiPath = path.join(OUTPUT_DIR, 'provinsi.json');
    writeJsonFile(provinsiPath, provinsiRaw);
    // 3. Grouping & Tulis data Kabupaten berdasarkan provinsi_id
    console.log('Mengelompokkan dan menulis shard kabupaten...');
    const kabupatenMap = new Map();
    for (const kab of kabupatenRaw) {
        if (!kabupatenMap.has(kab.provinsi_id)) {
            kabupatenMap.set(kab.provinsi_id, []);
        }
        kabupatenMap.get(kab.provinsi_id).push(kab);
    }
    for (const [provId, kabs] of kabupatenMap.entries()) {
        const kabPath = path.join(OUTPUT_DIR, `kabupaten/${provId}.json`);
        writeJsonFile(kabPath, kabs);
    }
    // 4. Grouping & Tulis data Kecamatan berdasarkan kabupaten_id
    console.log('Mengelompokkan dan menulis shard kecamatan...');
    const kecamatanMap = new Map();
    for (const kec of kecamatanRaw) {
        if (!kecamatanMap.has(kec.kabupaten_id)) {
            kecamatanMap.set(kec.kabupaten_id, []);
        }
        kecamatanMap.get(kec.kabupaten_id).push(kec);
    }
    for (const [kabId, kecs] of kecamatanMap.entries()) {
        const kecPath = path.join(OUTPUT_DIR, `kecamatan/${kabId}.json`);
        writeJsonFile(kecPath, kecs);
    }
    // 5. Grouping & Tulis data Kelurahan berdasarkan kecamatan_id
    console.log('Mengelompokkan dan menulis shard kelurahan (proses ini mungkin memakan waktu beberapa detik)...');
    const kelurahanMap = new Map();
    for (const kel of kelurahanRaw) {
        if (!kelurahanMap.has(kel.kecamatan_id)) {
            kelurahanMap.set(kel.kecamatan_id, []);
        }
        kelurahanMap.get(kel.kecamatan_id).push(kel);
    }
    let kelCount = 0;
    for (const [kecId, kels] of kelurahanMap.entries()) {
        const kelPath = path.join(OUTPUT_DIR, `kelurahan/${kecId}.json`);
        writeJsonFile(kelPath, kels);
        kelCount++;
    }
    console.log(`=== Sharding Selesai! ===`);
    console.log(`- Shard Kabupaten ditulis: ${kabupatenMap.size} file`);
    console.log(`- Shard Kecamatan ditulis: ${kecamatanMap.size} file`);
    console.log(`- Shard Kelurahan ditulis: ${kelCount} file`);
}
generateShards().catch((err) => {
    console.error('Terjadi kesalahan saat menjalankan generator:', err);
    process.exit(1);
});
