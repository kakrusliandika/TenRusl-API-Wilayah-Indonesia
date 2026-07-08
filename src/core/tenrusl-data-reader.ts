/**
 * TenRusl API Wilayah Indonesia - Data Reader
 * 
 * Data reader untuk JSON shards dengan caching, ETag, dan file resolution.
 * JSON-first architecture - reads from static JSON files.
 * 
 * @module tenrusl-data-reader
 * @version 1.0.1
 */

import * as fs from 'fs';
import * as path from 'path';
import type {
  ApiConfig,
  WilayahLevel,
  WilayahEntity,
  FilePathResult,
  DataLoadResult,
  Provinsi,
  Kabupaten,
  Kecamatan,
  Kelurahan,
} from './tenrusl-types.ts';
import { LRUCache, generateWilayahCacheKey, generateWilayahDetailCacheKey } from './tenrusl-cache.ts';
import { validateId, extractParentId } from './tenrusl-validator.ts';

// ============================================================
// File Path Resolution
// ============================================================

/**
 * Resolve file path untuk wilayah list
 * Structure: data/{level}/{parent_ids}/index.json
 */
export function resolveWilayahListPath(
  config: ApiConfig,
  level: WilayahLevel,
  params: Record<string, string>
): FilePathResult {
  const dataDir = config.dataDir;
  let filePath: string;

  switch (level) {
    case 'provinsi':
      filePath = path.join(dataDir, 'provinsi', 'index.json');
      break;
    case 'kabupaten':
      if (!params.provinsi_id) {
        return { found: false, error: 'provinsi_id is required for kabupaten list' };
      }
      filePath = path.join(dataDir, 'kabupaten', params.provinsi_id, 'index.json');
      break;
    case 'kecamatan':
      if (!params.provinsi_id || !params.kabupaten_id) {
        return { found: false, error: 'provinsi_id and kabupaten_id are required for kecamatan list' };
      }
      filePath = path.join(dataDir, 'kecamatan', params.provinsi_id, params.kabupaten_id, 'index.json');
      break;
    case 'kelurahan':
      if (!params.provinsi_id || !params.kabupaten_id || !params.kecamatan_id) {
        return { found: false, error: 'provinsi_id, kabupaten_id, and kecamatan_id are required for kelurahan list' };
      }
      filePath = path.join(dataDir, 'kelurahan', params.provinsi_id, params.kabupaten_id, params.kecamatan_id, 'index.json');
      break;
    default:
      return { found: false, error: `Invalid level: ${level}` };
  }

  // Check if file exists
  if (!fs.existsSync(filePath)) {
    return { found: false, path: filePath, error: `File not found: ${filePath}` };
  }

  return { found: true, path: filePath };
}

/**
 * Resolve file path untuk wilayah detail
 * Structure: data/{level}/{parent_ids}/{id}.json
 */
export function resolveWilayahDetailPath(
  config: ApiConfig,
  level: WilayahLevel,
  id: string
): FilePathResult {
  const dataDir = config.dataDir;
  let filePath: string;

  // Validate ID first
  const validation = validateId(id, level);
  if (!validation.valid) {
    return { found: false, error: validation.error?.message || 'Invalid ID' };
  }

  // Extract parent IDs from child ID
  const parentIds = extractParentIds(id, level);

  switch (level) {
    case 'provinsi':
      filePath = path.join(dataDir, 'provinsi', `${id}.json`);
      break;
    case 'kabupaten':
      if (!parentIds.provinsi_id) {
        return { found: false, error: 'Cannot extract provinsi_id from kabupaten ID' };
      }
      filePath = path.join(dataDir, 'kabupaten', parentIds.provinsi_id, `${id}.json`);
      break;
    case 'kecamatan':
      if (!parentIds.provinsi_id || !parentIds.kabupaten_id) {
        return { found: false, error: 'Cannot extract parent IDs from kecamatan ID' };
      }
      filePath = path.join(dataDir, 'kecamatan', parentIds.provinsi_id, parentIds.kabupaten_id, `${id}.json`);
      break;
    case 'kelurahan':
      if (!parentIds.provinsi_id || !parentIds.kabupaten_id || !parentIds.kecamatan_id) {
        return { found: false, error: 'Cannot extract parent IDs from kelurahan ID' };
      }
      filePath = path.join(dataDir, 'kelurahan', parentIds.provinsi_id, parentIds.kabupaten_id, parentIds.kecamatan_id, `${id}.json`);
      break;
    default:
      return { found: false, error: `Invalid level: ${level}` };
  }

  // Check if file exists
  if (!fs.existsSync(filePath)) {
    return { found: false, path: filePath, error: `File not found: ${filePath}` };
  }

  return { found: true, path: filePath };
}

