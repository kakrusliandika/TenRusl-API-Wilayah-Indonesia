/**
 * TenRusl API Wilayah Indonesia - Cache Manager
 * 
 * LRU Cache implementation dengan TTL, stats, dan cache key generation.
 * Cache-first architecture untuk performa optimal.
 * 
 * @module tenrusl-cache
 * @version 1.0.1
 */

import type { CacheEntry, CacheOptions, CacheStats, ApiConfig } from './tenrusl-types.ts';
import { generateETag } from './utils/etag.ts';

// ============================================================
// LRU Cache Implementation
// ============================================================

/**
 * LRU Cache dengan TTL support
 * Menggunakan Map untuk O(1) operations
 */
export class LRUCache<T = unknown> {
  private cache: Map<string, CacheEntry<T>> = new Map();
  private readonly maxSize: number;
  private readonly defaultTtl: number; // in seconds
  private hits: number = 0;
  private misses: number = 0;
  private cleanupInterval: ReturnType<typeof setInterval> | null = null;

  constructor(options: CacheOptions = {}) {
    this.maxSize = options.maxSize || 1000;
    this.defaultTtl = options.ttl || 3600; // 1 hour default
    
    // Periodic cleanup setiap 5 menit
    if (options.enabled !== false) {
      this.cleanupInterval = setInterval(() => this.cleanup(), 5 * 60 * 1000);
    }
  }

  /**
   * Get value dari cache
   * Returns null jika tidak ditemukan atau expired
   */
  get(key: string): CacheEntry<T> | null {
    const entry = this.cache.get(key);
    
    if (!entry) {
      this.misses++;
      return null;
    }
    
    // Check expiration
    const now = Date.now();
    if (entry.expiresAt && now > entry.expiresAt) {
      this.cache.delete(key);
      this.misses++;
      return null;
    }
    
    // Update access stats
    entry.hits++;
    this.hits++;
    
    // Move to end (most recently used)
    this.cache.delete(key);
    this.cache.set(key, entry);
    
    return entry;
  }

  /**
   * Set value ke cache
   */
  set(key: string, data: T, ttl?: number, etag?: string): void {
    // Evict oldest jika cache penuh
    if (this.cache.size >= this.maxSize && !this.cache.has(key)) {
      this.evictOldest();
    }
    
    const now = Date.now();
    const ttlSeconds = ttl || this.defaultTtl;
    
    const entry: CacheEntry<T> = {
      data,
      etag: etag || generateETag(data),
      timestamp: now,
      expiresAt: ttlSeconds > 0 ? now + ttlSeconds * 1000 : undefined,
      hits: 0,
    };
    
    this.cache.set(key, entry);
  }

  /**
   * Check if key exists dan tidak expired
   */
  has(key: string): boolean {
    const entry = this.cache.get(key);
    
    if (!entry) {
      return false;
    }
    
    // Check expiration
    if (entry.expiresAt && Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return false;
    }
    
    return true;
  }

  /**
   * Delete key dari cache
   */
  delete(key: string): boolean {
    return this.cache.delete(key);
  }

  /**
   * Clear all cache
   */
  clear(): void {
    this.cache.clear();
    this.hits = 0;
    this.misses = 0;
  }

  /**
   * Evict oldest entry (LRU)
   */
  private evictOldest(): void {
    const firstKey = this.cache.keys().next().value;
    if (firstKey !== undefined) {
      this.cache.delete(firstKey);
    }
  }

  /**
   * Cleanup expired entries
   */
  cleanup(): number {
    const now = Date.now();
    let cleaned = 0;
    
    for (const [key, entry] of this.cache.entries()) {
      if (entry.expiresAt && now > entry.expiresAt) {
        this.cache.delete(key);
        cleaned++;
      }
    }
    
    return cleaned;
  }

  /**
   * Get cache statistics
   */
  getStats(): CacheStats {
    const total = this.hits + this.misses;
    return {
      hits: this.hits,
      misses: this.misses,
      size: this.cache.size,
      hitRate: total > 0 ? this.hits / total : 0,
    };
  }

  /**
   * Get cache size
   */
  size(): number {
    return this.cache.size;
  }

  /**
   * Get all keys
   */
  keys(): string[] {
    return Array.from(this.cache.keys());
  }

  /**
   * Destroy cache (clear interval)
   */
  destroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
    this.clear();
  }
}

// ============================================================
// Cache Key Generation
// ============================================================

/**
 * Generate cache key untuk endpoint
 */
export function generateCacheKey(
  endpoint: string,
  params: Record<string, string> = {},
  query: Record<string, string> = {}
): string {
  const parts = [endpoint];
  
  // Add params in sorted order
  for (const key of Object.keys(params).sort()) {
    parts.push(`${key}=${params[key]}`);
  }
  
  // Add query in sorted order
  for (const key of Object.keys(query).sort()) {
    parts.push(`${key}=${query[key]}`);
  }
  
  return parts.join('|');
}

/**
 * Generate cache key untuk wilayah list
 */
export function generateWilayahCacheKey(
  level: string,
  params: Record<string, string> = {}
): string {
  const parts = [`list:${level}`];
  
  for (const key of Object.keys(params).sort()) {
    parts.push(`${key}=${params[key]}`);
  }
  
  return parts.join('|');
}

/**
 * Generate cache key untuk wilayah detail
 */
export function generateWilayahDetailCacheKey(
  level: string,
  id: string
): string {
  return `detail:${level}:${id}`;
}

