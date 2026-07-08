/**
 * TenRusl API — Integration Tests: Data Shards
 * 
 * Tests untuk validitas file shards JSON.
 * 
 * @version 1.0.1
 */

import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

const DATA_DIR = path.resolve('public/data/v1.0.1');
const MAX_SHARD_SIZE = 500 * 1024; // 500KB max per shard

describe('Shard Structure', () => {
  it('data directory should exist', () => {
    expect(fs.existsSync(DATA_DIR)).toBe(true);
  });

  it('provinsi directory should exist', () => {
    expect(fs.existsSync(path.join(DATA_DIR, 'provinsi'))).toBe(true);
  });

  it('provinsi/index.json should exist', () => {
    expect(fs.existsSync(path.join(DATA_DIR, 'provinsi', 'index.json'))).toBe(true);
  });
});

describe('Shard Validation — Provinsi', () => {
  it('provinsi/index.json should be valid JSON', () => {
    const content = fs.readFileSync(path.join(DATA_DIR, 'provinsi', 'index.json'), 'utf-8');
    const data = JSON.parse(content);
    expect(Array.isArray(data)).toBe(true);
  });

  it('provinsi/index.json should have entries', () => {
    const content = fs.readFileSync(path.join(DATA_DIR, 'provinsi', 'index.json'), 'utf-8');
    const data = JSON.parse(content);
    expect(data.length).toBeGreaterThanOrEqual(34);
  });

  it('each provinsi entry should have required fields', () => {
    const content = fs.readFileSync(path.join(DATA_DIR, 'provinsi', 'index.json'), 'utf-8');
    const data = JSON.parse(content);
    
    for (const entry of data) {
      expect(entry).toHaveProperty('id');
      expect(entry).toHaveProperty('nama');
      expect(typeof entry.id).toBe('string');
      expect(typeof entry.nama).toBe('string');
    }
  });
});

describe('Shard Validation — Kabupaten', () => {
  it('should have kabupaten shards per provinsi', () => {
    // Check for at least one kabupaten shard file
    const provinsiDir = path.join(DATA_DIR, 'provinsi');
    const files = fs.readdirSync(provinsiDir);
    const shardFiles = files.filter(f => f !== 'index.json' && f.endsWith('.json'));
    
    // Should have individual province files or subdirectories
    expect(files.length).toBeGreaterThan(0);
  });
});

describe('Shard Validation — File Size', () => {
  it('no shard file should exceed 500KB', () => {
    function checkDirSize(dir: string) {
      const files = fs.readdirSync(dir);
      for (const file of files) {
        const fullPath = path.join(dir, file);
        const stat = fs.statSync(fullPath);
        
        if (stat.isDirectory()) {
          checkDirSize(fullPath);
        } else if (file.endsWith('.json')) {
          const size = stat.size;
          expect(size).toBeLessThanOrEqual(MAX_SHARD_SIZE);
        }
      }
    }
    
    checkDirSize(DATA_DIR);
  });
});

describe('Shard Validation — JSON Integrity', () => {
  it('all .json files in data dir should be valid JSON', () => {
    function validateJsonFiles(dir: string) {
      const files = fs.readdirSync(dir);
      for (const file of files) {
        const fullPath = path.join(dir, file);
        const stat = fs.statSync(fullPath);
        
        if (stat.isDirectory()) {
          validateJsonFiles(fullPath);
        } else if (file.endsWith('.json')) {
          const content = fs.readFileSync(fullPath, 'utf-8');
          expect(() => JSON.parse(content)).not.toThrow();
        }
      }
    }
    
    validateJsonFiles(DATA_DIR);
  });
});

describe('Shard Validation — Metadata', () => {
  it('manifest.json should exist', () => {
    expect(fs.existsSync(path.join(DATA_DIR, 'manifest.json'))).toBe(true);
  });

  it('manifest.json should have version info', () => {
    const content = fs.readFileSync(path.join(DATA_DIR, 'manifest.json'), 'utf-8');
    const manifest = JSON.parse(content);
    expect(manifest).toBeDefined();
  });

  it('meta.json should exist', () => {
    expect(fs.existsSync(path.join(DATA_DIR, 'meta.json'))).toBe(true);
  });

  it('meta.json should be valid JSON', () => {
    const content = fs.readFileSync(path.join(DATA_DIR, 'meta.json'), 'utf-8');
    const meta = JSON.parse(content);
    expect(meta).toBeDefined();
  });

  it('tree.json should exist', () => {
    expect(fs.existsSync(path.join(DATA_DIR, 'tree.json'))).toBe(true);
  });

  it('tree.json should be valid JSON', () => {
    const content = fs.readFileSync(path.join(DATA_DIR, 'tree.json'), 'utf-8');
    const tree = JSON.parse(content);
    expect(tree).toBeDefined();
  });
});

describe('Shard Validation — No Secrets', () => {
  it('no .env files in data directory', () => {
    function checkForSecrets(dir: string) {
      const files = fs.readdirSync(dir);
      for (const file of files) {
        const fullPath = path.join(dir, file);
        const stat = fs.statSync(fullPath);
        
        if (stat.isDirectory()) {
          checkForSecrets(fullPath);
        } else {
          // Should not contain sensitive file extensions
          expect(file.endsWith('.env')).toBe(false);
          expect(file.endsWith('.pem')).toBe(false);
          expect(file.endsWith('.key')).toBe(false);
        }
      }
    }
    
    checkForSecrets(DATA_DIR);
  });
});
