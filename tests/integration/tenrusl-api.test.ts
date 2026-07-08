/**
 * TenRusl API — Integration Tests: API Endpoints
 * 
 * Tests untuk semua endpoint utama API.
 * 
 * @version 1.0.1
 */

import { describe, it, expect, beforeAll } from 'vitest';
import { TenRuslRouter } from '../../src/core/tenrusl-router';
import { loadConfig } from '../../src/core/tenrusl-config';

const config = loadConfig();
let router: TenRuslRouter;

beforeAll(() => {
  router = new TenRuslRouter(config);
});

describe('API Root Endpoints', () => {
  it('GET /api/v1 — should return meta info', async () => {
    const result = await router.handleRequest('GET', '/api/v1', {}, {});
    expect(result.status).toBe(200);
    const body = JSON.parse(result.body);
    expect(body.success).toBe(true);
    expect(body.meta).toBeDefined();
  });

  it('GET /api/v1/health — should return health status', async () => {
    const result = await router.handleRequest('GET', '/api/v1/health', {}, {});
    expect(result.status).toBe(200);
    const body = JSON.parse(result.body);
    expect(body.success).toBe(true);
  });

  it('GET /api/v1/meta — should return metadata', async () => {
    const result = await router.handleRequest('GET', '/api/v1/meta', {}, {});
    expect(result.status).toBe(200);
    const body = JSON.parse(result.body);
    expect(body.success).toBe(true);
  });
});

describe('API Provinsi Endpoints', () => {
  it('GET /api/v1/provinsi — should return list of provinces', async () => {
    const result = await router.handleRequest('GET', '/api/v1/provinsi', {}, {});
    expect(result.status).toBe(200);
    const body = JSON.parse(result.body);
    expect(body.success).toBe(true);
    expect(body.total).toBeGreaterThan(0);
    expect(body.data.length).toBeGreaterThan(0);
    expect(body.data[0]).toHaveProperty('id');
    expect(body.data[0]).toHaveProperty('nama');
  });

  it('GET /api/v1/provinsi/31 — should return DKI Jakarta', async () => {
    const result = await router.handleRequest('GET', '/api/v1/provinsi/31', {}, {});
    expect(result.status).toBe(200);
    const body = JSON.parse(result.body);
    expect(body.success).toBe(true);
    expect(body.data).toBeDefined();
  });

  it('GET /api/v1/provinces — should return English list', async () => {
    const result = await router.handleRequest('GET', '/api/v1/provinces', {}, {});
    expect(result.status).toBe(200);
    const body = JSON.parse(result.body);
    expect(body.success).toBe(true);
  });
});

describe('API Kabupaten Endpoints', () => {
  it('GET /api/v1/kabupaten?provinsi_id=31 — should return kabupaten for DKI', async () => {
    const result = await router.handleRequest('GET', '/api/v1/kabupaten', {}, { provinsi_id: '31' });
    expect(result.status).toBe(200);
    const body = JSON.parse(result.body);
    expect(body.success).toBe(true);
    expect(body.data.length).toBeGreaterThan(0);
  });

  it('GET /api/v1/kabupaten/3171 — should return detail', async () => {
    const result = await router.handleRequest('GET', '/api/v1/kabupaten/3171', {}, {});
    expect(result.status).toBe(200);
    const body = JSON.parse(result.body);
    expect(body.success).toBe(true);
  });
});

describe('API Kecamatan Endpoints', () => {
  it('GET /api/v1/kecamatan?kabupaten_id=3171 — should return kecamatan for Jakarta Pusat', async () => {
    const result = await router.handleRequest('GET', '/api/v1/kecamatan', {}, { kabupaten_id: '3171' });
    expect(result.status).toBe(200);
    const body = JSON.parse(result.body);
    expect(body.success).toBe(true);
  });
});

describe('API Kelurahan Endpoints', () => {
  it('GET /api/v1/kelurahan?kecamatan_id=317101 — should return kelurahan', async () => {
    const result = await router.handleRequest('GET', '/api/v1/kelurahan', {}, { kecamatan_id: '317101' });
    expect(result.status).toBe(200);
    const body = JSON.parse(result.body);
    expect(body.success).toBe(true);
  });
});

describe('API Search Endpoint', () => {
  it('GET /api/v1/search?q=jakarta — should return results', async () => {
    const result = await router.handleRequest('GET', '/api/v1/search', {}, { q: 'jakarta' });
    expect(result.status).toBe(200);
    const body = JSON.parse(result.body);
    expect(body.success).toBe(true);
    expect(body.data.length).toBeGreaterThan(0);
  });

  it('GET /api/v1/search?q=bandung — should return results', async () => {
    const result = await router.handleRequest('GET', '/api/v1/search', {}, { q: 'bandung' });
    expect(result.status).toBe(200);
    const body = JSON.parse(result.body);
    expect(body.success).toBe(true);
  });

  it('GET /api/v1/search — missing q param should return 400', async () => {
    const result = await router.handleRequest('GET', '/api/v1/search', {}, {});
    expect(result.status).toBe(400);
  });
});

describe('API Response Format', () => {
  it('should return proper meta structure', async () => {
    const result = await router.handleRequest('GET', '/api/v1/provinsi', {}, {});
    const body = JSON.parse(result.body);
    expect(body.meta).toHaveProperty('app');
    expect(body.meta).toHaveProperty('version');
    expect(body.meta).toHaveProperty('data_version');
    expect(body.meta).toHaveProperty('endpoint');
    expect(body.meta).toHaveProperty('language');
    expect(body.meta).toHaveProperty('cache');
    expect(body.meta).toHaveProperty('source');
  });

  it('should return Content-Type application/json', async () => {
    const result = await router.handleRequest('GET', '/api/v1/provinsi', {}, {});
    expect(result.headers['Content-Type']).toContain('application/json');
  });

  it('all responses should have success field', async () => {
    const result = await router.handleRequest('GET', '/api/v1/provinsi', {}, {});
    const body = JSON.parse(result.body);
    expect(body).toHaveProperty('success');
  });
});

describe('API Error Handling', () => {
  it('should return 405 for POST', async () => {
    const result = await router.handleRequest('POST', '/api/v1/provinsi', {}, {});
    expect(result.status).toBe(405);
  });

  it('should return 404 for unknown route', async () => {
    const result = await router.handleRequest('GET', '/api/v1/unknown', {}, {});
    expect(result.status).toBe(404);
  });

  it('error response should not contain stack trace', async () => {
    const result = await router.handleRequest('POST', '/api/v1/provinsi', {}, {});
    const body = JSON.parse(result.body);
    expect(body.error.stack).toBeUndefined();
  });
});
