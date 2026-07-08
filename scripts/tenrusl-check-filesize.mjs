/**
 * TenRusl API — Check File Size Script
 * 
 * Memeriksa ukuran file untuk memastikan tidak ada file runtime
 * yang terlalu besar, dan data kelurahan tidak menumpuk dalam
 * satu file besar.
 * 
 * Usage: node scripts/tenrusl-check-filesize.mjs
 * 
 * @version 1.0.1
 */

import * as fs from 'fs';
import * as path from 'path';

const ROOT = path.resolve('.');
let failed = false;
const findings = [];

// ============================================================
// Size Limits
// ============================================================

const LIMITS = {
  // Runtime source files
  'src/**/*.ts': { max: 100 * 1024, label: 'Source TypeScript' }, // 100KB
  'adapters/**/*.ts': { max: 50 * 1024, label: 'Adapter TypeScript' }, // 50KB
  
  // Public files
  'public/js/*.js': { max: 100 * 1024, label: 'Client JavaScript' }, // 100KB
  'public/css/*.css': { max: 100 * 1024, label: 'Client CSS' }, // 100KB
  'public/index.html': { max: 200 * 1024, label: 'HTML Landing Page' }, // 200KB
  
  // Data shard files — KRITICAL: Tidak boleh terlalu besar
  'public/data/**/*.json': { max: 500 * 1024, label: 'Data JSON Shard' }, // 500KB
  
  // Build output
  'dist/**/*.js': { max: 500 * 1024, label: 'Build Output' }, // 500KB
  
  // Total package size
  'TOTAL': { max: 50 * 1024 * 1024, label: 'Total Package' }, // 50MB
};

// ============================================================
// Check Functions
// ============================================================

function checkDirectory(dir, label) {
  if (!fs.existsSync(dir)) return;
  
  const files = getAllFiles(dir);
  let totalSize = 0;
  
  for (const file of files) {
    const stat = fs.statSync(file);
    const relPath = path.relative(ROOT, file);
    
    // Check individual file size
    if (file.endsWith('.ts') && stat.size > 100 * 1024) {
      findings.push({
        type: 'LARGE_SOURCE',
        file: relPath,
        size: stat.size,
        limit: 100 * 1024,
        detail: `Source file terlalu besar: ${relPath} (${formatSize(stat.size)})`,
      });
      console.log(`  ⚠️  ${relPath} — ${formatSize(stat.size)} (limit: ${formatSize(100 * 1024)})`);
    }
    
    if (file.endsWith('.json') && file.includes('data/') && stat.size > 500 * 1024) {
      findings.push({
        type: 'LARGE_SHARD',
        file: relPath,
        size: stat.size,
        limit: 500 * 1024,
        detail: `Data shard terlalu besar: ${relPath} (${formatSize(stat.size)})`,
      });
      console.log(`  ❌ ${relPath} — ${formatSize(stat.size)} (limit: ${formatSize(500 * 1024)})`);
      failed = true;
    }
    
    if (file.endsWith('.js') && !file.includes('node_modules') && stat.size > 100 * 1024) {
      findings.push({
        type: 'LARGE_JS',
        file: relPath,
        size: stat.size,
        limit: 100 * 1024,
        detail: `JavaScript file terlalu besar: ${relPath} (${formatSize(stat.size)})`,
      });
      console.log(`  ⚠️  ${relPath} — ${formatSize(stat.size)} (limit: ${formatSize(100 * 1024)})`);
    }
    
    totalSize += stat.size;
  }
  
  return totalSize;
}

function checkKelurahanShards() {
  console.log('\n🏘️  Memeriksa ukuran shard kelurahan...\n');
  
  const kelurahanDir = path.join(ROOT, 'public/data/v1.0.1/kelurahan');
  if (!fs.existsSync(kelurahanDir)) {
    console.log('  ℹ️  Direktori kelurahan tidak ditemukan');
    return;
  }
  
  // Check each kecamatan-level index.json
  function checkLevel(dir, depth = 0) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      
      if (entry.isDirectory()) {
        checkLevel(fullPath, depth + 1);
      } else if (entry.name === 'index.json') {
        const stat = fs.statSync(fullPath);
        const relPath = path.relative(ROOT, fullPath);
        
        if (stat.size > 200 * 1024) {
          findings.push({
            type: 'LARGE_INDEX',
            file: relPath,
            size: stat.size,
            detail: `Index shard terlalu besar: ${relPath} (${formatSize(stat.size)})`,
          });
          console.log(`  ❌ ${relPath} — ${formatSize(stat.size)}`);
          failed = true;
        }
      }
    }
  }
  
  checkLevel(kelurahanDir);
}

function checkTotalPackageSize() {
  console.log('\n📦 Memeriksa total ukuran package...\n');
  
  let totalSize = 0;
  const dirs = ['src', 'adapters', 'public', 'scripts'];
  
  for (const dir of dirs) {
    const dirPath = path.join(ROOT, dir);
    if (fs.existsSync(dirPath)) {
      totalSize += checkDirectory(dirPath, dir);
    }
  }
  
  console.log(`  Total size: ${formatSize(totalSize)}`);
  
  if (totalSize > 50 * 1024 * 1024) {
    findings.push({
      type: 'PACKAGE_TOO_LARGE',
      file: '.',
      size: totalSize,
      detail: `Package terlalu besar: ${formatSize(totalSize)} (limit: 50MB)`,
    });
    failed = true;
  }
}

function getAllFiles(dir) {
  const files = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    
    if (entry.name === 'node_modules') continue;
    if (entry.name === '.git') continue;
    
    if (entry.isDirectory()) {
      files.push(...getAllFiles(fullPath));
    } else {
      files.push(fullPath);
    }
  }
  
  return files;
}

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

// ============================================================
// Main
// ============================================================

console.log('╔══════════════════════════════════════════════════════════════╗');
console.log('║         TENRUSL API — CHECK FILE SIZE v1.0.1                ║');
console.log('║         Memeriksa ukuran file runtime dan data shards        ║');
console.log('╚══════════════════════════════════════════════════════════════╝');

checkKelurahanShards();
checkTotalPackageSize();

// Summary
console.log('\n══════════════════════════════════════════════════════════════');

if (failed) {
  console.log(`\n❌ Ditemukan ${findings.length} masalah ukuran file:\n`);
  for (const f of findings) {
    console.log(`  - [${f.type}] ${f.detail}`);
  }
  console.log('\n⚠️  Perbaiki masalah di atas sebelum release!');
  process.exit(1);
} else {
  console.log('✅ Semua file dalam batas ukuran yang diizinkan');
  process.exit(0);
}
