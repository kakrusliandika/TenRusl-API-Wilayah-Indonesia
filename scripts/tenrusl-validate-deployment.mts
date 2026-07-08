/**
 * TenRusl API - Deployment Validation Script
 * 
 * Script untuk validasi konfigurasi deployment sebelum production.
 * 
 * Usage: npx tsx scripts/tenrusl-validate-deployment.mts
 * 
 * @module tenrusl-deployment-validation
 */

import * as fs from 'fs';
import * as path from 'path';

// ============================================================
// Types
// ============================================================

interface ValidationResult {
  name: string;
  status: 'PASS' | 'FAIL' | 'WARN';
  message: string;
  details?: string[];
}

interface ValidationReport {
  timestamp: string;
  totalChecks: number;
  passed: number;
  failed: number;
  warnings: number;
  results: ValidationResult[];
}

// ============================================================
// Configuration
// ============================================================

const REQUIRED_FILES = [
  'Dockerfile',
  'docker-compose.yml',
  'package.json',
  '.env.example',
];

const DEPLOYMENT_FILES = [
  'Dockerfile',
  'docker-compose.yml',
  'fly.toml',
  'render.yaml',
  'railway.json',
  'vercel.json',
  'netlify.toml',
  'wrangler.jsonc',
  'deno.json',
];

const ADAPTERS_DIR = 'adapters';
const REQUIRED_ADAPTERS = [
  'node',
  'docker',
  'bun',
  'deno',
  'cloudflare-worker',
  'cloudflare-pages',
  'vercel',
  'netlify',
];

const DATA_DIR = 'public/data/v1.0.1';
const REQUIRED_DATA_FILES = [
  'provinsi/index.json',
  'kabupaten',
  'kecamatan',
  'kelurahan',
  'meta.json',
  'manifest.json',
  'tree.json',
];

// ============================================================
// Validation Functions
// ============================================================

function tenrusl_checkFileExists(filePath: string): boolean {
  return fs.existsSync(filePath);
}

function tenrusl_checkFileContent(filePath: string, patterns: RegExp[]): string[] {
  const content = fs.readFileSync(filePath, 'utf-8');
  const matches: string[] = [];
  
  for (const pattern of patterns) {
    if (pattern.test(content)) {
      matches.push(pattern.toString());
    }
  }
  
  return matches;
}

function tenrusl_validateDockerfile(): ValidationResult {
  const filePath = 'Dockerfile';
  const issues: string[] = [];
  
  if (!tenrusl_checkFileExists(filePath)) {
    return {
      name: 'Dockerfile Exists',
      status: 'FAIL',
      message: 'Dockerfile tidak ditemukan',
    };
  }

  const content = fs.readFileSync(filePath, 'utf-8');
  
  // Check for tsx installation
  if (!content.includes('npm install --global tsx') && !content.includes('tsx')) {
    issues.push('tsx tidak terinstall di Dockerfile');
  }

  // Check CMD uses tsx
  if (!content.includes('CMD ["tsx"')) {
    issues.push('CMD tidak menggunakan tsx untuk menjalankan TypeScript');
  }

  // Check health check uses curl (not wget)
  if (content.includes('wget') && !content.includes('apk add --no-cache curl')) {
    issues.push('Health check menggunakan wget tapi curl tidak terinstall');
  }

  // Check for curl in health check
  if (!content.includes('curl -f http://localhost:3000/api/v1/health')) {
    issues.push('Health check tidak menggunakan curl dengan flag -f');
  }

  // Check apk add runs before USER switch
  const apkAddLine = content.indexOf('apk add --no-cache curl');
  const userLine = content.indexOf('USER tenrusl');
  if (apkAddLine > -1 && userLine > -1 && apkAddLine > userLine) {
    issues.push('apk add curl harus sebelum USER switch (non-root tidak bisa apk add)');
  }

  if (issues.length > 0) {
    return {
      name: 'Dockerfile Configuration',
      status: 'FAIL',
      message: `Dockerfile memiliki ${issues.length} issue`,
      details: issues,
    };
  }

  return {
    name: 'Dockerfile Configuration',
    status: 'PASS',
    message: 'Dockerfile valid',
  };
}

function tenrusl_validateDockerCompose(): ValidationResult {
  const filePath = 'docker-compose.yml';
  const issues: string[] = [];
  
  if (!tenrusl_checkFileExists(filePath)) {
    return {
      name: 'docker-compose.yml Exists',
      status: 'FAIL',
      message: 'docker-compose.yml tidak ditemukan',
    };
  }

  const content = fs.readFileSync(filePath, 'utf-8');
  
  // Check volume mount path
  if (!content.includes('public/data/v1.0.1:/app/public/data/v1.0.1:ro')) {
    issues.push('Volume mount path salah, seharusnya public/data/v1.0.1');
  }

  // Check health check
  if (!content.includes('api/v1/health')) {
    issues.push('Health check path salah, seharusnya /api/v1/health');
  }

  // Check health check uses curl (not wget)
  if (content.includes('wget')) {
    issues.push('Health check masih menggunakan wget (tidak ada di Alpine)');
  }

  if (issues.length > 0) {
    return {
      name: 'docker-compose.yml Configuration',
      status: 'FAIL',
      message: `docker-compose.yml memiliki ${issues.length} issue`,
      details: issues,
    };
  }

  return {
    name: 'docker-compose.yml Configuration',
    status: 'PASS',
    message: 'docker-compose.yml valid',
  };
}

