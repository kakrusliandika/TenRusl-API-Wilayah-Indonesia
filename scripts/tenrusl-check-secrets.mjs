/**
 * TenRusl API — Check Secrets Script
 * 
 * Memeriksa apakah ada file rahasia atau credential yang tidak sengaja
 * ter-commit ke repository.
 * 
 * Usage: node scripts/tenrusl-check-secrets.mjs
 * 
 * @version 1.0.1
 */

import * as fs from 'fs';
import * as path from 'path';

const ROOT = path.resolve('.');
let failed = false;
const findings = [];

// ============================================================
// Sensitive File Patterns
// ============================================================

const SENSITIVE_FILES = [
  '.env',
  '.env.local',
  '.env.development',
  '.env.production',
  '.env.staging',
  '.env.test',
  '*.pem',
  '*.key',
  '*.p12',
  '*.pfx',
  '*.jks',
  'id_rsa',
  'id_dsa',
  'id_ecdsa',
  'id_ed25519',
  '*.keystore',
];

// ============================================================
// Credential Patterns in Source Code
// ============================================================

const CREDENTIAL_PATTERNS = [
  { pattern: /password\s*[:=]\s*['"][^'"]{4,}['"]/i, name: 'Password' },
  { pattern: /api[_-]?key\s*[:=]\s*['"][^'"]{8,}['"]/i, name: 'API Key' },
  { pattern: /secret[_-]?key\s*[:=]\s*['"][^'"]{8,}['"]/i, name: 'Secret Key' },
  { pattern: /access[_-]?token\s*[:=]\s*['"][^'"]{8,}['"]/i, name: 'Access Token' },
  { pattern: /auth[_-]?token\s*[:=]\s*['"][^'"]{8,}['"]/i, name: 'Auth Token' },
  { pattern: /-----BEGIN\s+(RSA\s+)?PRIVATE\s+KEY-----/, name: 'Private Key' },
  { pattern: /Bearer\s+[A-Za-z0-9\-._~+/]{20,}=*/, name: 'Bearer Token' },
  { pattern: /mongodb(\+srv)?:\/\/[^@]+@/, name: 'MongoDB URI with credentials' },
  { pattern: /mysql:\/\/[^@]+@/, name: 'MySQL URI with credentials' },
  { pattern: /postgres(ql)?:\/\/[^@]+@/, name: 'PostgreSQL URI with credentials' },
  { pattern: /redis:\/\/[^@]+@/, name: 'Redis URI with credentials' },
  { pattern: /AKIA[0-9A-Z]{16}/, name: 'AWS Access Key' },
  { pattern: /sk-[a-zA-Z0-9]{48}/, name: 'OpenAI API Key' },
  { pattern: /ghp_[a-zA-Z0-9]{36}/, name: 'GitHub Personal Access Token' },
  { pattern: /glpat-[a-zA-Z0-9\-]{20}/, name: 'GitLab Personal Access Token' },
  { pattern: /xox[bpsa]-[a-zA-Z0-9\-]+/, name: 'Slack Token' },
];

// ============================================================
// Check Functions
// ============================================================

function checkSensitiveFiles() {
  console.log('\n📁 Memeriksa file sensitif...\n');
  
  for (const pattern of SENSITIVE_FILES) {
    const baseName = pattern.replace('*', '');
    
    // Check root directory
    const filePath = path.join(ROOT, pattern);
    if (fs.existsSync(filePath)) {
      findings.push({
        type: 'SENSITIVE_FILE',
        file: pattern,
        detail: `File sensitif ditemukan: ${pattern}`,
      });
      console.log(`  ❌ ${pattern} — File sensitif ditemukan!`);
      failed = true;
    }
  }
  
  // Check if .env is in .gitignore
  if (fs.existsSync(path.join(ROOT, '.gitignore'))) {
    const gitignore = fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf-8');
    if (!gitignore.includes('.env')) {
      findings.push({
        type: 'GITIGNORE',
        file: '.gitignore',
        detail: '.env tidak ada di .gitignore',
      });
      console.log('  ⚠️  .gitignore tidak mengandung .env');
    }
  }
}

function checkSourceFiles() {
  console.log('\n📝 Memeriksa source files...\n');
  
  const srcDirs = ['src', 'adapters', 'scripts'];
  
  for (const dir of srcDirs) {
    const dirPath = path.join(ROOT, dir);
    if (!fs.existsSync(dirPath)) continue;
    
    const files = getAllSourceFiles(dirPath);
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf-8');
      const relPath = path.relative(ROOT, file);
      
      for (const { pattern, name } of CREDENTIAL_PATTERNS) {
        if (pattern.test(content)) {
          findings.push({
            type: 'CREDENTIAL_IN_CODE',
            file: relPath,
            detail: `${name} terdeteksi di ${relPath}`,
          });
          console.log(`  ❌ ${name} terdeteksi di: ${relPath}`);
          failed = true;
        }
      }
    }
  }
}

function getAllSourceFiles(dir) {
  const files = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    
    if (entry.isDirectory() && entry.name !== 'node_modules') {
      files.push(...getAllSourceFiles(fullPath));
    } else if (entry.isFile() && (
      entry.name.endsWith('.ts') ||
      entry.name.endsWith('.js') ||
      entry.name.endsWith('.mjs') ||
      entry.name.endsWith('.json')
    )) {
      files.push(fullPath);
    }
  }
  
  return files;
}

// ============================================================
// Main
// ============================================================

console.log('╔══════════════════════════════════════════════════════════════╗');
console.log('║         TENRUSL API — CHECK SECRETS v1.0.1                  ║');
console.log('║         Memeriksa file rahasia dan credential               ║');
console.log('╚══════════════════════════════════════════════════════════════╝');

checkSensitiveFiles();
checkSourceFiles();

// Summary
console.log('\n══════════════════════════════════════════════════════════════');

if (findings.length === 0) {
  console.log('✅ Tidak ditemukan file rahasia atau credential');
  process.exit(0);
} else {
  console.log(`\n❌ Ditemukan ${findings.length} masalah keamanan:\n`);
  for (const f of findings) {
    console.log(`  - [${f.type}] ${f.detail}`);
  }
  console.log('\n⚠️  Perbaiki masalah di atas sebelum commit/push!');
  process.exit(1);
}
