/**
 * TenRusl — Unit Tests: Security
 * Tests untuk sanitizeString, sanitizeSearchQuery, isOriginAllowed, RateLimiter
 */
import { describe, it, expect, afterEach } from 'vitest';
import {
  sanitizeString,
  sanitizeSearchQuery,
  sanitizeId,
  escapeHtml,
  validateMethod,
  RateLimiter,
  extractIpAddress,
  generateRequestId,
  getSecurityHeaders,
  isOriginAllowed,
  hasSuspiciousPatterns,
  detectPathTraversal,
  isBotRequest,
  isDangerousUserAgent,
} from '../../src/core/tenrusl-security';

describe('sanitizeString', () => {
  it('should remove control characters', () => {
    const input = 'test\x00\x1f\x7fstring';
    const result = sanitizeString(input);
    expect(result).toBe('teststring');
  });

  it('should preserve normal characters', () => {
    const input = 'Jakarta Indonesia';
    expect(sanitizeString(input)).toBe(input);
  });
});

describe('sanitizeSearchQuery', () => {
  it('should trim whitespace', () => {
    expect(sanitizeSearchQuery('  jakarta  ')).toBe('jakarta');
  });

  it('should remove dangerous characters', () => {
    expect(sanitizeSearchQuery('jakarta<script>')).toBe('jakarta');
  });

  it('should preserve unicode', () => {
    expect(sanitizeSearchQuery('Tangerang Selatan')).toBe('Tangerang Selatan');
  });
});

describe('sanitizeId', () => {
  it('should remove non-alphanumeric', () => {
    expect(sanitizeId('31abc')).toBe('31abc');
    expect(sanitizeId('31 abc')).toBe('31abc');
  });

  it('should handle special chars', () => {
    expect(sanitizeId('31<script>')).toBe('31');
  });
});

describe('escapeHtml', () => {
  it('should escape < and >', () => {
    expect(escapeHtml('<script>')).toBe('<script>');
  });

  it('should escape &', () => {
    expect(escapeHtml('a & b')).toBe('a & b');
  });

  it('should escape quotes', () => {
    expect(escapeHtml('"test"')).toBe('"test"');
  });
});

describe('validateMethod', () => {
  it('should accept GET', () => {
    expect(validateMethod('GET', ['GET'])).toBe(true);
  });

  it('should accept POST and PUT', () => {
    expect(validateMethod('POST', ['GET', 'POST'])).toBe(true);
  });

  it('should reject DELETE', () => {
    expect(validateMethod('DELETE', ['GET'])).toBe(false);
  });
});

describe('RateLimiter', () => {
  let limiter: RateLimiter;

  afterEach(() => {
    limiter?.destroy();
  });

  it('should allow requests within limit', () => {
    limiter = new RateLimiter(5, 60000);
    for (let i = 0; i < 5; i++) {
      expect(limiter.check('ip1')).toBe(true);
    }
  });

  it('should block requests exceeding limit', () => {
    limiter = new RateLimiter(3, 60000);
    limiter.check('ip2');
    limiter.check('ip2');
    limiter.check('ip2');
    expect(limiter.check('ip2')).toBe(false);
  });

  it('should track remaining requests', () => {
    limiter = new RateLimiter(5, 60000);
    expect(limiter.getRemaining('ip3')).toBe(4);
    limiter.check('ip3');
    expect(limiter.getRemaining('ip3')).toBe(3);
  });

  it('should return reset time', () => {
    limiter = new RateLimiter(5, 60000);
    const resetTime = limiter.getResetTime('ip4');
    expect(resetTime).toBeGreaterThan(Date.now());
    expect(resetTime).toBeLessThanOrEqual(Date.now() + 60000);
  });

  it('should handle multiple IPs independently', () => {
    limiter = new RateLimiter(2, 60000);
    limiter.check('ip5');
    limiter.check('ip5');
    limiter.check('ip6');
    limiter.check('ip6');
    expect(limiter.check('ip5')).toBe(false);
    expect(limiter.check('ip6')).toBe(false);
    expect(limiter.check('ip7')).toBe(true);
  });

  it('should destroy cleanly', () => {
    limiter = new RateLimiter(5, 60000);
    limiter. check('ip10');
    limiter.destroy();
    expect(() => limiter.check('ip10')).not.toThrow();
  });
});