/**
 * Generate cache key untuk search
 */
export function generateSearchCacheKey(
  query: string,
  level?: string,
  limit?: number
): string {
  const parts = [`search:q=${query}`];
  
  if (level) parts.push(`level=${level}`);
  if (limit) parts.push(`limit=${limit}`);
  
  return parts.join('|');
}

/**
 * Generate cache key untuk download
 */
export function generateDownloadCacheKey(
  format: string,
  language?: string
): string {
  const parts = [`download:format=${format}`];
  
  if (language) parts.push(`lang=${language}`);
  
  return parts.join('|');
}

// ============================================================
// ETag Generation (shared with response)
// ============================================================

// generateETag re-exported from utils/etag.ts
export { generateETag } from './utils/etag.ts';

// ============================================================
// Cache Middleware Helpers
// ============================================================

/**
 * Cache middleware untuk handler
 */
export interface CacheMiddlewareOptions {
  cache: LRUCache;
  keyGenerator: (ctx: any) => string;
  ttl?: number;
  condition?: (ctx: any) => boolean;
}

/**
 * Create cache middleware
 */
export function createCacheMiddleware<T>(
  options: CacheMiddlewareOptions
) {
  return async (ctx: any, next: () => Promise<T>): Promise<T> => {
    const { cache, keyGenerator, ttl, condition } = options;
    
    // Check condition
    if (condition && !condition(ctx)) {
      return next();
    }
    
    const key = keyGenerator(ctx);
    
    // Try get from cache
    const cached = cache.get(key);
    if (cached) {
      // Add cache headers to context
      ctx.cacheHit = true;
      ctx.cachedData = cached.data;
      ctx.cachedETag = cached.etag;
      return cached.data as T;
    }
    
    // Execute handler
    const result = await next();
    
    // Store in cache
    cache.set(key, result, ttl);
    
    ctx.cacheHit = false;
    return result;
  };
}

/**
 * Cache warming - preload data ke cache
 */
export async function warmCache<T>(
  cache: LRUCache<T>,
  keys: string[],
  loader: (key: string) => Promise<T>,
  ttl?: number
): Promise<number> {
  let loaded = 0;
  
  for (const key of keys) {
    try {
      const data = await loader(key);
      cache.set(key, data, ttl);
      loaded++;
    } catch (error) {
      console.error(`Cache warming failed for key ${key}:`, error);
    }
  }
  
  return loaded;
}

// ============================================================
// Cache Control Header Parsing
// ============================================================

/**
 * Parse Cache-Control header
 */
export function parseCacheControl(header: string): Record<string, string | true> {
  const directives: Record<string, string | true> = {};
  
  const parts = header.split(',').map(p => p.trim());
  
  for (const part of parts) {
    const [key, value] = part.split('=').map(s => s.trim());
    if (value !== undefined) {
      directives[key] = value;
    } else {
      directives[key] = true;
    }
  }
  
  return directives;
}

/**
 * Check if request wants no-cache
 */
export function wantsNoCache(headers: Record<string, string>): boolean {
  const cacheControl = headers['cache-control'] || headers['Cache-Control'] || '';
  const directives = parseCacheControl(cacheControl);
  return directives['no-cache'] === true || directives['no-store'] === true;
}

/**
 * Check if request wants force-cache
 */
export function wantsForceCache(headers: Record<string, string>): boolean {
  const cacheControl = headers['cache-control'] || headers['Cache-Control'] || '';
  const directives = parseCacheControl(cacheControl);
  return directives['only-if-cached'] === true;
}

/**
 * Get max-age from Cache-Control
 */
export function getMaxAge(headers: Record<string, string>): number | null {
  const cacheControl = headers['cache-control'] || headers['Cache-Control'] || '';
  const directives = parseCacheControl(cacheControl);
  
  if (directives['max-age']) {
    const maxAge = parseInt(directives['max-age'] as string, 10);
    return isNaN(maxAge) ? null : maxAge;
  }
  
  return null;
}

// ============================================================
// Multi-Level Cache (Memory + Optional Redis)
// ============================================================

/**
 * Multi-level cache interface
 */
export interface MultiLevelCache<T = unknown> {
  get(key: string): Promise<CacheEntry<T> | null>;
  set(key: string, data: T, ttl?: number): Promise<void>;
  delete(key: string): Promise<boolean>;
  clear(): Promise<void>;
}

/**
 * Memory-only cache implementation (default)
 */
export class MemoryCache<T = unknown> implements MultiLevelCache<T> {
  private lruCache: LRUCache<T>;

  constructor(options: CacheOptions = {}) {
    this.lruCache = new LRUCache<T>(options);
  }

  async get(key: string): Promise<CacheEntry<T> | null> {
    return this.lruCache.get(key);
  }

  async set(key: string, data: T, ttl?: number): Promise<void> {
    this.lruCache.set(key, data, ttl);
  }

  async delete(key: string): Promise<boolean> {
    return this.lruCache.delete(key);
  }

  async clear(): Promise<void> {
    this.lruCache.clear();
  }

  getStats(): CacheStats {
    return this.lruCache.getStats();
  }

  destroy(): void {
    this.lruCache.destroy();
  }
}

/**
 * Create cache instance dari config
 */
export function createCache(config: ApiConfig): MemoryCache {
  return new MemoryCache({
    enabled: config.cache.enabled,
    ttl: config.cache.ttl,
    maxSize: config.cache.maxSize,
  });
}