/**
 * Extract parent IDs from child ID
 */
function extractParentIds(id: string, level: WilayahLevel): Record<string, string> {
  const result: Record<string, string> = {};
  
  if (level === 'kabupaten' || level === 'kecamatan' || level === 'kelurahan') {
    result.provinsi_id = id.substring(0, 2);
  }
  if (level === 'kecamatan' || level === 'kelurahan') {
    result.kabupaten_id = id.substring(0, 4);
  }
  if (level === 'kelurahan') {
    result.kecamatan_id = id.substring(0, 6);
  }
  
  return result;
}

// ============================================================
// Data Reader Class
// ============================================================

/**
 * Data Reader untuk JSON shards
 * Dengan caching, ETag, dan file resolution
 */
export class DataReader {
  private cache: LRUCache<WilayahEntity[]>;
  private config: ApiConfig;
  private fileCache: Map<string, { data: unknown; etag: string; mtime: number }> = new Map();

  constructor(config: ApiConfig) {
    this.config = config;
    this.cache = new LRUCache<WilayahEntity[]>({
      enabled: config.cache.enabled,
      ttl: config.cache.ttl,
      maxSize: config.cache.maxSize,
    });
  }

  /**
   * Read wilayah list dari JSON shard
   */
  async readWilayahList(
    level: WilayahLevel,
    params: Record<string, string>,
    query: Record<string, string> = {}
  ): Promise<DataLoadResult<WilayahEntity[]>> {
    const cacheKey = generateWilayahCacheKey(level, params);
    
    // Check cache first
    const cached = this.cache.get(cacheKey);
    if (cached && !query['no-cache']) {
      return {
        success: true,
        data: cached.data,
        etag: cached.etag,
      };
    }

    // Resolve file path
    const pathResult = resolveWilayahListPath(this.config, level, params);
    if (!pathResult.found || !pathResult.path) {
      return {
        success: false,
        error: pathResult.error || 'File not found',
      };
    }

    try {
      // Read and parse file
      const fileData = await this.readJsonFile<WilayahEntity[]>(pathResult.path);
      
      // Generate ETag
      const etag = this.generateFileETag(pathResult.path, fileData);
      
      // Store in cache
      this.cache.set(cacheKey, fileData, undefined, etag);
      
      return {
        success: true,
        data: fileData,
        etag,
      };
    } catch (error) {
      return {
        success: false,
        error: `Failed to read ${level} list: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }

  /**
   * Read wilayah detail dari JSON shard
   */
  async readWilayahDetail(
    level: WilayahLevel,
    id: string
  ): Promise<DataLoadResult<WilayahEntity>> {
    const cacheKey = generateWilayahDetailCacheKey(level, id);
    
    // Check cache first
    const cached = this.cache.get(cacheKey);
    if (cached) {
      return {
        success: true,
        data: cached.data[0], // Detail is single item
        etag: cached.etag,
      };
    }

    // Resolve file path
    const pathResult = resolveWilayahDetailPath(this.config, level, id);
    if (!pathResult.found || !pathResult.path) {
      return {
        success: false,
        error: pathResult.error || 'File not found',
      };
    }

    try {
      // Read and parse file
      const fileData = await this.readJsonFile<WilayahEntity>(pathResult.path);
      
      // Generate ETag
      const etag = this.generateFileETag(pathResult.path, fileData);
      
      // Store in cache (as array for consistency)
      this.cache.set(cacheKey, [fileData], undefined, etag);
      
      return {
        success: true,
        data: fileData,
        etag,
      };
    } catch (error) {
      return {
        success: false,
        error: `Failed to read ${level} detail: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }

  /**
   * Read JSON file dengan caching berdasarkan mtime
   */
  private async readJsonFile<T>(filePath: string): Promise<T> {
    const stats = fs.statSync(filePath);
    const mtime = stats.mtimeMs;
    
    // Check file cache
    const cached = this.fileCache.get(filePath);
    if (cached && cached.mtime === mtime) {
      return cached.data as T;
    }
    
    // Read file
    const content = fs.readFileSync(filePath, 'utf-8');
    const data = JSON.parse(content) as T;
    
    // Update file cache
    this.fileCache.set(filePath, { data, etag: '', mtime });
    
    return data;
  }

  /**
   * Generate ETag dari file content
   */
  private generateFileETag(filePath: string, data: unknown): string {
    const stats = fs.statSync(filePath);
    const content = `${stats.mtimeMs}:${JSON.stringify(data)}`;
    let hash = 0;
    
    for (let i = 0; i < content.length; i++) {
      const char = content.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    
    const etagHash = Math.abs(hash).toString(16).padStart(8, '0');
    return `W/"${etagHash}"`;
  }

  /**
   * Get cache instance
   */
  getCache(): LRUCache<WilayahEntity[]> {
    return this.cache;
  }

  /**
   * Get cache stats
   */
  getCacheStats() {
    return this.cache.getStats();
  }

  /**
   * Baca semua data wilayah untuk search — tanpa N+1 query.
   * Menggunakan readWilayahList yang sudah ter-cache.
   */
  async readAllForSearch(
    level: string
  ): Promise<WilayahEntity[]> {
    const levels: WilayahLevel[] = level === 'all'
      ? ['provinsi', 'kabupaten', 'kecamatan', 'kelurahan']
      : [level as WilayahLevel];

    const allData: WilayahEntity[] = [];

    for (const lv of levels) {
      const items = await this.tenrusl_readLevelRecursive(lv);
      allData.push(...items);
    }

    return allData;
  }

  /**
   * Rekursif baca semua data untuk satu level.
   * provinsi → single file; kabupaten → iterasi provinsi; dst.
   */
  private async tenrusl_readLevelRecursive(level: WilayahLevel): Promise<WilayahEntity[]> {
    if (level === 'provinsi') {
      const result = await this.readWilayahList('provinsi', {});
      return result.success && result.data ? result.data : [];
    }

    if (level === 'kabupaten') {
      const provList = await this.tenrusl_readLevelRecursive('provinsi');
      const results: WilayahEntity[] = [];
      for (const prov of provList) {
        const r = await this.readWilayahList('kabupaten', { provinsi_id: prov.id });
        if (r.success && r.data) results.push(...r.data);
      }
      return results;
    }

    if (level === 'kecamatan') {
      const kabList = await this.tenrusl_readLevelRecursive('kabupaten');
      const results: WilayahEntity[] = [];
      for (const kab of kabList) {
        const r = await this.readWilayahList('kecamatan', {
          provinsi_id: (kab as any).provinsi_id,
          kabupaten_id: kab.id,
        });
        if (r.success && r.data) results.push(...r.data);
      }
      return results;
    }

    // kelurahan
    const kecList = await this.tenrusl_readLevelRecursive('kecamatan');
    const results: WilayahEntity[] = [];
    for (const kec of kecList) {
      const r = await this.readWilayahList('kelurahan', {
        provinsi_id: (kec as any).provinsi_id,
        kabupaten_id: (kec as any).kabupaten_id,
        kecamatan_id: kec.id,
      });
      if (r.success && r.data) results.push(...r.data);
    }
    return results;
  }

  /**
   * Clear cache
   */
  clearCache(): void {
    this.cache.clear();
    this.fileCache.clear();
  }

  /**
   * Warm cache dengan common queries
   */
  async warmCache(): Promise<number> {
    let warmed = 0;
    
    // Warm provinsi list
    try {
      await this.readWilayahList('provinsi', {});
      warmed++;
    } catch {}
    
    // Warm kabupaten lists untuk setiap provinsi
    const provinsiResult = await this.readWilayahList('provinsi', {});
    if (provinsiResult.success && provinsiResult.data) {
      for (const prov of provinsiResult.data) {
        try {
          await this.readWilayahList('kabupaten', { provinsi_id: prov.id });
          warmed++;
        } catch {}
      }
    }
    
    return warmed;
  }
}

// ============================================================
// Download File Reading
// ============================================================

/**
 * Read download file (all.min.json, all.ndjson, all.csv)
 */
export async function readDownloadFile(
  config: ApiConfig,
  format: 'json' | 'ndjson' | 'csv'
): Promise<DataLoadResult<string>> {
  const downloadDir = path.join(config.dataDir, 'download');
  const fileName = `all.${format === 'json' ? 'min.json' : format}`;
  const filePath = path.join(downloadDir, fileName);
  
  if (!fs.existsSync(filePath)) {
    return {
      success: false,
      error: `Download file not found: ${fileName}`,
    };
  }
  
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    return {
      success: true,
      data: content,
    };
  } catch (error) {
    return {
      success: false,
      error: `Failed to read download file: ${error instanceof Error ? error.message : 'Unknown error'}`,
    };
  }
}

// ============================================================
// Metadata Reading
// ============================================================

/**
 * Read meta.json
 */
export async function readMeta(config: ApiConfig): Promise<DataLoadResult<any>> {
  const filePath = path.join(config.dataDir, 'meta.json');
  
  if (!fs.existsSync(filePath)) {
    return {
      success: false,
      error: 'meta.json not found',
    };
  }
  
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    return {
      success: true,
      data: JSON.parse(content),
    };
  } catch (error) {
    return {
      success: false,
      error: `Failed to read meta.json: ${error instanceof Error ? error.message : 'Unknown error'}`,
    };
  }
}

/**
 * Read manifest.json
 */
export async function readManifest(config: ApiConfig): Promise<DataLoadResult<any>> {
  const filePath = path.join(config.dataDir, 'manifest.json');
  
  if (!fs.existsSync(filePath)) {
    return {
      success: false,
      error: 'manifest.json not found',
    };
  }
  
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    return {
      success: true,
      data: JSON.parse(content),
    };
  } catch (error) {
    return {
      success: false,
      error: `Failed to read manifest.json: ${error instanceof Error ? error.message : 'Unknown error'}`,
    };
  }
}

