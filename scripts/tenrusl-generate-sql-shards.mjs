import fs from 'fs';
import path from 'path';

const version = 'v1.0.1';
const outputDir = path.join('data', 'sql', version);
const normDir = path.join('data', 'normalized');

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

function escapeString(str) {
  if (!str) return '';
  return String(str).replace(/'/g, "''");
}

function getCurrentTimestamp() {
  return new Date().toISOString().slice(0, 19).replace('T', ' ');
}

function generateProvinsiSQL() {
  console.log('Generating provinsi SQL shards...');
  const data = JSON.parse(fs.readFileSync(path.join(normDir, 'provinsi.json'), 'utf-8'));
  const timestamp = getCurrentTimestamp();
  
  const sqls = [];
  for (const prov of data) {
    const sql = `INSERT INTO "provinces" ("id", "kode", "kode_tanpa_titik", "nama", "nama_normal", "level", "data_version", "created_at", "updated_at") VALUES ('${prov.id}', '${escapeString(prov.kode)}', '${escapeString(prov.kode_tanpa_titik)}', '${escapeString(prov.nama)}', '${escapeString(prov.nama_normal)}', '${prov.level}', 'v1.0.1', '${timestamp}', '${timestamp}');`;
    sqls.push(sql);
  }
  
  // Write index.sql (all provinsi)
  const indexPath = path.join(outputDir, 'provinsi', 'index.sql');
  writeFile(indexPath, sqls.join('\n'));
  
  // Write full/provinsi.sql
  const fullPath = path.join(outputDir, 'full', 'provinsi.sql');
  const fullContent = `-- Provinsi Data (${data.length} records)\n-- Generated: ${new Date().toISOString()}\n\n` + sqls.join('\n');
  writeFile(fullPath, fullContent);
  
  console.log(`  Generated ${data.length} provinsi records`);
  return sqls;
}

function generateKabupatenSQL() {
  console.log('Generating kabupaten SQL shards...');
  const data = JSON.parse(fs.readFileSync(path.join(normDir, 'kabupaten.json'), 'utf-8'));
  const timestamp = getCurrentTimestamp();
  
  // Group by provinsi_id
  const byProv = new Map();
  const allSqls = [];
  
  for (const kab of data) {
    const sql = `INSERT INTO "regencies" ("id", "kode", "kode_tanpa_titik", "nama", "nama_normal", "jenis", "level", "provinsi_id", "data_version", "created_at", "updated_at") VALUES ('${kab.id}', '${escapeString(kab.kode)}', '${escapeString(kab.kode_tanpa_titik)}', '${escapeString(kab.nama)}', '${escapeString(kab.nama_normal)}', '${escapeString(kab.jenis || '')}', '${kab.level}', '${kab.provinsi_id}', 'v1.0.1', '${timestamp}', '${timestamp}');`;
    
    if (!byProv.has(kab.provinsi_id)) {
      byProv.set(kab.provinsi_id, []);
    }
    byProv.get(kab.provinsi_id).push({ sql, id: kab.id });
    allSqls.push(sql);
  }
  
  // Write per provinsi
  for (const [provId, kabs] of byProv.entries()) {
    // index.sql per provinsi
    const indexPath = path.join(outputDir, 'kabupaten', provId, 'index.sql');
    writeFile(indexPath, kabs.map(k => k.sql).join('\n'));
    
    // individual files per kabupaten
    for (const kab of kabs) {
      const filePath = path.join(outputDir, 'kabupaten', provId, `${kab.id}.sql`);
      writeFile(filePath, kab.sql);
    }
  }
  
  // Write full/kabupaten.sql
  const fullPath = path.join(outputDir, 'full', 'kabupaten.sql');
  const fullContent = `-- Kabupaten/Kota Data (${data.length} records)\n-- Generated: ${new Date().toISOString()}\n\n` + allSqls.join('\n');
  writeFile(fullPath, fullContent);
  
  console.log(`  Generated ${data.length} kabupaten records`);
  return allSqls;
}

function generateKecamatanSQL() {
  console.log('Generating kecamatan SQL shards...');
  const data = JSON.parse(fs.readFileSync(path.join(normDir, 'kecamatan.json'), 'utf-8'));
  const timestamp = getCurrentTimestamp();
  
  // Group by provinsi_id/kabupaten_id
  const byKab = new Map();
  const allSqls = [];
  
  for (const kec of data) {
    const sql = `INSERT INTO "districts" ("id", "kode", "kode_tanpa_titik", "nama", "nama_normal", "level", "provinsi_id", "kabupaten_id", "data_version", "created_at", "updated_at") VALUES ('${kec.id}', '${escapeString(kec.kode)}', '${escapeString(kec.kode_tanpa_titik)}', '${escapeString(kec.nama)}', '${escapeString(kec.nama_normal)}', '${kec.level}', '${kec.provinsi_id}', '${kec.kabupaten_id}', 'v1.0.1', '${timestamp}', '${timestamp}');`;
    
    const key = `${kec.provinsi_id}/${kec.kabupaten_id}`;
    if (!byKab.has(key)) {
      byKab.set(key, []);
    }
    byKab.get(key).push({ sql, id: kec.id });
    allSqls.push(sql);
  }
  
  // Write per kabupaten
  for (const [key, kecs] of byKab.entries()) {
    const [provId, kabId] = key.split('/');
    
    // index.sql per kabupaten
    const indexPath = path.join(outputDir, 'kecamatan', provId, kabId, 'index.sql');
    writeFile(indexPath, kecs.map(k => k.sql).join('\n'));
    
    // individual files per kecamatan
    for (const kec of kecs) {
      const filePath = path.join(outputDir, 'kecamatan', provId, kabId, `${kec.id}.sql`);
      writeFile(filePath, kec.sql);
    }
  }
  
  // Write full/kecamatan.sql
  const fullPath = path.join(outputDir, 'full', 'kecamatan.sql');
  const fullContent = `-- Kecamatan Data (${data.length} records)\n-- Generated: ${new Date().toISOString()}\n\n` + allSqls.join('\n');
  writeFile(fullPath, fullContent);
  
  console.log(`  Generated ${data.length} kecamatan records`);
  return allSqls;
}

function generateKelurahanSQL() {
  console.log('Generating kelurahan SQL shards (this may take a while)...');
  const data = JSON.parse(fs.readFileSync(path.join(normDir, 'kelurahan.json'), 'utf-8'));
  const timestamp = getCurrentTimestamp();
  
  // Group by provinsi_id/kabupaten_id/kecamatan_id
  const byKec = new Map();
  const allSqls = [];
  
  for (const kel of data) {
    const posCode = kel.pos_code || kel.kode_pos || '';
    const sql = `INSERT INTO "villages" ("id", "kode", "kode_tanpa_titik", "nama", "nama_normal", "jenis", "level", "provinsi_id", "kabupaten_id", "kecamatan_id", "pos_code", "data_version", "created_at", "updated_at") VALUES ('${kel.id}', '${escapeString(kel.kode)}', '${escapeString(kel.kode_tanpa_titik)}', '${escapeString(kel.nama)}', '${escapeString(kel.nama_normal)}', '${escapeString(kel.jenis || '')}', '${kel.level}', '${kel.provinsi_id}', '${kel.kabupaten_id}', '${kel.kecamatan_id}', '${escapeString(posCode)}', 'v1.0.1', '${timestamp}', '${timestamp}');`;
    
    const key = `${kel.provinsi_id}/${kel.kabupaten_id}/${kel.kecamatan_id}`;
    if (!byKec.has(key)) {
      byKec.set(key, []);
    }
    byKec.get(key).push({ sql, id: kel.id });
    allSqls.push(sql);
  }
  
  // Write per kecamatan
  for (const [key, kels] of byKec.entries()) {
    const [provId, kabId, kecId] = key.split('/');
    
    // index.sql per kecamatan
    const indexPath = path.join(outputDir, 'kelurahan', provId, kabId, kecId, 'index.sql');
    writeFile(indexPath, kels.map(k => k.sql).join('\n'));
    
    // individual files per kelurahan
    for (const kel of kels) {
      const filePath = path.join(outputDir, 'kelurahan', provId, kabId, kecId, `${kel.id}.sql`);
      writeFile(filePath, kel.sql);
    }
  }
  
  // Write full/kelurahan.sql
  const fullPath = path.join(outputDir, 'full', 'kelurahan.sql');
  const fullContent = `-- Kelurahan/Desa Data (${data.length} records)\n-- Generated: ${new Date().toISOString()}\n\n` + allSqls.join('\n');
  writeFile(fullPath, fullContent);
  
  console.log(`  Generated ${data.length} kelurahan records`);
  return allSqls;
}

function generateAllSQL(provinsiSqls, kabupatenSqls, kecamatanSqls, kelurahanSqls) {
  console.log('Generating full/all.sql...');
  
  const header = `-- ===================================================
-- TenRusl API Wilayah Indonesia v1.0.1
-- Complete Database Dump
-- Generated: ${new Date().toISOString()}
-- ===================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- Disable autocommit for faster import
SET autocommit = 0;

`;

  const footer = `
-- Commit all changes
COMMIT;

SET FOREIGN_KEY_CHECKS = 1;

-- ===================================================
-- End of Complete Database Dump
-- ===================================================
`;

  const allContent = header +
    `-- Provinsi (${provinsiSqls.length} records)\n` + provinsiSqls.join('\n') + '\n\n' +
    `-- Kabupaten/Kota (${kabupatenSqls.length} records)\n` + kabupatenSqls.join('\n') + '\n\n' +
    `-- Kecamatan (${kecamatanSqls.length} records)\n` + kecamatanSqls.join('\n') + '\n\n' +
    `-- Kelurahan/Desa (${kelurahanSqls.length} records)\n` + kelurahanSqls.join('\n') +
    footer;
  
  const allPath = path.join(outputDir, 'full', 'all.sql');
  writeFile(allPath, allContent);
  
  console.log(`  Generated full/all.sql with ${provinsiSqls.length + kabupatenSqls.length + kecamatanSqls.length + kelurahanSqls.length} total records`);
}

function generateSQLShards() {
  console.log('Generating SQL shard INSERT files...');
  
  const provinsiSqls = generateProvinsiSQL();
  const kabupatenSqls = generateKabupatenSQL();
  const kecamatanSqls = generateKecamatanSQL();
  const kelurahanSqls = generateKelurahanSQL();
  
  generateAllSQL(provinsiSqls, kabupatenSqls, kecamatanSqls, kelurahanSqls);
  
  console.log('SQL shard files generated successfully.');
}

generateSQLShards();
