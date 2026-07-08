/**
 * TenRusl API — Unit Tests: Response
 * 
 * Tests untuk response formatting, ETag, dan CORS.
 * 
 * @version 1.0.1
 */

import { describe, it, expect } from 'vitest';
import {
  buildSuccessResponse,
  buildErrorResponse,
  generateETag,
  hasMatchingETag,
} from '../../src/core/tenrusl-response';
import { loadConfig } from '../../src/core/tenrusl-config';

const config = loadConfig();

describe('buildSuccessResponse', () => {
  it('should build success response with data array', () => {
    const data = [
      { id: '31', nama: 'DKI Jakarta' },
      { id: '32', nama: 'Jawa Barat' },
    ];
    const meta = {
      app: 'TenRusl API',
      prefix: 'TenRusl',
      version: '1.0.1',
      data_version: 'v1.0.1',
      endpoint: '/api/v1/provinsi',
      language: 'id',
      cache: 'MISS' as const,
      source: 'static-json-shard',
    };

    const response = buildSuccessResponse(data, meta, config);

    expect(response.success).toBe(true);
    expect(response.total).toBe(2);
    expect(response.data).toEqual(data);
    expect(response.meta.app).toBe('TenRusl API');
    expect(response.meta.version).toBe('1.0.1');
  });

  it('should build success response with single object', () => {
    const data = { id: '31', nama: 'DKI Jakarta' };
    const meta = {
      app: 'TenRusl API',
      prefix: 'TenRusl',
      version: '1.0.1',
      data_version: 'v1.0.1',
      endpoint: '/api/v1/provinsi/31',
      language: 'id',
      cache: 'HIT' as const,
      source: 'static-json-shard',
    };

    const response = buildSuccessResponse(data, meta, config);

    expect(response.success).toBe(true);
    expect(response.total).toBe(1);
    expect(response.data).toEqual(data);
  });

  it('should use defaults when meta is partial', () => {
    const data = [];
    const meta = { endpoint: '/api/v1/provinsi' } as any;

    const response = buildSuccessResponse(data, meta, config);

    expect(response.meta.app).toBe('TenRusl API');
    expect(response.meta.version).toBe('1.0.1');
    expect(response.meta.language).toBe('id');
    expect(response.meta.cache).toBe('MISS');
  });

  it('should use English language when specified', () => {
    const data = [];
    const meta = {
      endpoint: '/api/v1/provinces',
      language: 'en',
    } as any;

    const response = buildSuccessResponse(data, meta, config);

    expect(response.meta.language).toBe('en');
  });
});

describe('buildErrorResponse', () => {
  it('should build error response from TenRuslError-like object', () => {
    const error = {
      code: 'NOT_FOUND',
      message: 'Data tidak ditemukan',
      hint: 'Periksa ID yang Anda masukkan',
    };

    const response = buildErrorResponse(error, {}, config);

    expect(response.success).toBe(false);
    expect(response.error.code).toBe('NOT_FOUND');
    expect(response.error.message).toBe('Data tidak ditemukan');
    expect(response.error.hint).toBe('Periksa ID yang Anda masukkan');
  });

  it('should handle unknown error types', () => {
    const response = buildErrorResponse(new Error('Unexpected'), {}, config);

    expect(response.success).toBe(false);
    expect(response.error.code).toBe('INTERNAL_ERROR');
    expect(response.error.message).toBeDefined();
  });
});

describe('generateETag', () => {
  it('should generate weak ETag', () => {
    const etag = generateETag({ id: '31', nama: 'DKI Jakarta' });
    expect(etag).toMatch(/^W\/"[0-9a-f]+"$/);
  });

  it('should generate same ETag for same data', () => {
    const data = { id: '31', nama: 'DKI Jakarta' };
    const etag1 = generateETag(data);
    const etag2 = generateETag(data);
    expect(etag1).toBe(etag2);
  });

  it('should generate different ETag for different data', () => {
    const etag1 = generateETag({ id: '31' });
    const etag2 = generateETag({ id: '32' });
    expect(etag1).not.toBe(etag2);
  });

  it('should handle array data', () => {
    const etag = generateETag([{ id: '31' }, { id: '32' }]);
    expect(etag).toMatch(/^W\/"[0-9a-f]+"$/);
  });
});

describe('hasMatchingETag', () => {
  it('should match same ETags', () => {
    expect(hasMatchingETag('W/"abc12345"', 'W/"abc12345"')).toBe(true);
  });

  it('should match with different weak prefix', () => {
    expect(hasMatchingETag('W/"abc12345"', '"abc12345"')).toBe(true);
  });

  it('should not match different ETags', () => {
    expect(hasMatchingETag('W/"abc12345"', 'W/"def67890"')).toBe(false);
  });

  it('should return false for undefined request ETag', () => {
    expect(hasMatchingETag(undefined, 'W/"abc12345"')).toBe(false);
  });
});
