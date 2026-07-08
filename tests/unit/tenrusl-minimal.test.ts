/**
 * Minimal test to isolate pre-existing failure
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { TenRuslRouter } from '../../src/core/tenrusl-router';
import { loadConfig } from '../../src/core/tenrusl-config';

let router: TenRuslRouter;

beforeAll(() => {
  const config = loadConfig();
  router = new TenRuslRouter(config);
});

describe('Minimal Isolation Test', () => {
  it('should create router', () => {
    expect(router).toBeDefined();
  });
});