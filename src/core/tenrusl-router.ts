/**
 * TenRusl API Wilayah Indonesia - Router
 * 
 * Main router yang mengintegrasikan semua modul core.
 * JSON-first, Cache-first, Multi-adapter architecture.
 * 
 * @module tenrusl-router
 * @version 1.0.1
 */

import type { ApiConfig, ApiResponse, WilayahLevel } from './tenrusl-types.ts';
import { validateId, validateSearchQuery } from './tenrusl-validator.ts';
import { translate } from './tenrusl-i18n.ts';
import { DataReader, readDownloadFile, readMeta, checkDataHealth } from './tenrusl-data-reader.ts';
import { buildSuccessResponse, buildErrorResponse, buildNotModifiedResponse } from './tenrusl-response.ts';
import { createMissingParameterError } from './tenrusl-errors.ts';
import { sanitizeSearchQuery, sanitizeId } from './tenrusl-security.ts';
import { SearchService } from './tenrusl-search.ts';
import { generateETag, hasMatchingETag } from './utils/etag.ts';

// ============================================================
// Route Definitions
// ============================================================

interface RouteMatch {
  handler: string;
  params: Record<string, string>;
  language: string;
}

// Pattern routes with regex
const ROUTE_PATTERNS: Array<{ pattern: RegExp; handler: string; levels?: WilayahLevel[] }> = [
  // Root
  { pattern: /^\/api\/v1\/?$/, handler: 'meta' },
  { pattern: /^\/api\/v1\/health\/?$/, handler: 'health' },
  { pattern: /^\/api\/v1\/meta\/?$/, handler: 'meta' },

  // Provinsi
  { pattern: /^\/api\/v1\/provinsi\/?$/, handler: 'provinsi_list' },
  { pattern: /^\/api\/v1\/provinsi\/(\d{2})\/?$/, handler: 'provinsi_detail' },
  { pattern: /^\/api\/v1\/provinces\/?$/, handler: 'provinsi_list_en' },
  { pattern: /^\/api\/v1\/provinces\/(\d{2})\/?$/, handler: 'provinsi_detail_en' },

  // Kabupaten
  { pattern: /^\/api\/v1\/kabupaten\/?$/, handler: 'kabupaten_list' },
  { pattern: /^\/api\/v1\/kabupaten\/(\d{4})\/?$/, handler: 'kabupaten_detail' },
  { pattern: /^\/api\/v1\/regencies\/?$/, handler: 'kabupaten_list_en' },
  { pattern: /^\/api\/v1\/regencies\/(\d{4})\/?$/, handler: 'kabupaten_detail_en' },

  // Kecamatan
  { pattern: /^\/api\/v1\/kecamatan\/?$/, handler: 'kecamatan_list' },
  { pattern: /^\/api\/v1\/kecamatan\/(\d{6})\/?$/, handler: 'kecamatan_detail' },
  { pattern: /^\/api\/v1\/districts\/?$/, handler: 'kecamatan_list_en' },
  { pattern: /^\/api\/v1\/districts\/(\d{6})\/?$/, handler: 'kecamatan_detail_en' },

  // Kelurahan
  { pattern: /^\/api\/v1\/kelurahan\/?$/, handler: 'kelurahan_list' },
  { pattern: /^\/api\/v1\/kelurahan\/(\d{10})\/?$/, handler: 'kelurahan_detail' },
  { pattern: /^\/api\/v1\/villages\/?$/, handler: 'kelurahan_list_en' },
  { pattern: /^\/api\/v1\/villages\/(\d{10})\/?$/, handler: 'kelurahan_detail_en' },

  // Search & Download
  { pattern: /^\/api\/v1\/search\/?$/, handler: 'search' },
  { pattern: /^\/api\/v1\/download\/json\/?$/, handler: 'download_json' },
  { pattern: /^\/api\/v1\/download\/csv\/?$/, handler: 'download_csv' },
  { pattern: /^\/api\/v1\/download\/ndjson\/?$/, handler: 'download_ndjson' },
];

// ============================================================
// Router Class
// ============================================================

export class TenRuslRouter {
  private dataReader: DataReader;
  private searchService: SearchService;
  private config: ApiConfig;

