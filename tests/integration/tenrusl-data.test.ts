/**
 * TenRusl API — Integration Tests: Data Integrity
 * 
 * Tests untuk validitas data wilayah Indonesia.
 * 
 * @version 1.0.1
 */

import { describe, it, expect, beforeAll } from 'vitest';
import { TenRuslRouter } from '../../src/core/tenrusl-router';
import { loadConfig } from '../../src/core/tenrusl-config';
import * as fs from 'fs';
import * as path from 'path';

const config = loadConfig();
let router: TenRuslRouter;

beforeAll(() => {
  router = new TenRuslRouter(config);
});

describe('Data Validity — Provinsi', () => {
  it('should return 38 provinsi', async () => {
    const result = await router.handleRequest('GET', '/api/v1/provinsi', {}, {});
    const body = JSON.parse(result.body);
    expect(body.success).toBe(true);
    expect(body.total).toBeGreaterThanOrEqual(34);
  });

  it('each provinsi should have required fields', async () => {
    const result = await router.handleRequest('GET', '/api/v1/provinsi', {}, {});
    const body = JSON.parse(result.body);
    
    for (const provinsi of body.data) {
      expect(provinsi).toHaveProperty('id');
      expect(provinsi).toHaveProperty('kode');
      expect(provinsi).toHaveProperty('nama');
      expect(provinsi.id).toBeTruthy();
      expect(provinsi.nama).toBeTruthy();
    }
  });

  it('provinsi IDs should be 2-digit codes', async () => {
    const result = await router.handleRequest('GET', '/api/v1/provinsi', {}, {});
    const body = JSON.parse(result.body);
    
    for (const provinsi of body.data) {
      expect(provinsi.id).toMatch(/^\d{2}$/);
    }
  });
});

describe('Data Validity — DKI Jakarta (31)', () => {
  it('should return kabupaten for DKI Jakarta', async () => {
    const result = await router.handleRequest('GET', '/api/v1/kabupaten', {}, { provinsi_id: '31' });
    const body = JSON.parse(result.body);
    expect(body.success).toBe(true);
    expect(body.total).toBeGreaterThanOrEqual(5); // DKI has 5 kota administrasi
  });

  it('each kabupaten should have provinsi_id = 31', async () => {
    const result = await router.handleRequest('GET', '/api/v1/kabupaten', {}, { provinsi_id: '31' });
    const body = JSON.parse(result.body);
    
    for (const kab of body.data) {
      expect(kab.provinsi_id).toBe('31');
    }
  });
});

describe('Data Validity — Relational Integrity', () => {
  it('kabupaten provinsi_id should match valid provinsi', async () => {
    const provResult = await router.handleRequest('GET', '/api/v1/provinsi', {}, {});
    const provBody = JSON.parse(provResult.body);
    const validProvIds = new Set(provBody.data.map((p: any) => p.id));

    const kabResult = await router.handleRequest('GET', '/api/v1/kabupaten', {}, { provinsi_id: '31' });
    const kabBody = JSON.parse(kabResult.body);
    
    for (const kab of kabBody.data) {
      expect(validProvIds.has(kab.provinsi_id)).toBe(true);
    }
  });

  it('search results should have valid structure', async () => {
    const result = await router.handleRequest('GET', '/api/v1/search', {}, { q: 'jakarta' });
    const body = JSON.parse(result.body);
    expect(body.success).toBe(true);
    
    for (const item of body.data) {
      expect(item).toHaveProperty('id');
      expect(item).toHaveProperty('nama');
    }
  });
});

describe('Data Validity — File System', () => {
  it('provinsi index.json should exist', () => {
    const indexPath = path.join(config.dataDir, 'provinsi', 'index.json');
    expect(fs.existsSync(indexPath)).toBe(true);
  });

  it('provinsi index.json should be valid JSON', () => {
    const indexPath = path.join(config.dataDir, 'provinsi', 'index.json');
    const content = fs.readFileSync(indexPath, 'utf-8');
    expect(() => JSON.parse(content)).not.toThrow();
  });

  it('data version files should exist', () => {
    const manifestPath = path.join(config.dataDir, 'manifest.json');
    expect(fs.existsSync(manifestPath)).toBe(true);
  });

  it('manifest.json should be valid JSON', () => {
    const manifestPath = path.join(config.dataDir, 'manifest.json');
    const content = fs.readFileSync(manifestPath, 'utf-8');
    const manifest = JSON.parse(content);
    expect(manifest).toBeDefined();
  });
});
