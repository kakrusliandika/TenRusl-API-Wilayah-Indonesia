/**
 * TenRusl API Wilayah Indonesia - Response Formatter
 * 
 * Response formatting dengan CORS, caching, ETag support.
 * JSON-first, Cache-first, Multi-adapter architecture.
 * 
 * @module tenrusl-response
 * @version 1.0.1
 */

import type {
  ApiConfig,
  ApiResponse,
  ApiSuccessResponse,
  ApiErrorResponse,
  ApiResponseMeta,
} from './tenrusl-types.ts';
import { generateETag, hasMatchingETag } from './utils/etag.ts';
import { getCacheControlHeader } from './utils/cache-control.ts';

// ============================================================
// Response Builder
// ============================================================

/**
 * Build success response dengan meta lengkap
 */
export function buildSuccessResponse<T>(
  data: T,
  meta: ApiResponseMeta,
  config?: ApiConfig
): ApiSuccessResponse<T> {
  const fullMeta: ApiResponseMeta = {
    app: meta.app || config?.appName || 'TenRusl API',
    prefix: meta.prefix || config?.prefix || 'TenRusl',
    version: meta.version || config?.version || '1.0.1',
    data_version: meta.data_version || config?.dataVersion || 'v1.0.1',
    endpoint: meta.endpoint || '/',
    language: meta.language || 'id',
    cache: meta.cache || 'MISS',
    source: meta.source || 'static-json-shard',
  };

  return {
    success: true,
    meta: fullMeta,
    total: Array.isArray(data) ? data.length : 1,
    data,
  };
}

/**
 * Build error response
 */
export function buildErrorResponse(
  error: unknown,
  meta?: Partial<ApiResponseMeta>,
  config?: ApiConfig
): ApiErrorResponse {
  const err = error as any;

  return {
    success: false,
    error: {
      code: err?.code || 'INTERNAL_ERROR',
      message: err?.message || 'Terjadi kesalahan internal',
      hint: err?.hint,
      field: err?.field,
      received: err?.received,
    },
  };
}

// Re-export from shared utils (backward compatible)
export { generateETag, hasMatchingETag } from './utils/etag.ts';
export { getCacheControlHeader } from './utils/cache-control.ts';

/**
 * Build not modified response (304)
 */
export function buildNotModifiedResponse(etag: string): {
  status: number;
  headers: Record<string, string>;
  body: string;
} {
  return {
    status: 304,
    headers: {
      'ETag': etag,
      'Cache-Control': 'public, max-age=3600',
    },
    body: '',
  };
}

// ============================================================
// HTTP Response Helpers
// ============================================================

/**
 * Build HTTP response object
 */
export function buildHttpResponse<T>(
  apiResponse: ApiResponse<T>,
  config: ApiConfig,
  options: {
    status?: number;
    extraHeaders?: Record<string, string>;
  } = {}
): {
  status: number;
  headers: Record<string, string>;
  body: string;
} {
  const status = options.status || (apiResponse.success ? 200 : 400);

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-TenRusl-Version': config.version,
    'X-TenRusl-Data-Version': config.dataVersion,
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-TenRusl-Version, X-TenRusl-Data-Version',
    ...options.extraHeaders,
  };

  return {
    status,
    headers,
    body: JSON.stringify(apiResponse),
  };
}

/**
 * Build streaming response
 */
export function buildStreamingResponse(
  stream: ReadableStream,
  contentType: string,
  config: ApiConfig
): {
  status: number;
  headers: Record<string, string>;
  body: ReadableStream;
} {
  return {
    status: 200,
    headers: {
      'Content-Type': contentType,
      'Transfer-Encoding': 'chunked',
      'X-TenRusl-Version': config.version,
    },
    body: stream,
  };
}

// Re-export from errors module (canonical location)
export { formatErrorForLogging } from './tenrusl-errors.ts';
