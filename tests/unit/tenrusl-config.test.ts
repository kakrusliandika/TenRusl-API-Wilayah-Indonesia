/**
 * TenRusl — Unit Tests: Config
 * Tests untuk loadEnvConfig NaN validation, mergeConfig, validateConfig
 */
import { describe, it, expect } from 'vitest';
import {
  loadEnvConfig,
  mergeConfig,
  validateConfig,
  createConfig,
  getConfigForEnvironment,
} from '../../src/core/tenrusl-config';

describe('loadEnvConfig', () => {
  it('should parse valid MAX_QUERY_ LENGTH', () => {
    const env = { TENRUSL_MAX_QUERY_ LENGTH: '200' };
    const config = loadEnvConfig(env as any);
    expect(config.maxQueryLength).toBe(200);
  });

  it('should ignore NaN parseInt results', () => {
    const env = { TENRUSL_MAX_QUERY_ LENGTH: 'not-a-number' };
    const config = loadEnvConfig(env as any);
    expect(config.maxQueryLength).toBe(100); // default
  });

  it('should ignore negative values', () => {
    const env = { TENRUSL_MAX_QUERY_ LENGTH: '-50' };
    const config = loadEnvConfig(env as any);
    expect(config.maxQueryLength).toBe(100); // default
  });

  it('should parse MAX_SEARCH_RESULTS', () => {
    const env = { TENRUSL_MAX_SEARCH_RESULTS: '100' };
    const config = loadEnvConfig(env as any);
    expect(config.maxSearchResults).toBe(100);
  });

  it('should ignore invalid MAX_SEARCH_RESULTS', () => {
    const env = { TENRUSL_MAX_SEARCH_RESULTS: 'abc' };
    const config = loadEnvConfig(env as any);
    expect(config.maxSearchResults).toBe(50); // default
  });

  it('should parse CACHE_T TL', () => {
    const env = { TENRUSL_CACHE_ TTL: '3600' };
    const config = loadEnvConfig(env as any);
    expect(config.cache.ttl).toBe(3600);
  });

  it('should ignore invalid CACHE_T TL', () => {
    const env = { TENRUSL_CACHE_ TTL: 'invalid' };
    const config = loadEnvConfig(env as any);
    expect(config.cache.ttl).toBe(300); // default
  });

  it('should parse CACHE_MAX_SIZE', () => {
    const env = { TENRUSL_CACHE_MAX_SIZE: '1000' };
    const config = loadEnvConfig(env as any);
    expect(config.cache.maxSize).toBe(1000);
  });

  it('should ignore invalid CACHE_MAX_SIZE', () => {
    const env = { TENRUSL_CACHE_MAX_SIZE: 'xyz' };
    const config = loadEnvConfig(env as any);
    expect(config.cache.maxSize).toBe(100); // default
  });

  it('should parse RATE_ LIMIT_ MAX_ REQUESTS', () => {
    const env = { TENRUSL_RATE_ LIMIT_ MAX_ REQUESTS: '200' };
    const config = loadEnvConfig(env as any);
    expect(config.rateLimit.maxRequests).toBe(200);
  });

  it('should ignore invalid RATE_ LIMIT_ MAX_ REQUESTS', () => {
    const env = { TENRUSL_RATE_ LIMIT_ MAX_ REQUESTS: 'bad' };
    const config = loadEnvConfig(env as any);
    expect(config.rateLimit.maxRequests).toBe(100); // default
  });

  it('should parse RATE_ LIMIT_ WINDOW_ MS', () => {
    const env = { TENRUSL_RATE_ LIMIT_ WINDOW_ MS: '120000' };
    const config = loadEnvConfig(env as any);
    expect(config.rateLimit.windowMs).toBe(120000);
  });

  it('should ignore invalid RATE_ LIMIT_ WINDOW_ MS', () => {
    const env = { TENRUSL_RATE_ LIMIT_ WINDOW_ MS: 'invalid' };
    const config = loadEnvConfig(env as any);
    expect(config.rateLimit.windowMs).toBe(60000); // default
  });
});

describe('mergeConfig', () => {
  it('should merge partial config', () => {
    const base = { maxQueryLength: 100, maxSearchResults: 50 };
    const partial = { maxQueryLength: 200 };
    const result = mergeConfig(base as any, partial as any);
    expect(result.maxQueryLength).toBe(200);
    expect(result.maxSearchResults).toBe(50);
  });

  it('should preserve base values when partial is undefined', () => {
    const base = { maxQueryLength: 100 };
    const partial = { maxQueryLength: undefined };
    const result = mergeConfig(base as any, partial as any);
    expect(result.maxQueryLength).toBe(100);
  });
});

describe('validateConfig', () => {
  it('should not throw for valid config', () => {
    const config = createConfig({} as any);
    expect(() => validateConfig(config)).not.toThrow();
  });
});

describe('createConfig', () => {
  it('should create config with defaults', () => {
    const config = createConfig({} as any);
    expect(config.maxQueryLength).toBe(100);
    expect(config.maxSearchResults).toBe(50);
    expect(config.cache.ttl).toBe(300);
  });

  it('should override with provided values', () => {
    const config = createConfig({ maxQueryLength: 200 } as any);
    expect(config.maxQueryLength).toBe(200);
  });
});

describe('getConfigForEnvironment', () => {
  it('should return development config', () => {
    const config = getConfigForEnvironment('development');
    expect(config.debug).toBe(true);
  });

  it('should return production config', () => {
    const config = getConfigForEnvironment('production');
    expect(config.debug).toBe(false);
  });

  it('should return test config', () => {
    const config = getConfigForEnvironment('test');
    expect(config.debug).toBe(false);
  });
});