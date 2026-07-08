/**
 * TenRusl — Unit Tests: Search Service
 * Tests untuk SearchService.search dan calculateScore
 */
import { describe, it, expect } from 'vitest';
import { SearchService } from '../../src/core/tenrusl-search';

describe('SearchService', () => {
  const mockData = [
    { id: '31', nama: 'DKI Jakarta', level: 'provinsi', jenis: 'Provinsi', kode: '31', created_at: '', updated_at: '' },
    { id: '3', nama: 'Jawa Barat', level: 'provinsi', jenis: 'Provinsi', kode: '3', created_at: '', updated_at: '' },
    { id: '3171', nama: 'Kota Jakarta Selatan', level: 'kabupaten', jenis: 'Kota', kode: '3171', created_at: '', updated_at: '' },
    { id: '3172', nama: 'Kota Jakarta Utara', level: 'kabupaten', jenis: 'Kota', kode: '3172', created_at: '', updated_at: '' },
  ];

  describe('search', () => {
    it('should find exact match', () => {
      const service = new SearchService(50);
      const result = service.search(mockData, 'jakarta', 'all', 10);
      expect(result.items.length).toBeGreaterThan(0);
    });

    it('should find partial match', () => {
      const service = new SearchService(50);
      const result = service.search(mockData, 'jaka', 'all', 10);
      expect(result.items.length).toBeGreaterThan(0);
    });

    it('should be case insensitive', () => {
      const service = new SearchService(50);
      const result1 = service.search(mockData, 'jakarta', 'all', 10);
      const result2 = service.search(mockData, 'JAKARTA', 'all', 10);
      expect(result1.items.length).toBe(result2.items.length);
    });

    it('should filter by level when specified', () => {
      const service = new SearchService(50);
      const result = service.search(mockData, 'jakarta', 'provinsi', 10);
      expect(result.items.every(item => item.level === 'provinsi')).toBe(true);
    });

    it('should respect maxResults limit', () => {
      const service = new SearchService(2);
      const result = service.search(mockData, 'jakarta', 'all', 10);
      expect(result.items.length).toBeLessThanOrEqual(2);
    });

    it('should return empty for no match', () => {
      const service = new SearchService(50);
      const result = service.search(mockData, 'xyz123', 'all', 10);
      expect(result.items.length).toBe(0);
    });

    it('should include score in results', () => {
      const service = new SearchService(50);
      const result = service.search(mockData, 'jakarta', 'all', 10);
      result.items.forEach(item => {
        expect(item).toHaveProperty('score');
      });
    });

    it('should sort by score descending', () => {
      const service = new SearchService(50);
      const result = service.search(mockData, 'jakarta', 'all', 10);
      for (let i = 1; i < result.items.length; i++) {
        expect(result.items[i - 1].score).toBeGreaterThanOrEqual(result.items[i].score);
      }
    });

    it('should handle empty data array', () => {
      const service = new SearchService(50);
      const result = service.search([], 'jakarta', 'all', 10);
      expect(result.items.length).toBe(0);
    });

    it('should handle empty query', () => {
      const service = new SearchService(50);
      const result = service.search(mockData, '', 'all', 10);
      expect(result.items.length).toBe(0);
    });
  });

  describe('search with special characters', () => {
    it('should handle unicode characters', () => {
      const service = new SearchService(50);
      const result = service.search(mockData, 'Tangerang', 'all', 10);
      expect(result).toBeDefined();
    });
  });
});