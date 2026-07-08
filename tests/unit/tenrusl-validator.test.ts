/**
 * TenRusl — Unit Tests: Validator
 * Tests untuk validateId, validateIds, validateSearchQuery, validateParentChild
 */
import { describe, it, expect } from 'vitest';
import {
  validateId,
  validateIds,
  validateSearchQuery,
  validateParentChild,
  validateLanguage,
  validateCacheParam,
  getLevelFromId,
  extractParentId,
} from '../../src/core/tenrusl-validator';

describe('validateId', () => {
  describe('valid IDs', () => {
    it('should accept valid 2-digit provinsi ID', () => {
      const result = validateId('31', 'provinsi');
      expect(result.valid).toBe(true);
      expect(result.error).toBeUndefined();
    });

    it('should accept valid 4-digit kabupaten ID', () => {
      const result = validateId('3171', 'kabupaten');
      expect(result.valid).toBe(true);
    });

    it('should accept valid 6-digit kecamatan ID', () => {
      const result = validateId('317101', 'kecamatan');
      expect(result.valid).toBe(true);
    });

    it('should accept valid 10-digit kelurahan ID', () => {
      const result = validateId('31710110', 'kelurahan');
      expect(result.valid).toBe(true);
    });
  });

  describe('invalid IDs', () => {
    it('should reject empty string', () => {
      const result = validateId('', 'provinsi');
      expect(result.valid).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('should reject non-numeric ID', () => {
      const result = validateId('abc', 'provinsi');
      expect(result.valid).toBe(false);
    });

    it('should reject wrong length for provinsi', () => {
      const result = validateId('3171', 'provinsi');
      expect(result.valid).toBe(false);
    });

    it('should reject wrong length for kabupaten', () => {
      const result = validateId('31', 'kabupaten');
      expect(result.valid).toBe(false);
    });

    it('should reject wrong length for kecamatan', () => {
      const result = validateId('3171', 'kecamatan');
      expect(result.valid).toBe(false);
    });

    it('should reject wrong length for kelurahan', () => {
      const result = validateId('3171', 'kelurahan');
      expect(result.valid).toBe(false);
    });
  });
});

describe('validateIds', () => {
  it('should validate valid provinsi_id', () => {
    const result = validateIds({ provinsi_id: '31' });
    expect(result.valid).toBe(true);
  });

  it('should validate valid kabupaten_id', () => {
    const result = validateIds({ kabupaten_id: '3171' });
    expect(result.valid).toBe(true);
  });

  it('should validate valid kecamatan_id', () => {
    const result = validateIds({ kecamatan_id: '317101' });
    expect(result.valid).toBe(true);
  });

  it('should reject invalid ID format', () => {
    const result = validateIds({ provinsi_id: 'xyz' });
    expect(result.valid).toBe(false);
  });

  it('should handle undefined values', () => {
    const result = validateIds({ provinsi_id: undefined });
    expect(result.valid).toBe(true);
  });
});

describe('validateSearchQuery', () => {
  it('should accept valid query', () => {
    const result = validateSearchQuery({ q: 'jakarta' }, 100, 50);
    expect(result.valid).toBe(true);
  });

  it('should reject empty query', () => {
    const result = validateSearchQuery({ q: '' }, 100, 50);
    expect(result.valid).toBe(false);
  });

  it('should reject missing q parameter', () => {
    const result = validateSearchQuery({}, 100, 50);
    expect(result.valid).toBe(false);
  });

  it('should reject query exceeding max length', () => {
    const longQuery = 'a'.repeat(101);
    const result = validateSearchQuery({ q: longQuery }, 100, 50);
    expect(result.valid).toBe(false);
  });

  it('should accept query at exact max length', () => {
    const exactQuery = 'a'.repeat(100);
    const result = validateSearchQuery({ q: exactQuery }, 100, 50);
    expect(result.valid).toBe(true);
  });

  it('should accept valid level parameter', () => {
    const result = validateSearchQuery({ q: 'jakarta', level: 'provinsi' }, 100, 50);
    expect(result.valid).toBe(true);
  });

  it('should reject invalid level parameter', () => {
    const result = validateSearchQuery({ q: 'jakarta', level: 'invalid' }, 100, 50);
    expect(result.valid).toBe(false);
  });
});

describe('validateParentChild', () => {
  it('should accept valid kabupaten-provinsi relationship', () => {
    const result = validateParentChild('3171', 'kabupaten', '31', 'provinsi');
    expect(result.valid).toBe(true);
  });

  it('should reject invalid kabupaten-provinsi relationship', () => {
    const result = validateParentChild('3171', 'kabupaten', '11', 'provinsi');
    expect(result.valid).toBe(false);
  });

  it('should accept valid kecamatan-kabupaten relationship', () => {
    const result = validateParentChild('317101', 'kecamatan', '3171', 'kabupaten');
    expect(result.valid).toBe(true);
  });

  it('should accept valid kelurahan-kecamatan relationship', () => {
    const result = validateParentChild('31710110', 'kelurahan', '317101', 'kecamatan');
    expect(result.valid).toBe(true);
  });

  it('should reject wrong parent prefix', () => {
    const result = validateParentChild('317101', 'kecamatan', '1101', 'kabupaten');
    expect(result.valid).toBe(false);
  });
});

describe('validateLanguage', () => {
  it('should accept id', () => {
    const result = validateLanguage('id');
    expect(result.valid).toBe(true);
  });

  it('should accept en', () => {
    const result = validateLanguage('en');
    expect(result.valid).toBe(true);
  });

  it('should reject invalid language', () => {
    const result = validateLanguage('fr');
    expect(result.valid).toBe(false);
  });

  it('should handle undefined', () => {
    const result = validateLanguage(undefined);
    expect(result.valid).toBe(true);
    expect(result.value).toBe('id');
  });
});

describe('validateCacheParam', () => {
  it('should accept no-cache', () => {
    const result = validateCacheParam('no-cache');
    expect(result.valid).toBe(true);
  });

  it('should accept no-store', () => {
    const result = validateCacheParam('no-store');
    expect(result.valid).toBe(true);
  });

  it('should accept reload', () => {
    const result = validateCacheParam('reload');
    expect(result.valid).toBe(true);
  });

  it('should reject invalid value', () => {
    const result = validateCacheParam('invalid');
    expect(result.valid).toBe(false);
  });

  it('should handle undefined', () => {
    const result = validateCacheParam(undefined);
    expect(result.valid).toBe(true);
  });
});

describe('getLevelFromId', () => {
  it('should return provinsi for 2-digit ID', () => {
    expect(getLevelFromId('31')).toBe('provinsi');
  });

  it('should return kabupaten for 4-digit ID', () => {
    expect(getLevelFromId('3171')).toBe('kabupaten');
  });

  it('should return kecamatan for 6-digit ID', () => {
    expect(getLevelFromId('317101')).toBe('kecamatan');
  });

  it('should return kelurahan for 10-digit ID', () => {
    expect(getLevelFromId('3171011001')).toBe('kelurahan');
  });

  it('should return null for invalid length', () => {
    expect(getLevelFromId('317')).toBeNull();
  });
});

describe('extractParentId', () => {
  it('should extract provinsi_id from kabupaten', () => {
    expect(extractParentId('3171', 'kabupaten')).toBe('31');
  });

  it('should extract kabupaten_id from kecamatan', () => {
    expect(extractParentId('317101', 'kecamatan')).toBe('3171');
  });

  it('should extract kecamatan_id from kelurahan', () => {
    expect(extractParentId('31710110', 'kelurahan')).toBe('317101');
  });

  it('should return null for invalid level', () => {
    expect(extractParentId('31', 'invalid')).toBeNull();
  });
});