/**
 * Read tree.json
 */
export async function readTree(config: ApiConfig): Promise<DataLoadResult<any>> {
  const filePath = path.join(config.dataDir, 'tree.json');
  
  if (!fs.existsSync(filePath)) {
    return {
      success: false,
      error: 'tree.json not found',
    };
  }
  
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    return {
      success: true,
      data: JSON.parse(content),
    };
  } catch (error) {
    return {
      success: false,
      error: `Failed to read tree.json: ${error instanceof Error ? error.message : 'Unknown error'}`,
    };
  }
}

// ============================================================
// Health Check
// ============================================================

/**
 * Check data health
 */
export async function checkDataHealth(config: ApiConfig): Promise<{
  healthy: boolean;
  checks: Record<string, { status: 'ok' | 'error'; message?: string }>;
}> {
  const checks: Record<string, { status: 'ok' | 'error'; message?: string }> = {};
  
  // Check meta.json
  try {
    const metaResult = await readMeta(config);
    checks.meta = metaResult.success ? { status: 'ok' } : { status: 'error', message: metaResult.error };
  } catch (e) {
    checks.meta = { status: 'error', message: 'Failed to read meta.json' };
  }
  
  // Check manifest.json
  try {
    const manifestResult = await readManifest(config);
    checks.manifest = manifestResult.success ? { status: 'ok' } : { status: 'error', message: manifestResult.error };
  } catch (e) {
    checks.manifest = { status: 'error', message: 'Failed to read manifest.json' };
  }
  
  // Check tree.json
  try {
    const treeResult = await readTree(config);
    checks.tree = treeResult.success ? { status: 'ok' } : { status: 'error', message: treeResult.error };
  } catch (e) {
    checks.tree = { status: 'error', message: 'Failed to read tree.json' };
  }
  
  // Check provinsi index
  try {
    const provPath = path.join(config.dataDir, 'provinsi', 'index.json');
    checks.provinsi_index = fs.existsSync(provPath) ? { status: 'ok' } : { status: 'error', message: 'provinsi/index.json not found' };
  } catch (e) {
    checks.provinsi_index = { status: 'error', message: 'Failed to check provinsi index' };
  }
  
  // Check download files
  const downloadDir = path.join(config.dataDir, 'download');
  for (const format of ['json', 'ndjson', 'csv']) {
    const fileName = `all.${format === 'json' ? 'min.json' : format}`;
    const filePath = path.join(downloadDir, fileName);
    checks[`download_${format}`] = fs.existsSync(filePath) ? { status: 'ok' } : { status: 'error', message: `${fileName} not found` };
  }
  
  const healthy = Object.values(checks).every(c => c.status === 'ok');
  
  return { healthy, checks };
}

// ============================================================
// Create Data Reader Instance
// ============================================================

/**
 * Create data reader dari config
 */
export function createDataReader(config: ApiConfig): DataReader {
  return new DataReader(config);
}