function tenrusl_validateWrangler(): ValidationResult {
  const filePath = 'wrangler.jsonc';
  const issues: string[] = [];
  
  if (!tenrusl_checkFileExists(filePath)) {
    return {
      name: 'wrangler.jsonc Exists',
      status: 'WARN',
      message: 'wrangler.jsonc tidak ditemukan (opsional untuk CF Worker)',
    };
  }

  const content = fs.readFileSync(filePath, 'utf-8');
  
  // Check build command
  if (content.includes('build:worker')) {
    issues.push('Build command masih menggunakan npm run build:worker (tidak ada di package.json)');
  }

  if (!content.includes('"command": "npm run build"')) {
    issues.push('Build command seharusnya npm run build');
  }

  if (issues.length > 0) {
    return {
      name: 'wrangler.jsonc Configuration',
      status: 'FAIL',
      message: `wrangler.jsonc memiliki ${issues.length} issue`,
      details: issues,
    };
  }

  return {
    name: 'wrangler.jsonc Configuration',
    status: 'PASS',
    message: 'wrangler.jsonc valid',
  };
}

function tenrusl_validateVercel(): ValidationResult {
  const filePath = 'vercel.json';
  const issues: string[] = [];
  
  if (!tenrusl_checkFileExists(filePath)) {
    return {
      name: 'vercel.json Exists',
      status: 'WARN',
      message: 'vercel.json tidak ditemukan (opsional untuk Vercel)',
    };
  }

  const content = fs.readFileSync(filePath, 'utf-8');
  
  // Check PORT in env
  if (!content.includes('"PORT"')) {
    issues.push('PORT tidak ada di environment variables');
  }

  if (issues.length > 0) {
    return {
      name: 'vercel.json Configuration',
      status: 'FAIL',
      message: `vercel.json memiliki ${issues.length} issue`,
      details: issues,
    };
  }

  return {
    name: 'vercel.json Configuration',
    status: 'PASS',
    message: 'vercel.json valid',
  };
}

function tenrusl_validateNetlify(): ValidationResult {
  const filePath = 'netlify.toml';
  const issues: string[] = [];
  
  if (!tenrusl_checkFileExists(filePath)) {
    return {
      name: 'netlify.toml Exists',
      status: 'WARN',
      message: 'netlify.toml tidak ditemukan (opsional untuk Netlify)',
    };
  }

  const content = fs.readFileSync(filePath, 'utf-8');
  
  // Check for duplicate routing (edge_functions + redirects both handling /api/*)
  const hasEdgeFunction = /\[\[edge_functions\]\][\s\S]*?path\s*=\s*"\/api\/\*"/.test(content);
  const hasRedirect = /\[\[redirects\]\][\s\S]*?from\s*=\s*"\/api\/\*"/.test(content);
  
  if (hasEdgeFunction && hasRedirect) {
    issues.push('Duplicate routing: edge function dan redirect keduanya handle /api/*');
  }

  if (issues.length > 0) {
    return {
      name: 'netlify.toml Configuration',
      status: 'FAIL',
      message: `netlify.toml memiliki ${issues.length} issue`,
      details: issues,
    };
  }

  return {
    name: 'netlify.toml Configuration',
    status: 'PASS',
    message: 'netlify.toml valid',
  };
}

function tenrusl_validateDataDirectory(): ValidationResult {
  const issues: string[] = [];
  
  // Check data directory exists
  if (!tenrusl_checkFileExists(DATA_DIR)) {
    return {
      name: 'Data Directory Exists',
      status: 'FAIL',
      message: `Data directory ${DATA_DIR} tidak ditemukan`,
    };
  }

  // Check required data files
  for (const file of REQUIRED_DATA_FILES) {
    const fullPath = path.join(DATA_DIR, file);
    if (!tenrusl_checkFileExists(fullPath)) {
      issues.push(`File ${file} tidak ditemukan di ${DATA_DIR}`);
    }
  }

  if (issues.length > 0) {
    return {
      name: 'Data Files',
      status: 'FAIL',
      message: `Data directory memiliki ${issues.length} file yang hilang`,
      details: issues,
    };
  }

  return {
    name: 'Data Files',
    status: 'PASS',
    message: 'Semua data file tersedia',
  };
}