  constructor(config: ApiConfig) {
    this.config = config;
    this.dataReader = new DataReader(config);
    this.searchService = new SearchService(config.maxSearchResults);
  }

  /**
   * Handle incoming HTTP request
   */
  async handleRequest(
    method: string,
    url: string,
    headers: Record<string, string | string[] | undefined>,
    query: Record<string, string | undefined>
  ): Promise<{ status: number; headers: Record<string, string>; body: string }> {
    // Method whitelist
    if (!['GET', 'HEAD', 'OPTIONS'].includes(method.toUpperCase())) {
      return this.sendError(405, 'METHOD_NOT_ALLOWED', 'Method tidak diizinkan', 'id');
    }

    // Handle OPTIONS (CORS preflight)
    if (method.toUpperCase() === 'OPTIONS') {
      return this.sendOptions();
    }

    // Sanitize query parameters
    const sanitizedQuery = this.sanitizeQuery(query);

    // Determine language
    const language = this.determineLanguage(sanitizedQuery, headers);

    // Match route
    const match = this.matchRoute(url);
    if (!match) {
      return this.sendError(404, 'NOT_FOUND', 'Endpoint tidak ditemukan', language);
    }

    // ETag/304 support — check If-None-Match
    const ifNoneMatch = headers['if-none-match'];
    const ifNoneMatchStr = Array.isArray(ifNoneMatch) ? ifNoneMatch[0] : ifNoneMatch;

    // Route to handler
    try {
      const result = await this.routeToHandler(match, sanitizedQuery);

      // Return 304 if ETag matches (only for 200 GET responses with body)
      if (
        result.status === 200 &&
        result.body &&
        ifNoneMatchStr
      ) {
        const responseETag = generateETag(result.body);
        if (hasMatchingETag(ifNoneMatchStr, responseETag)) {
          return {
            ...buildNotModifiedResponse(responseETag),
            headers: { ...this.buildHeaders(), ...buildNotModifiedResponse(responseETag).headers },
          };
        }
        // Attach ETag to successful response
        result.headers['ETag'] = responseETag;
      }

      return result;
    } catch (error) {
      console.error('Router error:', error);
      return this.sendError(500, 'INTERNAL_ERROR', 'Terjadi kesalahan internal', language);
    }
  }

  // ============================================================
  // Route Matching
  // ============================================================

  private matchRoute(url: string): RouteMatch | null {
    // Remove query string from URL for pattern matching
    const path = url.split('?')[0];

    for (const route of ROUTE_PATTERNS) {
      const match = path.match(route.pattern);
      if (match) {
        const params: Record<string, string> = {};

        // Extract ID from capture group
        if (match[1]) {
          params.id = match[1];
        }

        // Determine language from handler name
        const language = route.handler.endsWith('_en') ? 'en' : 'id';

        return {
          handler: route.handler.replace(/_en$/, ''),
          params,
          language,
        };
      }
    }

    return null;
  }

  // ============================================================
  // Query Sanitization
  // ============================================================

  private sanitizeQuery(query: Record<string, string | undefined>): Record<string, string> {
    const sanitized: Record<string, string> = {};

    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null) continue;

