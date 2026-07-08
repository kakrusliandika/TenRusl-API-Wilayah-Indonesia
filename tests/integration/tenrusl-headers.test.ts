/**
 * TenRusl API — Integration Tests: Security Headers
 * 
 * Tests untuk semua security headers yang diterapkan.
 * 
 * @version 1.0.1
 */

import { describe, it, expect, beforeAll } from 'vitest';
import { TenRuslRouter } from '../../src/core/tenrusl-router';
import { loadConfig } from '../../src/core/tenrusl-config';
import { getSecurityHeaders, getHstsHeader, buildCspHeader, DEFAULT_API_CSP, getCompleteResponseHeaders, generateRequestId } from '../../src/core/tenrusl-security';

const config = loadConfig();
let router: TenRuslRouter;

beforeAll(() => {
  router = new TenRuslRouter(config);
});

describe('Security Headers — API Response', () => {
  it('should include X-Content-Type-Options: nosniff', async () => {
    const result = await router.handleRequest('GET', '/api/v1/provinsi', {}, {});
    // Router returns basic headers, adapters add security headers
    const securityHeaders = getSecurityHeaders();
    expect(securityHeaders['X-Content-Type-Options']).toBe('nosniff');
  });

  it('should include X-Frame-Options: DENY', () => {
    const securityHeaders = getSecurityHeaders();
    expect(securityHeaders['X-Frame-Options']).toBe('DENY');
  });

  it('should include X-XSS-Protection', () => {
    const securityHeaders = getSecurityHeaders();
    expect(securityHeaders['X-XSS-Protection']).toBe('1; mode=block');
  });

  it('should include Referrer-Policy', () => {
    const securityHeaders = getSecurityHeaders();
    expect(securityHeaders['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
  });

  it('should include Permissions-Policy blocking camera/mic/geo', () => {
    const securityHeaders = getSecurityHeaders();
    const pp = securityHeaders['Permissions-Policy'];
    expect(pp).toContain('camera=()');
    expect(pp).toContain('microphone=()');
    expect(pp).toContain('geolocation=()');
  });
});

describe('HSTS Header', () => {
  it('should include Strict-Transport-Security with max-age', () => {
    const hsts = getHstsHeader();
    expect(hsts).toContain('max-age=31536000');
  });

  it('should include includeSubDomains', () => {
    const hsts = getHstsHeader();
    expect(hsts).toContain('includeSubDomains');
  });

  it('should include preload', () => {
    const hsts = getHstsHeader();
    expect(hsts).toContain('preload');
  });
});

describe('Content Security Policy', () => {
  it('API CSP should deny all sources', () => {
    const csp = buildCspHeader(DEFAULT_API_CSP);
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("script-src 'none'");
    expect(csp).toContain("style-src 'none'");
    expect(csp).toContain("img-src 'none'");
    expect(csp).toContain("connect-src 'none'");
    expect(csp).toContain("font-src 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-src 'none'");
    expect(csp).toContain("form-action 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("base-uri 'none'");
  });

  it('API CSP should include upgrade-insecure-requests', () => {
    const csp = buildCspHeader(DEFAULT_API_CSP);
    expect(csp).toContain('upgrade-insecure-requests');
  });
});

describe('CORS Headers', () => {
  it('should include Access-Control-Allow-Methods', () => {
    const completeHeaders = getCompleteResponseHeaders('https://example.com', config, {
      version: '1.0.1',
      dataVersion: 'v1.0.1',
      cacheStatus: 'MISS',
      requestId: generateRequestId(),
    }, true);
    expect(completeHeaders['Access-Control-Allow-Methods']).toBeDefined();
    expect(completeHeaders['Access-Control-Allow-Methods']).toContain('GET');
  });

  it('should include Access-Control-Max-Age', () => {
    const completeHeaders = getCompleteResponseHeaders('https://example.com', config, {
      version: '1.0.1',
      dataVersion: 'v1.0.1',
      cacheStatus: 'MISS',
      requestId: generateRequestId(),
    }, true);
    expect(completeHeaders['Access-Control-Max-Age']).toBeDefined();
  });
});

describe('Custom TenRusl Headers', () => {
  it('should include X-TenRusl-Version', () => {
    const completeHeaders = getCompleteResponseHeaders(undefined, config, {
      version: '1.0.1',
      dataVersion: 'v1.0.1',
      cacheStatus: 'HIT',
      requestId: generateRequestId(),
    }, true);
    expect(completeHeaders['X-TenRusl-Version']).toBe('1.0.1');
  });

  it('should include X-TenRusl-Data-Version', () => {
    const completeHeaders = getCompleteResponseHeaders(undefined, config, {
      version: '1.0.1',
      dataVersion: 'v1.0.1',
      cacheStatus: 'HIT',
      requestId: generateRequestId(),
    }, true);
    expect(completeHeaders['X-TenRusl-Data-Version']).toBe('v1.0.1');
  });

  it('should include X-TenRusl-Cache', () => {
    const completeHeaders = getCompleteResponseHeaders(undefined, config, {
      version: '1.0.1',
      dataVersion: 'v1.0.1',
      cacheStatus: 'HIT',
      requestId: generateRequestId(),
    }, true);
    expect(completeHeaders['X-TenRusl-Cache']).toBe('HIT');
  });

  it('should include X-TenRusl-Request-Id', () => {
    const reqId = generateRequestId();
    const completeHeaders = getCompleteResponseHeaders(undefined, config, {
      version: '1.0.1',
      dataVersion: 'v1.0.1',
      cacheStatus: 'MISS',
      requestId: reqId,
    }, true);
    expect(completeHeaders['X-TenRusl-Request-Id']).toBe(reqId);
  });
});