function tenrusl_validateAdapters(): ValidationResult {
  const issues: string[] = [];
  
  // Check adapters directory exists
  if (!tenrusl_checkFileExists(ADAPTERS_DIR)) {
    return {
      name: 'Adapters Directory Exists',
      status: 'FAIL',
      message: `Adapters directory ${ADAPTERS_DIR} tidak ditemukan`,
    };
  }

  // Check required adapters
  for (const adapter of REQUIRED_ADAPTERS) {
    const adapterPath = path.join(ADAPTERS_DIR, adapter);
    if (!tenrusl_checkFileExists(adapterPath)) {
      issues.push(`Adapter ${adapter} tidak ditemukan`);
    }
  }

  if (issues.length > 0) {
    return {
      name: 'Required Adapters',
      status: 'FAIL',
      message: `Adapter directory memiliki ${issues.length} adapter yang hilang`,
      details: issues,
    };
  }

  return {
    name: 'Required Adapters',
    status: 'PASS',
    message: 'Semua adapter tersedia',
  };
}

function tenrusl_validatePackageJson(): ValidationResult {
  const filePath = 'package.json';
  const issues: string[] = [];
  
  if (!tenrusl_checkFileExists(filePath)) {
    return {
      name: 'package.json Exists',
      status: 'FAIL',
      message: 'package.json tidak ditemukan',
    };
  }

  const content = fs.readFileSync(filePath, 'utf-8');
  const pkg = JSON.parse(content);
  
  // Check required scripts
  const requiredScripts = ['dev', 'build', 'test'];
  for (const script of requiredScripts) {
    if (!pkg.scripts || !pkg.scripts[script]) {
      issues.push(`Script "${script}" tidak ada di package.json`);
    }
  }

  // Check engines
  if (!pkg.engines || !pkg.engines.node) {
    issues.push('Engines node version tidak terdefinisi');
  }

  if (issues.length > 0) {
    return {
      name: 'package.json Configuration',
      status: 'FAIL',
      message: `package.json memiliki ${issues.length} issue`,
      details: issues,
    };
  }

  return {
    name: 'package.json Configuration',
    status: 'PASS',
    message: 'package.json valid',
  };
}

// ============================================================
// Main Validation Function
// ============================================================

function tenrusl_validateDeployment(): ValidationReport {
  const results: ValidationResult[] = [];
  
  // Run all validations
  results.push(tenrusl_validateDockerfile());
  results.push(tenrusl_validateDockerCompose());
  results.push(tenrusl_validateWrangler());
  results.push(tenrusl_validateVercel());
  results.push(tenrusl_validateNetlify());
  results.push(tenrusl_validateDataDirectory());
  results.push(tenrusl_validateAdapters());
  results.push(tenrusl_validatePackageJson());

  // Count results
  const passed = results.filter(r => r.status === 'PASS').length;
  const failed = results.filter(r => r.status === 'FAIL').length;
  const warnings = results.filter(r => r.status === 'WARN').length;

  return {
    timestamp: new Date().toISOString(),
    totalChecks: results.length,
    passed,
    failed,
    warnings,
    results,
  };
}

// ============================================================
// CLI Entry Point
// ============================================================

function tenrusl_printReport(report: ValidationReport): void {
  console.log('='.repeat(60));
  console.log('TenRusl API - Deployment Validation Report');
  console.log('='.repeat(60));
  console.log(`Timestamp: ${report.timestamp}`);
  console.log(`Total Checks: ${report.totalChecks}`);
  console.log(`Passed: ${report.passed}`);
  console.log(`Failed: ${report.failed}`);
  console.log(`Warnings: ${report.warnings}`);
  console.log('='.repeat(60));
  console.log('');

  for (const result of report.results) {
    const statusIcon = result.status === 'PASS' ? '✅' : 
                       result.status === 'FAIL' ? '❌' : '⚠️';
    console.log(`${statusIcon} ${result.name}: ${result.message}`);
    
    if (result.details && result.details.length > 0) {
      for (const detail of result.details) {
        console.log(`   - ${detail}`);
      }
    }
    console.log('');
  }

  console.log('='.repeat(60));
  
  if (report.failed > 0) {
    console.log('❌ VALIDATION FAILED - Deployment tidak aman');
    process.exit(1);
  } else if (report.warnings > 0) {
    console.log('⚠️ VALIDATION PASSED WITH WARNINGS');
    process.exit(0);
  } else {
    console.log('✅ VALIDATION PASSED - Deployment aman');
    process.exit(0);
  }
}

// Run validation if this file is executed directly
const isMainModule = import.meta.url.endsWith(process.argv[1]?.replace(/\\/g, '/') ?? '');
if (isMainModule) {
  const report = tenrusl_validateDeployment();
  tenrusl_printReport(report);
}

export { tenrusl_validateDeployment, tenrusl_printReport, type ValidationReport, type ValidationResult };
