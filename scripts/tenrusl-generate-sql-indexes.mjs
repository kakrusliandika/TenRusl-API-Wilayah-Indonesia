import fs from 'fs';
import path from 'path';

const version = 'v1.0.1';
const outputDir = path.join('data', 'sql', version);

function ensureDirectoryExistence(filePath) {
  const dirname = path.dirname(filePath);
  if (fs.existsSync(dirname)) {
    return true;
  }
  ensureDirectoryExistence(dirname);
  fs.mkdirSync(dirname);
}

function writeFile(filePath, content) {
  ensureDirectoryExistence(filePath);
  fs.writeFileSync(filePath, content, 'utf8');
}

// Indexes SQL (opsional, karena sudah ada di schema.sql)
// File ini untuk referensi atau untuk menambahkan indexes setelah import data besar
const indexesSQL = `
-- ===================================================
-- TenRusl API Wilayah Indonesia v1.0.1
-- Additional Indexes (Optional)
-- Generated: ${new Date().toISOString()}
-- ===================================================
-- 
-- NOTE: Indexes ini sudah ada di schema.sql
-- File ini hanya untuk referensi atau untuk menambahkan
-- indexes setelah import data besar (untuk performa)
-- 

-- Provinces Indexes
CREATE INDEX IF NOT EXISTS "idx_provinces_nama" ON "provinces" ("nama");
CREATE INDEX IF NOT EXISTS "idx_provinces_level" ON "provinces" ("level");
CREATE UNIQUE INDEX IF NOT EXISTS "uk_provinces_kode_tanpa_titik" ON "provinces" ("kode_tanpa_titik");

-- Regencies Indexes
CREATE INDEX IF NOT EXISTS "idx_regencies_provinsi_id" ON "regencies" ("provinsi_id");
CREATE INDEX IF NOT EXISTS "idx_regencies_nama" ON "regencies" ("nama");
CREATE INDEX IF NOT EXISTS "idx_regencies_jenis" ON "regencies" ("jenis");
CREATE INDEX IF NOT EXISTS "idx_regencies_level" ON "regencies" ("level");
CREATE UNIQUE INDEX IF NOT EXISTS "uk_regencies_kode_tanpa_titik" ON "regencies" ("kode_tanpa_titik");

-- Districts Indexes
CREATE INDEX IF NOT EXISTS "idx_districts_provinsi_id" ON "districts" ("provinsi_id");
CREATE INDEX IF NOT EXISTS "idx_districts_kabupaten_id" ON "districts" ("kabupaten_id");
CREATE INDEX IF NOT EXISTS "idx_districts_nama" ON "districts" ("nama");
CREATE INDEX IF NOT EXISTS "idx_districts_level" ON "districts" ("level");
CREATE UNIQUE INDEX IF NOT EXISTS "uk_districts_kode_tanpa_titik" ON "districts" ("kode_tanpa_titik");

-- Villages Indexes
CREATE INDEX IF NOT EXISTS "idx_villages_provinsi_id" ON "villages" ("provinsi_id");
CREATE INDEX IF NOT EXISTS "idx_villages_kabupaten_id" ON "villages" ("kabupaten_id");
CREATE INDEX IF NOT EXISTS "idx_villages_kecamatan_id" ON "villages" ("kecamatan_id");
CREATE INDEX IF NOT EXISTS "idx_villages_nama" ON "villages" ("nama");
CREATE INDEX IF NOT EXISTS "idx_villages_jenis" ON "villages" ("jenis");
CREATE INDEX IF NOT EXISTS "idx_villages_pos_code" ON "villages" ("pos_code");
CREATE INDEX IF NOT EXISTS "idx_villages_level" ON "villages" ("level");
CREATE UNIQUE INDEX IF NOT EXISTS "uk_villages_kode_tanpa_titik" ON "villages" ("kode_tanpa_titik");

-- ===================================================
-- End of Indexes
-- ===================================================
`;

function generateIndexes() {
  console.log('Generating SQL indexes file...');
  
  const filePath = path.join(outputDir, 'indexes.sql');
  writeFile(filePath, indexesSQL.trim());
  
  console.log(`  Generated ${filePath}`);
  console.log('  NOTE: Indexes sudah termasuk di schema.sql');
}

generateIndexes();
