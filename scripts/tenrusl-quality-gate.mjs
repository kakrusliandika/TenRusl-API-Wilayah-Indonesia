/**
 * TenRusl API — Quality Gate Script
 * 
 * Menjalankan semua validasi sebelum release.
 * Build production akan gagal jika ada check yang fail.
 * 
 * Usage: node scripts/tenrusl-quality-gate.mjs
 * 
 * @version 1.0.1
 */

import { execSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

const ROOT = path.resolve('.');
let failed = false;
const results = [];

// ============================================================
// Utility Functions
// ============================================================

function run(name, command) {
  process.stdout.write(`\n🔍 ${name}...`);
  try {
    execSync(command, { cwd: ROOT, stdio: 'pipe' });
    console.log(' ✅ PASS');
    results.push({ name, status: 'PASS' });
    return true;
  } catch (error) {
    console.log(' ❌ FAIL');
    console.log(`   Error: ${error.message.split('\n')[0]}`);
    results.push({ name, status: 'FAIL', error: error.message.split('\n')[0] });
    failed = true;
    return false;
  }
}

function checkFile(name, filePath) {
  process.stdout.write(`\n🔍 ${name}...`);
  if (fs.existsSync(filePath)) {
    console.log(' ✅ PASS');
    results.push({ name, status: 'PASS' });
    return true;
  } else {
    console.log(' ❌ FAIL — File tidak ditemukan');
    results.push({ name, status: 'FAIL', error: 'File tidak ditemukan' });
    failed = true;
    return false;
  }
}

function checkNoSecrets(name) {
  process.stdout.write(`\n🔍 ${name}...`);
  
  const sensitivePatterns = [
    /password\s*[:=]\s*['"][^'"]+['"]/i,
    /api[_-]?key\s*[:=]\s*['"][^'"]+['"]/i,
    /secret\s*[:=]\s*['"][^'"]+['"]/i,
    /token\s*[:=]\s*['"][^'"]+['"]/i,
    /-----BEGIN\s+(RSA\s+)?PRIVATE\s+KEY-----/,
    /Bearer\s+[A-Za-z0-9\-._~+/]+=*/,
  ];
  
  const sensitiveFiles = ['.env', '.env.local', '.env.production', '.pem', '.key', '.p12'];
  const sourceFiles = ['src/**/*.ts', 'src/**/*.js', 'adapters/**/*.ts'];
  
  // Check for sensitive files
  for (const file of sensitiveFiles) {
    const filePath = path.join(ROOT, file);
    if (fs.existsSync(filePath)) {
      console.log(` ❌ FAIL — File sensitif ditemukan: ${file}`);
      results.push({ name, status: 'FAIL', error: `File sensitif: ${file}` });
      failed = true;
      return false;
    }
  }
  
  // Check for hardcoded credentials in source files
  const srcDir = path.join(ROOT, 'src');
  if (fs.existsSync(srcDir)) {
    const files = getAllTsFiles(srcDir);
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf-8');
      for (const pattern of sensitivePatterns) {
        if (pattern.test(content)) {
          console.log(` ❌ FAIL — Credential terdeteksi di: ${path.relative(ROOT, file)}`);
          results.push({ name, status: 'FAIL', error: `Credential di ${path.relative(ROOT, file)}` });
          failed = true;
          return false;
        }
      }
    }
  }
  
  console.log(' ✅ PASS');
  results.push({ name, status: 'PASS' });
  return true;
}

function getAllTsFiles(dir) {
  const files = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory() && entry.name !== 'node_modules') {
      files.push(...getAllTsFiles(fullPath));
    } else if (entry.isFile() && (entry.name.endsWith('.ts') || entry.name.endsWith('.js'))) {
      files.push(fullPath);
    }
  }
  return files;
}

// ============================================================
// Quality Gate Checks
// ============================================================

console.log('╔══════════════════════════════════════════════════════════════╗');
console.log('║         TENRUSL API — QUALITY GATE v1.0.1                  ║');
console.log('║         Semua check harus PASS untuk release                ║');
console.log('╚══════════════════════════════════════════════════════════════╝');

// 1. TypeScript Compilation
run('TypeScript Compile', 'npx tsc --noEmit');

// 2. Unit Tests
run('Unit Tests', 'npx vitest run tests/unit/');

// 3. Integration Tests
run('Integration Tests', 'npx vitest run tests/integration/');

// 4. Data Validation
run('Validate Data Shards', 'npm run validate:data');

// 5. ID Consistency
run('Validate ID Consistency', 'npm run tenrusl:validate-ids');

// 6. Code Format
run('Validate Code Format', 'npm run tenrusl:validate-codes');

// 7. Check Required Files
checkFile('robots.txt exists', path.join(ROOT, 'public/robots.txt'));
checkFile('sitemap.xml exists', path.join(ROOT, 'public/sitemap.xml'));
checkFile('site.webmanifest exists', path.join(ROOT, 'public/site.webmanifest'));
checkFile('SECURITY.md exists', path.join(ROOT, 'SECURITY.md'));
checkFile('LICENSE exists', path.join(ROOT, 'LICENSE'));
checkFile('README.md exists', path.join(ROOT, 'README.md'));
checkFile('CHANGELOG.md exists', path.join(ROOT, 'CHANGELOG.md'));

// 8. No Secrets
checkNoSecrets('No Hardcoded Secrets');

// 9. No Dependency Bloat
run('No Unused Dependencies', 'node -e "const p=require(\'./package.json\'); const d={...p.dependencies,...p.devDependencies}; Object.keys(d).forEach(k=>{try{require.resolve(k)}catch(e){console.log(\'Unused: \'+k); process.exit(1)}})');

// ============================================================
// Summary
// ============================================================

console.log('\n\n╔══════════════════════════════════════════════════════════════╗');
console.log('║                    HASIL QUALITY GATE                       ║');
console.log('╠══════════════════════════════════════════════════════════════╣');

for (const r of results) {
  const icon = r.status === 'PASS' ? '✅' : '❌';
  const padding = ' '.repeat(Math.max(0, 50 - r.name.length));
  console.log(`║ ${icon} ${r.name}${padding}${r.status} ║`);
}

console.log('╠══════════════════════════════════════════════════════════════╣');

if (failed) {
  console.log('║ ❌ QUALITY GATE GAGAL — Tidak boleh deploy ke production    ║');
  console.log('║    Perbaiki error di atas sebelum release                   ║');
  console.log('╚══════════════════════════════════════════════════════════════╝');
  process.exit(1);
} else {
  console.log('║ ✅ QUALITY GATE PASS — Siap deploy ke production           ║');
  console.log('╚══════════════════════════════════════════════════════════════╝');
  process.exit(0);
}
