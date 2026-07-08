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

function writeSchemaFile(filePath, content) {
  ensureDirectoryExistence(filePath);
  fs.writeFileSync(filePath, content, 'utf8');
}

// Schema SQL dengan field lengkap
const schemasSQL = `
-- ===================================================
-- TenRusl API Wilayah Indonesia v1.0.1
-- Database Schema untuk Backup & Import
-- Generated: ${new Date().toISOString()}
-- ===================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ----------------------------
-- Table: provinces (Provinsi)
-- ----------------------------
DROP TABLE IF EXISTS "provinces";
CREATE TABLE "provinces" (
  "id" VARCHAR(20) NOT NULL COMMENT 'ID provinsi (2 digit)',
  "kode" VARCHAR(30) NOT NULL COMMENT 'Kode wilayah dengan format titik (11)',
  "kode_tanpa_titik" VARCHAR(20) NOT NULL COMMENT 'Kode wilayah tanpa titik (11)',
  "nama" VARCHAR(255) NOT NULL COMMENT 'Nama provinsi (original uppercase)',
  "nama_normal" VARCHAR(255) NOT NULL COMMENT 'Nama provinsi (normalized)',
  "level" VARCHAR(50) NOT NULL DEFAULT 'provinsi' COMMENT 'Level wilayah',
  "data_version" VARCHAR(20) NOT NULL DEFAULT 'v1.0.1' COMMENT 'Versi data',
  "created_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Tanggal dibuat',
  "updated_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT 'Tanggal diupdate',
  PRIMARY KEY ("id"),
  UNIQUE KEY "uk_provinces_kode_tanpa_titik" ("kode_tanpa_titik"),
  KEY "idx_provinces_nama" ("nama"),
  KEY "idx_provinces_level" ("level")
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Tabel Provinsi';

-- ----------------------------
-- Table: regencies (Kabupaten/Kota)
-- ----------------------------
DROP TABLE IF EXISTS "regencies";
CREATE TABLE "regencies" (
  "id" VARCHAR(20) NOT NULL COMMENT 'ID kabupaten/kota (4 digit)',
  "kode" VARCHAR(30) NOT NULL COMMENT 'Kode wilayah dengan format titik (11.01)',
  "kode_tanpa_titik" VARCHAR(20) NOT NULL COMMENT 'Kode wilayah tanpa titik (1101)',
  "nama" VARCHAR(255) NOT NULL COMMENT 'Nama kabupaten/kota (original uppercase)',
  "nama_normal" VARCHAR(255) NOT NULL COMMENT 'Nama kabupaten/kota (normalized)',
  "jenis" VARCHAR(50) NULL COMMENT 'Jenis wilayah (kabupaten/kota)',
  "level" VARCHAR(50) NOT NULL DEFAULT 'kabupaten' COMMENT 'Level wilayah',
  "provinsi_id" VARCHAR(20) NOT NULL COMMENT 'ID provinsi parent',
  "data_version" VARCHAR(20) NOT NULL DEFAULT 'v1.0.1' COMMENT 'Versi data',
  "created_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Tanggal dibuat',
  "updated_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT 'Tanggal diupdate',
  PRIMARY KEY ("id"),
  UNIQUE KEY "uk_regencies_kode_tanpa_titik" ("kode_tanpa_titik"),
  KEY "idx_regencies_provinsi_id" ("provinsi_id"),
  KEY "idx_regencies_nama" ("nama"),
  KEY "idx_regencies_jenis" ("jenis"),
  KEY "idx_regencies_level" ("level"),
  CONSTRAINT "fk_regencies_provinsi" FOREIGN KEY ("provinsi_id") REFERENCES "provinces" ("id") ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Tabel Kabupaten/Kota';

-- ----------------------------
-- Table: districts (Kecamatan)
-- ----------------------------
DROP TABLE IF EXISTS "districts";
CREATE TABLE "districts" (
  "id" VARCHAR(20) NOT NULL COMMENT 'ID kecamatan (6-7 digit)',
  "kode" VARCHAR(30) NOT NULL COMMENT 'Kode wilayah dengan format titik (11.01.01)',
  "kode_tanpa_titik" VARCHAR(20) NOT NULL COMMENT 'Kode wilayah tanpa titik (110101)',
  "nama" VARCHAR(255) NOT NULL COMMENT 'Nama kecamatan (original uppercase)',
  "nama_normal" VARCHAR(255) NOT NULL COMMENT 'Nama kecamatan (normalized)',
  "level" VARCHAR(50) NOT NULL DEFAULT 'kecamatan' COMMENT 'Level wilayah',
  "provinsi_id" VARCHAR(20) NOT NULL COMMENT 'ID provinsi parent',
  "kabupaten_id" VARCHAR(20) NOT NULL COMMENT 'ID kabupaten/kota parent',
  "data_version" VARCHAR(20) NOT NULL DEFAULT 'v1.0.1' COMMENT 'Versi data',
  "created_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Tanggal dibuat',
  "updated_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT 'Tanggal diupdate',
  PRIMARY KEY ("id"),
  UNIQUE KEY "uk_districts_kode_tanpa_titik" ("kode_tanpa_titik"),
  KEY "idx_districts_provinsi_id" ("provinsi_id"),
  KEY "idx_districts_kabupaten_id" ("kabupaten_id"),
  KEY "idx_districts_nama" ("nama"),
  KEY "idx_districts_level" ("level"),
  CONSTRAINT "fk_districts_kabupaten" FOREIGN KEY ("kabupaten_id") REFERENCES "regencies" ("id") ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Tabel Kecamatan';

-- ----------------------------
-- Table: villages (Kelurahan/Desa)
-- ----------------------------
DROP TABLE IF EXISTS "villages";
CREATE TABLE "villages" (
  "id" VARCHAR(20) NOT NULL COMMENT 'ID kelurahan/desa (10 digit)',
  "kode" VARCHAR(30) NOT NULL COMMENT 'Kode wilayah dengan format titik (11.01.01.1001)',
  "kode_tanpa_titik" VARCHAR(20) NOT NULL COMMENT 'Kode wilayah tanpa titik (1101011001)',
  "nama" VARCHAR(255) NOT NULL COMMENT 'Nama kelurahan/desa (original uppercase)',
  "nama_normal" VARCHAR(255) NOT NULL COMMENT 'Nama kelurahan/desa (normalized)',
  "jenis" VARCHAR(50) NULL COMMENT 'Jenis wilayah (kelurahan/desa)',
  "level" VARCHAR(50) NOT NULL DEFAULT 'kelurahan' COMMENT 'Level wilayah',
  "provinsi_id" VARCHAR(20) NOT NULL COMMENT 'ID provinsi parent',
  "kabupaten_id" VARCHAR(20) NOT NULL COMMENT 'ID kabupaten/kota parent',
  "kecamatan_id" VARCHAR(20) NOT NULL COMMENT 'ID kecamatan parent',
  "pos_code" VARCHAR(20) NULL COMMENT 'Kode pos',
  "data_version" VARCHAR(20) NOT NULL DEFAULT 'v1.0.1' COMMENT 'Versi data',
  "created_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Tanggal dibuat',
  "updated_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT 'Tanggal diupdate',
  PRIMARY KEY ("id"),
  UNIQUE KEY "uk_villages_kode_tanpa_titik" ("kode_tanpa_titik"),
  KEY "idx_villages_provinsi_id" ("provinsi_id"),
  KEY "idx_villages_kabupaten_id" ("kabupaten_id"),
  KEY "idx_villages_kecamatan_id" ("kecamatan_id"),
  KEY "idx_villages_nama" ("nama"),
  KEY "idx_villages_jenis" ("jenis"),
  KEY "idx_villages_pos_code" ("pos_code"),
  KEY "idx_villages_level" ("level"),
  CONSTRAINT "fk_villages_kecamatan" FOREIGN KEY ("kecamatan_id") REFERENCES "districts" ("id") ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Tabel Kelurahan/Desa';

SET FOREIGN_KEY_CHECKS = 1;

-- ===================================================
-- End of Schema
-- ===================================================
`;

function generateSchema() {
  console.log('Generating SQL schema...');

  // Tulis schema.sql
  const schemaFilePath = path.join(outputDir, 'schema.sql');
  writeSchemaFile(schemaFilePath, schemasSQL.trim());
  console.log(`  Generated ${schemaFilePath}`);

  console.log('SQL schema generated successfully.');
}

generateSchema();
