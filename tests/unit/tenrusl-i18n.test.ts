/**
 * TenRusl API — Unit Tests: I18n
 * 
 * Tests untuk internationalization dan translation.
 * 
 * @version 1.0.1
 */

import { describe, it, expect } from 'vitest';
import {
  translate,
  detectLanguage,
} from '../../src/core/tenrusl-i18n';
import type { TranslationKey } from '../../src/core/tenrusl-types';

describe('translate', () => {
  it('should translate to Indonesian', () => {
    const result = translate('provinsi', 'id');
    expect(result).toBe('Provinsi');
  });

  it('should translate to English', () => {
    const result = translate('provinsi', 'en');
    expect(result).toBe('Province');
  });

  it('should translate kabupaten to Indonesian', () => {
    const result = translate('kabupaten', 'id');
    expect(result).toBe('Kabupaten/Kota');
  });

  it('should translate kabupaten to English', () => {
    const result = translate('kabupaten', 'en');
    expect(result).toBe('Regency/City');
  });

  it('should translate kecamatan to Indonesian', () => {
    const result = translate('kecamatan', 'id');
    expect(result).toBe('Kecamatan');
  });

  it('should translate kelurahan to Indonesian', () => {
    const result = translate('kelurahan', 'id');
    expect(result).toBe('Kelurahan/Desa');
  });

  it('should translate search to Indonesian', () => {
    const result = translate('search', 'id');
    expect(result).toBe('Cari');
  });

  it('should translate search to English', () => {
    const result = translate('search', 'en');
    expect(result).toBe('Search');
  });

  it('should translate error messages to Indonesian', () => {
    const result = translate('not_found', 'id');
    expect(result).toBe('Tidak ditemukan');
  });

  it('should translate error messages to English', () => {
    const result = translate('not_found', 'en');
    expect(result).toBe('Not found');
  });

  it('should return key as fallback for unknown language', () => {
    const result = translate('provinsi' as TranslationKey, 'fr' as any);
    expect(result).toBeDefined();
  });

  it('should handle all translation keys', () => {
    const keys: TranslationKey[] = [
      'provinsi', 'kabupaten', 'kecamatan', 'kelurahan',
      'search', 'download', 'all', 'name', 'code',
      'not_found', 'error', 'success',
    ];

    for (const key of keys) {
      const idResult = translate(key, 'id');
      const enResult = translate(key, 'en');
      expect(idResult).toBeDefined();
      expect(enResult).toBeDefined();
      expect(idResult.length).toBeGreaterThan(0);
      expect(enResult.length).toBeGreaterThan(0);
    }
  });
});

describe('detectLanguage', () => {
  it('should detect Indonesian from Accept-Language header', () => {
    const result = detectLanguage('id,en;q=0.9');
    expect(result).toBe('id');
  });

  it('should detect English from Accept-Language header', () => {
    const result = detectLanguage('en-US,en;q=0.9');
    expect(result).toBe('en');
  });

  it('should default to Indonesian for empty header', () => {
    const result = detectLanguage('');
    expect(result).toBe('id');
  });

  it('should default to Indonesian for undefined header', () => {
    const result = detectLanguage(undefined);
    expect(result).toBe('id');
  });

  it('should detect Indonesian from partial match', () => {
    const result = detectLanguage('id-ID,id;q=0.9,en;q=0.8');
    expect(result).toBe('id');
  });
});