describe('extractIpAddress', () => {
  it('should extract IP from x-forwarded-for', () => {
    const headers = { 'x-forwarded-for': '192.168.1.1, 10.0.0.1' };
    expect(extractIpAddress(headers)).toBe('192.168.1.1');
  });

  it('should extract IP from x-real-ip', () => {
    const headers = { 'x-real-ip': '192.168.1.2' };
    expect(extractIpAddress(headers)).toBe('192.168.1.2');
  });

  it('should extract IP from cf-connecting-ip', () => {
    const headers = { 'cf-connecting-ip': '192.168.1.3' };
    expect(extractIpAddress(headers)).toBe('192.168.1.3');
  });

  it('should handle array values', () => {
    const headers = { 'x-forwarded-for': ['192.168.1.1'] };
    expect(extractIpAddress(headers)).toBe('192.168.1.1');
  });
});

describe('generateRequestId', () => {
  it('should generate unique IDs', () => {
    const id1 = generateRequestId();
    const id2 = generateRequestId();
    expect(id1).not.toBe(id2);
  });

  it('should have correct format', () => {
    const id = generateRequestId();
    expect(id).toMatch(/^[a-f0-9-]{36}$/);
  });
});

describe('getSecurityHeaders', () => {
  it('should return security headers', () => {
    const headers = getSecurityHeaders();
    expect(headers['X-Content-Type-Options']).toBe('nosniff');
    expect(headers['X-Frame-Options']).toBe('DENY');
    expect(headers['X-XSS-Protection']).toBe('1; mode=block');
  });
});

describe('isOriginAllowed', () => {
  const mockConfig: any = {
    cors: {
      enabled: true,
      allowedOrigins: ['.example. com', '.tenrusl. com'],
    },
  };

  it('should allow matching origin', () => {
    expect(isOriginAllowed('https://sub.example.com', mockConfig)).toBe(true);
  });

  it('should allow direct match', () => {
    expect(isOriginAllowed('https://www.tenrusl.com', mockConfig)).toBe(true);
  });

  it('should reject non-matching origin', () => {
    expect(isOriginAllowed('https://evil.com', mockConfig)).toBe(false);
  });

  it('should return false when CORS disabled', () => {
    const disabledConfig = { cors: { enabled: false } };
    expect(isOriginAllowed('https://example.com', disabledConfig)).toBe(false);
  });

  it('should handle empty allowedOrigins', () => {
    const emptyConfig = { cors: { enabled: true, allowedOrigins: [] } };
    expect(isOriginAllowed('https://example.com', emptyConfig)).toBe(false);
  });
});

describe('hasSuspiciousPatterns', () => {
  it('should detect SQL injection patterns', () => {
    expect(hasSuspiciousPatterns("'; DROP TABLE users;--")).toBe(true);
  });

  it('should detect path traversal', () => {
    expect(hasSuspiciousPatterns('../../../etc/passwd')).toBe(true);
  });

  it('should accept normal queries', () => {
    expect(hasSuspiciousPatterns('Jakarta Indonesia')).toBe(false);
  });
});

describe('detectPathTraversal', () => {
  it('should detect ../ patterns', () => {
    expect(detectPathTraversal('../../../etc/passwd')).toBe(true);
  });

  it('should detect ..\\ patterns', () => {
    expect(detectPathTraversal('..\\..\\windows\\system32')).toBe(true);
  });

  it('should accept normal paths', () => {
    expect(detectPathTraversal('/api/v1/provinsi')).toBe(false);
  });
});

describe('isBotRequest', () => {
  it('should detect Googlebot', () => {
    expect(isBotRequest('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)')).toBe(true);
  });

  it('should detect Bingbot', () => {
    expect(isBotRequest('Mozilla/5.0 (compatible; bingbot/2.0)')).toBe(true);
  });

  it('should accept normal browser', () => {
    expect(isBotRequest('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0')).toBe(false);
  });

  it('should handle undefined', () => {
    expect(isBotRequest(undefined)).toBe(false);
  });
});

describe('isDangerousUserAgent', () => {
  it('should detect curl', () => {
    expect(isDangerousUserAgent('curl/7.68.0')).toBe(true);
  });

  it('should detect wget', () => {
    expect(isDangerousUserAgent('Wget/1.20.3')).toBe(true);
  });

  it('should accept normal browser', () => {
    expect(isDangerousUserAgent('Mozilla/5.0 Firefox/120.0')).toBe(false);
  });
});