      if (key === 'q') {
        sanitized.q = sanitizeSearchQuery(value);
      } else if (key.endsWith('_id')) {
        sanitized[key] = sanitizeId(value);
      } else if (key === 'language' || key === 'lang') {
        const lang = value.toLowerCase();
        sanitized.language = ['id', 'en'].includes(lang) ? lang : 'id';
      } else {
        sanitized[key] = value;
      }
    }

    return sanitized;
  }

  // ============================================================
  // Language Detection
  // ============================================================

  private determineLanguage(
    query: Record<string, string>,
    headers: Record<string, string | string[] | undefined>
  ): string {
    // Priority: query param > custom header > accept-language > default
    if (query.language && ['id', 'en'].includes(query.language)) {
      return query.language;
    }

    const headerLang = headers['x-tenrusl-language'];
    if (headerLang) {
      const lang = Array.isArray(headerLang) ? headerLang[0] : headerLang;
      if (['id', 'en'].includes(lang.toLowerCase())) {
        return lang.toLowerCase();
      }
    }

    const acceptLanguage = headers['accept-language'];
    if (acceptLanguage) {
      const al = Array.isArray(acceptLanguage) ? acceptLanguage[0] : acceptLanguage;
      if (al.includes('en')) return 'en';
      return 'id';
    }

    return 'id';
  }

  // ============================================================
  // Request Handlers
  // ============================================================

  private async routeToHandler(
    match: RouteMatch,
    query: Record<string, string>
  ): Promise<{ status: number; headers: Record<string, string>; body: string }> {
    const { handler, params, language } = match;

    switch (handler) {
      case 'meta':
        return this.handleMeta(language);

      case 'health':
        return this.handleHealth(language);

      case 'provinsi_list':
        return this.handleProvinsiList(language);

      case 'provinsi_detail':
        return this.handleProvinsiDetail(params.id!, language);

      case 'kabupaten_list':
        return this.handleKabupatenList(query, language);

      case 'kabupaten_detail':
        return this.handleKabupatenDetail(params.id!, language);

      case 'kecamatan_list':
        return this.handleKecamatanList(query, language);

      case 'kecamatan_detail':
        return this.handleKecamatanDetail(params.id!, language);

      case 'kelurahan_list':
        return this.handleKelurahanList(query, language);

      case 'kelurahan_detail':
        return this.handleKelurahanDetail(params.id!, language);

      case 'search':
        return this.handleSearch(query, language);

      case 'download_json':
        return this.handleDownload('json', language);

      case 'download_csv':
        return this.handleDownload('csv', language);

      case 'download_ndjson':
        return this.handleDownload('ndjson', language);

      default:
        return this.sendError(404, 'NOT_FOUND', 'Endpoint tidak ditemukan', language);
    }
  }

  // ============================================================
  // Handler Implementations
  // ============================================================

  private async handleMeta(language: string): Promise<{ status: number; headers: Record<string, string>; body: string }> {
    const metaResult = await readMeta(this.config);
    if (!metaResult.success) {
      return this.sendError(404, 'NOT_FOUND', 'Metadata tidak ditemukan', language);
    }

    const response = buildSuccessResponse(metaResult.data, {
      app: this.config.appName,
      prefix: this.config.prefix,
      version: this.config.version,
      data_version: this.config.dataVersion,
      endpoint: '/api/v1/meta',
      language,
      cache: 'MISS',
      source: 'static-json-shard',
    }, this.config);

    return this.sendJson(200, response);
  }

  private async handleHealth(language: string): Promise<{ status: number; headers: Record<string, string>; body: string }> {
    const healthResult = await checkDataHealth(this.config);

    const data = {
      status: healthResult.healthy ? 'healthy' : 'degraded',
      version: this.config.version,
      timestamp: new Date().toISOString(),
      checks: healthResult.checks,
    };

    const response = buildSuccessResponse(data, {
      app: this.config.appName,
      prefix: this.config.prefix,
      version: this.config.version,
      data_version: this.config.dataVersion,
      endpoint: '/api/v1/health',
      language,
      cache: 'BYPASS',
      source: 'health-check',
    }, this.config);

    return this.sendJson(200, response, { 'Cache-Control': 'no-cache, no-store, must-revalidate' });
  }

  private async handleProvinsiList(language: string): Promise<{ status: number; headers: Record<string, string>; body: string }> {
    const result = await this.dataReader.readWilayahList('provinsi', {});
    if (!result.success) {
      return this.sendError(404, 'NOT_FOUND', result.error || 'Data provinsi tidak ditemukan', language);
    }

    const response = buildSuccessResponse(result.data, {
      app: this.config.appName,
      prefix: this.config.prefix,
      version: this.config.version,
      data_version: this.config.dataVersion,
      endpoint: '/api/v1/provinsi',
      language,
      cache: result.etag ? 'HIT' : 'MISS',
      source: 'static-json-shard',
    }, this.config);

    return this.sendJson(200, response);
  }

  private async handleProvinsiDetail(id: string, language: string): Promise<{ status: number; headers: Record<string, string>; body: string }> {
    const validation = validateId(id, 'provinsi');
    if (!validation.valid) {
      return this.sendValidationError(validation.error!, language);
    }

    const result = await this.dataReader.readWilayahDetail('provinsi', id);
    if (!result.success) {
      return this.sendError(404, 'NOT_FOUND', result.error || `Provinsi dengan ID ${id} tidak ditemukan`, language);
    }

    const response = buildSuccessResponse(result.data, {
      app: this.config.appName,
      prefix: this.config.prefix,
      version: this.config.version,
      data_version: this.config.dataVersion,
      endpoint: `/api/v1/provinsi/${id}`,
      language,
      cache: result.etag ? 'HIT' : 'MISS',
      source: 'static-json-shard',
    }, this.config);

    return this.sendJson(200, response);
  }

  private async handleKabupatenList(query: Record<string, string>, language: string): Promise<{ status: number; headers: Record<string, string>; body: string }> {
    const provinsiId = query.provinsi_id;
    if (!provinsiId) {
      return this.sendValidationError(
        { code: 'MISSING_PARAMETER', message: 'Parameter provinsi_id wajib diisi', field: 'provinsi_id' },
        language
      );
    }

    const validation = validateId(provinsiId, 'provinsi');
    if (!validation.valid) {
      return this.sendValidationError(validation.error!, language);
    }

    const result = await this.dataReader.readWilayahList('kabupaten', { provinsi_id: provinsiId });
    if (!result.success) {
      return this.sendError(404, 'NOT_FOUND', result.error || `Kabupaten untuk provinsi ${provinsiId} tidak ditemukan`, language);
    }

    const response = buildSuccessResponse(result.data, {
      app: this.config.appName,
      prefix: this.config.prefix,
      version: this.config.version,
      data_version: this.config.dataVersion,
      endpoint: '/api/v1/kabupaten',
      language,
      cache: result.etag ? 'HIT' : 'MISS',
      source: 'static-json-shard',
    }, this.config);

    return this.sendJson(200, response);
  }

  private async handleKabupatenDetail(id: string, language: string): Promise<{ status: number; headers: Record<string, string>; body: string }> {
    const validation = validateId(id, 'kabupaten');
    if (!validation.valid) {
      return this.sendValidationError(validation.error!, language);
    }

    const result = await this.dataReader.readWilayahDetail('kabupaten', id);
    if (!result.success) {
      return this.sendError(404, 'NOT_FOUND', result.error || `Kabupaten dengan ID ${id} tidak ditemukan`, language);
    }

    const response = buildSuccessResponse(result.data, {
      app: this.config.appName,
      prefix: this.config.prefix,
      version: this.config.version,
      data_version: this.config.dataVersion,
      endpoint: `/api/v1/kabupaten/${id}`,
      language,
      cache: result.etag ? 'HIT' : 'MISS',
      source: 'static-json-shard',
    }, this.config);

    return this.sendJson(200, response);
  }

  private async handleKecamatanList(query: Record<string, string>, language: string): Promise<{ status: number; headers: Record<string, string>; body: string }> {
    const provinsiId = query.provinsi_id;
    const kabupatenId = query.kabupaten_id;

    if (!provinsiId) {
      return this.sendValidationError(
        { code: 'MISSING_PARAMETER', message: 'Parameter provinsi_id wajib diisi', field: 'provinsi_id' },
        language
      );
    }

    if (!kabupatenId) {
      return this.sendValidationError(
        { code: 'MISSING_PARAMETER', message: 'Parameter kabupaten_id wajib diisi', field: 'kabupaten_id' },
        language
      );
    }

    const provValidation = validateId(provinsiId, 'provinsi');
    if (!provValidation.valid) {
      return this.sendValidationError(provValidation.error!, language);
    }

    const kabValidation = validateId(kabupatenId, 'kabupaten');
    if (!kabValidation.valid) {
      return this.sendValidationError(kabValidation.error!, language);
    }

    const result = await this.dataReader.readWilayahList('kecamatan', {
      provinsi_id: provinsiId,
      kabupaten_id: kabupatenId,
    });
    if (!result.success) {
      return this.sendError(404, 'NOT_FOUND', result.error || `Kecamatan tidak ditemukan`, language);
    }

    const response = buildSuccessResponse(result.data, {
      app: this.config.appName,
      prefix: this.config.prefix,
      version: this.config.version,
      data_version: this.config.dataVersion,
      endpoint: '/api/v1/kecamatan',
      language,
      cache: result.etag ? 'HIT' : 'MISS',
      source: 'static-json-shard',
    }, this.config);

    return this.sendJson(200, response);
  }

  private async handleKecamatanDetail(id: string, language: string): Promise<{ status: number; headers: Record<string, string>; body: string }> {
    const validation = validateId(id, 'kecamatan');
    if (!validation.valid) {
      return this.sendValidationError(validation.error!, language);
    }

    const result = await this.dataReader.readWilayahDetail('kecamatan', id);
    if (!result.success) {
      return this.sendError(404, 'NOT_FOUND', result.error || `Kecamatan dengan ID ${id} tidak ditemukan`, language);
    }

    const response = buildSuccessResponse(result.data, {
      app: this.config.appName,
      prefix: this.config.prefix,
      version: this.config.version,
      data_version: this.config.dataVersion,
      endpoint: `/api/v1/kecamatan/${id}`,
      language,
      cache: result.etag ? 'HIT' : 'MISS',
      source: 'static-json-shard',
    }, this.config);

    return this.sendJson(200, response);
  }

  private async handleKelurahanList(query: Record<string, string>, language: string): Promise<{ status: number; headers: Record<string, string>; body: string }> {
    const provinsiId = query.provinsi_id;
    const kabupatenId = query.kabupaten_id;
    const kecamatanId = query.kecamatan_id;

    if (!provinsiId) {
      return this.sendValidationError(
        { code: 'MISSING_PARAMETER', message: 'Parameter provinsi_id wajib diisi', field: 'provinsi_id' },
        language
      );
    }

    if (!kabupatenId) {
      return this.sendValidationError(
        { code: 'MISSING_PARAMETER', message: 'Parameter kabupaten_id wajib diisi', field: 'kabupaten_id' },
        language
      );
    }

    if (!kecamatanId) {
      return this.sendValidationError(
        { code: 'MISSING_PARAMETER', message: 'Parameter kecamatan_id wajib diisi', field: 'kecamatan_id' },
        language
      );
    }

    const provValidation = validateId(provinsiId, 'provinsi');
    if (!provValidation.valid) {
      return this.sendValidationError(provValidation.error!, language);
    }

    const kabValidation = validateId(kabupatenId, 'kabupaten');
    if (!kabValidation.valid) {
      return this.sendValidationError(kabValidation.error!, language);
    }

    const kecValidation = validateId(kecamatanId, 'kecamatan');
    if (!kecValidation.valid) {
      return this.sendValidationError(kecValidation.error!, language);
    }

    const result = await this.dataReader.readWilayahList('kelurahan', {
      provinsi_id: provinsiId,
      kabupaten_id: kabupatenId,
      kecamatan_id: kecamatanId,
    });
    if (!result.success) {
      return this.sendError(404, 'NOT_FOUND', result.error || `Kelurahan tidak ditemukan`, language);
    }

    const response = buildSuccessResponse(result.data, {
      app: this.config.appName,
      prefix: this.config.prefix,
      version: this.config.version,
      data_version: this.config.dataVersion,
      endpoint: '/api/v1/kelurahan',
      language,
      cache: result.etag ? 'HIT' : 'MISS',
      source: 'static-json-shard',
    }, this.config);

    return this.sendJson(200, response);
  }

  private async handleKelurahanDetail(id: string, language: string): Promise<{ status: number; headers: Record<string, string>; body: string }> {
    const validation = validateId(id, 'kelurahan');
    if (!validation.valid) {
      return this.sendValidationError(validation.error!, language);
    }

    const result = await this.dataReader.readWilayahDetail('kelurahan', id);
    if (!result.success) {
      return this.sendError(404, 'NOT_FOUND', result.error || `Kelurahan dengan ID ${id} tidak ditemukan`, language);
    }

    const response = buildSuccessResponse(result.data, {
      app: this.config.appName,
      prefix: this.config.prefix,
      version: this.config.version,
      data_version: this.config.dataVersion,
      endpoint: `/api/v1/kelurahan/${id}`,
      language,
      cache: result.etag ? 'HIT' : 'MISS',
      source: 'static-json-shard',
    }, this.config);

    return this.sendJson(200, response);
  }

  private async handleSearch(query: Record<string, string>, language: string): Promise<{ status: number; headers: Record<string, string>; body: string }> {
    const q = query.q;
    if (!q || q.trim().length === 0) {
      return this.sendValidationError(
        { code: 'MISSING_PARAMETER', message: 'Parameter q wajib diisi', field: 'q' },
        language
      );
    }

    // Validate dengan config limits
    const validation = validateSearchQuery(query, this.config.maxQueryLength, this.config.maxSearchResults);
    if (!validation.valid) {
      return this.sendValidationError(validation.error!, language);
    }

    // Load all data untuk level yang diminta, lalu search via SearchService
    const level = query.level || 'all';
    const limit = Math.min(parseInt(query.limit || String(this.config.maxSearchResults), 10), this.config.maxSearchResults);
    const allData = await this.dataReader.readAllForSearch(level);
    const searchResult = this.searchService.search(allData, q, level, limit);

    const response = buildSuccessResponse(searchResult.items, {
      app: this.config.appName,
      prefix: this.config.prefix,
      version: this.config.version,
      data_version: this.config.dataVersion,
      endpoint: '/api/v1/search',
      language,
      cache: 'MISS',
      source: 'static-json-shard',
    }, this.config);

    return this.sendJson(200, response);
  }

  private async handleDownload(format: string, language: string): Promise<{ status: number; headers: Record<string, string>; body: string }> {
    const result = await readDownloadFile(this.config, format as 'json' | 'csv' | 'ndjson');
    if (!result.success) {
      return this.sendError(404, 'NOT_FOUND', result.error || `File download ${format} tidak ditemukan`, language);
    }

    const contentTypes: Record<string, string> = {
      json: 'application/json',
      csv: 'text/csv',
      ndjson: 'application/x-ndjson',
    };

    const headers: Record<string, string> = {
      'Content-Type': contentTypes[format] || 'application/octet-stream',
      'Content-Disposition': `attachment; filename="all.${format === 'json' ? 'min.json' : format}"`,
    };

    return {
      status: 200,
      headers: this.buildHeaders(headers),
      body: result.data || '',
    };
  }

  // ============================================================
  // Response Helpers
  // ============================================================

  private sendJson(
    status: number,
    response: ApiResponse,
    extraHeaders: Record<string, string> = {}
  ): { status: number; headers: Record<string, string>; body: string } {
    return {
      status,
      headers: this.buildHeaders({
        'Content-Type': 'application/json',
        ...extraHeaders,
      }),
      body: JSON.stringify(response),
    };
  }

  private sendError(
    status: number,
    code: string,
    message: string,
    language: string
  ): { status: number; headers: Record<string, string>; body: string } {
    const response: ApiResponse = {
      success: false,
      error: {
        code: code as any,
        message,
        hint: language === 'id'
          ? 'Periksa parameter yang dikirim dan coba lagi.'
          : 'Check the parameters and try again.',
      },
    };

    return this.sendJson(status, response);
  }

  private sendValidationError(
    error: { code: string; message: string; field?: string },
    language: string
  ): { status: number; headers: Record<string, string>; body: string } {
    const response: ApiResponse = {
      success: false,
      error: {
        code: error.code as any,
        message: error.message,
        field: error.field,
        hint: language === 'id'
          ? 'Periksa parameter yang dikirim dan coba lagi.'
          : 'Check the parameters and try again.',
      },
    };

    return this.sendJson(400, response);
  }

  private sendOptions(): { status: number; headers: Record<string, string>; body: string } {
    return {
      status: 204,
      headers: this.buildHeaders({
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-TenRusl-Version, X-TenRusl-Data-Version',
        'Access-Control-Max-Age': '3600',
      }),
      body: '',
    };
  }

  private buildHeaders(extra: Record<string, string> = {}): Record<string, string> {
    return {
      'X-TenRusl-Version': this.config.version,
      'X-TenRusl-Data-Version': this.config.dataVersion,
      ...this.config.customHeaders,
      ...extra,
    };
  }
}

// ============================================================
// Create Router Instance
// ============================================================

export function createRouter(config: ApiConfig): TenRuslRouter {
  return new TenRuslRouter(config);
}
