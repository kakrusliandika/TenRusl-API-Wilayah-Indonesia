/**
 * TenRusl API — Unit Tests: Router
 * 
 * Tests untuk route matching dan request routing.
 * 
 * @version 1.0.1
 */

import { describe, it, expect } from 'vitest';
import { TenRuslRouter } from '../../src/core/tenrusl-router';
import { loadConfig } from '../../src/core/tenrusl-config';

const config = loadConfig();

describe('TenRuslRouter — Route Matching', () => {
  let router: TenRuslRouter;

  it('should initialize router with config', () => {
    router = new TenRuslRouter(config);
    expect(router).toBeDefined();
  });

  it('should return 405 for POST requests', async () => {
    router = new TenRuslRouter(config);
    const result = await router.handleRequest('POST', '/api/v1/provinsi', {}, {});
    expect(result.status).toBe(405);
    const body = JSON.parse(result.body);
    expect(body.success).toBe(false);
    expect(body.error.code).toBe('METHOD_NOT_ALLOWED');
  });

  it('should return 405 for PUT requests', async () => {
    router = new TenRuslRouter(config);
    const result = await router.handleRequest('PUT', '/api/v1/provinsi', {}, {});
    expect(result.status).toBe(405);
  });

  it('should return 405 for DELETE requests', async () => {
    router = new TenRuslRouter(config);
    const result = await router.handleRequest('DELETE', '/api/v1/provinsi', {}, {});
    expect(result.status).toBe(405);
  });

  it('should handle OPTIONS requests (CORS preflight)', async () => {
    router = new TenRuslRouter(config);
    const result = await router.handleRequest('OPTIONS', '/api/v1/provinsi', {}, {});
    expect(result.status).toBe(204);
    expect(result.headers['Access-Control-Allow-Methods']).toBeDefined();
  });

  it('should handle GET /api/v1/provinsi', async () => {
    router = new TenRuslRouter(config);
    const result = await router.handleRequest('GET', '/api/v1/provinsi', {}, {});
    expect(result.status).toBe(200);
    const body = JSON.parse(result.body);
    expect(body.success).toBe(true);
    expect(body.data).toBeDefined();
    expect(Array.isArray(body.data)).toBe(true);
  });

  it('should handle GET /api/v1/provinsi/31 (DKI Jakarta)', async () => {
    router = new TenRuslRouter(config);
    const result = await router.handleRequest('GET', '/api/v1/provinsi/31', {}, {});
    expect(result.status).toBe(200);
    const body = JSON.parse(result.body);
    expect(body.success).toBe(true);
    expect(body.data).toBeDefined();
  });

  it('should return 404 for invalid provinsi ID', async () => {
    router = new TenRuslRouter(config);
    const result = await router.handleRequest('GET', '/api/v1/provinsi/99', {}, {});
    expect(result.status).toBe(404);
  });

  it('should handle GET /api/v1/search?q=jakarta', async () => {
    router = new TenRuslRouter(config);
    const result = await router.handleRequest('GET', '/api/v1/search', {}, { q: 'jakarta' });
    expect(result.status).toBe(200);
    const body = JSON.parse(result.body);
    expect(body.success).toBe(true);
  });

  it('should return error when search query is missing', async () => {
    router = new TenRuslRouter(config);
    const result = await router.handleRequest('GET', '/api/v1/search', {}, {});
    expect(result.status).toBe(400);
    const body = JSON.parse(result.body);
    expect(body.success).toBe(false);
  });

  it('should return 404 for unknown routes', async () => {
    router = new TenRuslRouter(config);
    const result = await router.handleRequest('GET', '/api/v1/unknown', {}, {});
    expect(result.status).toBe(404);
  });

  it('should handle path with trailing slash', async () => {
    router = new TenRuslRouter(config);
    const result = await router.handleRequest('GET', '/api/v1/provinsi/', {}, {});
    expect(result.status).toBe(200);
  });

  it('should return JSON content type', async () => {
    router = new TenRuslRouter(config);
    const result = await router.handleRequest('GET', '/api/v1/provinsi', {}, {});
    expect(result.headers['Content-Type']).toContain('application/json');
  });
});

describe('TenRuslRouter — English Endpoints', () => {
  let router: TenRuslRouter;

  it('should handle GET /api/v1/provinces', async () => {
    router = new TenRuslRouter(config);
    const result = await router.handleRequest('GET', '/api/v1/provinces', {}, {});
    expect(result.status).toBe(200);
    const body = JSON.parse(result.body);
    expect(body.success).toBe(true);
  });

  it('should handle GET /api/v1/search?q=jakarta', async () => {
    router = new TenRuslRouter(config);
    const result = await router.handleRequest('GET', '/api/v1/search', {}, { q: 'jakarta' });
    expect(result.status).toBe(200);
  });
});
