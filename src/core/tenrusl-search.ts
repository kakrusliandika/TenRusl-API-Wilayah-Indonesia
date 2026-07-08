/**
 * TenRusl API Wilayah Indonesia - Search Service
 * 
 * Search functionality dengan fuzzy matching, scoring, dan limiting.
 * Search dilakukan secara in-memory pada data JSON shards.
 * 
 * @module tenrusl-search
 * @version 1.0.1
 */

import type { WilayahEntity, WilayahLevel } from './tenrusl-types.ts';
import { sanitizeSearchQuery } from './tenrusl-security.ts';

// ============================================================
// Search Result Types
// ============================================================

export interface SearchResultItem {
  id: string;
  nama: string;
  nama_normal: string;
  level: WilayahLevel;
  score: number;
  highlight?: string;
}

export interface SearchResult {
  items: SearchResultItem[];
  total: number;
  query: string;
  level: string;
}

// ============================================================
// Search Service
// ============================================================

/**
 * Search service untuk wilayah data
 * Melakukan pencarian in-memory pada data JSON
 */
export class SearchService {
  private maxResults: number;

  constructor(maxResults: number = 50) {
    this.maxResults = maxResults;
  }

  /**
   * Search wilayah entities
   */
  search(
    data: WilayahEntity[],
    query: string,
    level: string = 'all',
    limit?: number
  ): SearchResult {
    const sanitizedQuery = sanitizeSearchQuery(query);
    const queryLower = sanitizedQuery.toLowerCase();
    const maxResults = Math.min(limit || this.maxResults, this.maxResults);

    // Filter by level if specified
    const filteredData = level === 'all'
      ? data
      : data.filter(item => item.level === level);

    // Score and filter results
    const results: SearchResultItem[] = [];

    for (const item of filteredData) {
      const score = this.calculateScore(item, queryLower);
      if (score > 0) {
        results.push({
          id: item.id,
          nama: item.nama,
          nama_normal: item.nama_normal,
          level: item.level,
          score,
          highlight: this.generateHighlight(item.nama, sanitizedQuery),
        });
      }
    }

    // Sort by score (highest first)
    results.sort((a, b) => b.score - a.score);

    // Limit results
    const limitedResults = results.slice(0, maxResults);

    return {
      items: limitedResults,
      total: results.length,
      query: sanitizedQuery,
      level,
    };
  }

  /**
   * Calculate search score for an entity
   * Higher score = better match
   */
  private calculateScore(entity: WilayahEntity, queryLower: string): number {
    const namaLower = entity.nama.toLowerCase();
    const namaNormalLower = entity.nama_normal.toLowerCase();
    const kodeLower = entity.kode.toLowerCase();
    const kodeTanpaTitikLower = entity.kode_tanpa_titik.toLowerCase();

    let score = 0;

    // Exact match on nama_normal (highest priority)
    if (namaNormalLower === queryLower) {
      score += 100;
    }
    // Nama normal starts with query
    else if (namaNormalLower.startsWith(queryLower)) {
      score += 80;
    }
    // Nama normal contains query
    else if (namaNormalLower.includes(queryLower)) {
      score += 60;
    }

    // Exact match on nama
    if (namaLower === queryLower) {
      score += 50;
    }
    // Nama starts with query
    else if (namaLower.startsWith(queryLower)) {
      score += 40;
    }
    // Nama contains query
    else if (namaLower.includes(queryLower)) {
      score += 30;
    }

    // Kode matches
    if (kodeTanpaTitikLower === queryLower || kodeLower === queryLower) {
      score += 70;
    }
    else if (kodeTanpaTitikLower.startsWith(queryLower) || kodeLower.startsWith(queryLower)) {
      score += 50;
    }
    else if (kodeTanpaTitikLower.includes(queryLower) || kodeLower.includes(queryLower)) {
      score += 30;
    }

    // Fuzzy matching - check if all query words are present
    const queryWords = queryLower.split(/\s+/);
    const allWordsPresent = queryWords.every(word =>
      namaLower.includes(word) || namaNormalLower.includes(word)
    );
    if (allWordsPresent && queryWords.length > 1) {
      score += 20;
    }

    return score;
  }

  /**
   * Generate highlight text for search result
   */
  private generateHighlight(nama: string, query: string): string {
    if (!query) return nama;

    const regex = new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
    return nama.replace(regex, '<mark>$1</mark>');
  }
}

/**
 * Create search service instance
 */
export function createSearchService(maxResults: number = 50): SearchService {
  return new SearchService(maxResults);
}
