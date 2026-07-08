/**
 * TenRusl API Wilayah Indonesia - Core Types
 * 
 * TypeScript types dan interfaces untuk seluruh sistem.
 * 
 * @module tenrusl-types
 * @version 1.0.1
 */

// ============================================================
// Wilayah Entity Types
// ============================================================

export interface WilayahBase {
  id: string;
  kode: string;
  kode_tanpa_titik: string;
  nama: string;
  nama_normal: string;
  level: WilayahLevel;
}

export type WilayahLevel = 'provinsi' | 'kabupaten' | 'kecamatan' | 'kelurahan';

export type WilayahJenis = 'Kabupaten' | 'Kota' | 'Kelurahan' | 'Desa';

export interface Provinsi extends WilayahBase {
  level: 'provinsi';
}

export interface Kabupaten extends WilayahBase {
  level: 'kabupaten';
  jenis: WilayahJenis;
  provinsi_id: string;
}

export interface Kecamatan extends WilayahBase {
  level: 'kecamatan';
  provinsi_id: string;
  kabupaten_id: string;
}

export interface Kelurahan extends WilayahBase {
  level: 'kelurahan';
  jenis: WilayahJenis;
  provinsi_id: string;
  kabupaten_id: string;
  kecamatan_id: string;
  pos_code?: string;
}

export type WilayahEntity = Provinsi | Kabupaten | Kecamatan | Kelurahan;

// ============================================================
// API Response Types
// ============================================================

export interface ApiResponseMeta {
  app: string;
  prefix: string;
  version: string;
  data_version: string;
  endpoint: string;
  language: string;
  cache: 'HIT' | 'MISS' | 'BYPASS';
  source: string;
}

export interface ApiSuccessResponse<T = unknown> {
  success: true;
  meta: ApiResponseMeta;
  total: number;
  data: T;
}

export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'MISSING_PARAMETER'
  | 'INVALID_PARAMETER'
  | 'NOT_FOUND'
  | 'METHOD_NOT_ALLOWED'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR';

export interface ApiErrorDetail {
  code: ErrorCode;
  message: string;
  hint?: string;
  field?: string;
  received?: string;
}

export interface ApiErrorResponse {
  success: false;
  error: ApiErrorDetail;
}

export type ApiResponse<T = unknown> = ApiSuccessResponse<T> | ApiErrorResponse;

// ============================================================
// Configuration Types
// ============================================================

export type AllowedMethod = 'GET' | 'HEAD' | 'OPTIONS';

export interface CacheConfig {
  enabled: boolean;
  ttl: number;
  maxSize: number;
}

export interface CorsConfig {
  enabled: boolean;
  origins: string[];
  methods: AllowedMethod[];
  headers: string[];
  credentials: boolean;
}

export interface RateLimitConfig {
  enabled: boolean;
  maxRequests: number;
  windowMs: number;
}

export interface ApiConfig {
  appName: string;
  prefix: string;
  version: string;
  dataVersion: string;
  publicDir: string;
  dataDir: string;
  allowedMethods: AllowedMethod[];
  allowedOrigins: string[];
  maxQueryLength: number;
  maxSearchResults: number;
  cache: CacheConfig;
  cors: CorsConfig;
  customHeaders: Record<string, string>;
  rateLimit: RateLimitConfig;
}

// ============================================================
// I18n Types
// ============================================================

export type SupportedLanguage = 'id' | 'en';

export type TranslationKey =
  | 'provinsi' | 'kabupaten' | 'kecamatan' | 'kelurahan'
  | 'provinces' | 'regencies' | 'districts' | 'villages'
  | 'search' | 'download' | 'all' | 'name' | 'code' | 'level' | 'type' | 'parent' | 'children' | 'postal_code'
  | 'list' | 'detail' | 'not_found' | 'error' | 'success'
  | 'no_data' | 'loading' | 'please_wait' | 'try_again'
  | 'invalid_id' | 'missing_parameter' | 'parent_not_found' | 'rate_limited' | 'internal_error';

export type TranslationMap = Record<TranslationKey, string>;

export type LocalizedStrings = Record<SupportedLanguage, TranslationMap>;

// ============================================================
// Validation Types
// ============================================================

export interface ValidationResult {
  valid: boolean;
  error?: ApiErrorDetail;
}

export interface IdValidationRules {
  pattern: RegExp;
  minLength: number;
  maxLength: number;
  name: string;
  nameEn: string;
}

// ============================================================
// Cache Types
// ============================================================

export interface CacheEntry<T = unknown> {
  data: T;
  etag?: string;
  timestamp: number;
  expiresAt?: number;
  hits: number;
}

export interface CacheOptions {
  enabled?: boolean;
  ttl?: number;
  maxSize?: number;
}

export interface CacheStats {
  hits: number;
  misses: number;
  size: number;
  hitRate: number;
}

// ============================================================
// Data Reader Types
// ============================================================

export interface FilePathResult {
  found: boolean;
  path?: string;
  error?: string;
}

export interface DataLoadResult<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  etag?: string;
}

// ============================================================
// Type Guards
// ============================================================

export function isErrorResponse(response: ApiResponse): response is ApiErrorResponse {
  return !response.success;
}

export function isSuccessResponse<T>(response: ApiResponse<T>): response is ApiSuccessResponse<T> {
  return response.success;
}
