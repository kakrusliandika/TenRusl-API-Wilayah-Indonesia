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

/** Schema of the canonical, hierarchical JSON dataset; not the application version. */
export const TENRUSL_SCHEMA_VERSION = 2 as const;
export const TENRUSL_API_VERSION = 'v1' as const;
export const TENRUSL_LEVELS = Object.freeze(['provinsi', 'kabupaten', 'kecamatan', 'kelurahan'] as const);
export type TenRuslWilayahLevel = typeof TENRUSL_LEVELS[number];
/** Human-reviewed administrative parity only; not approval of every enrichment field. */
export type TenRuslOfficialVerification = 'pending' | 'approved';
export interface TenRuslOfficialReview {
  schema_version: 1;
  scope: 'national_administrative_identity';
  version: string;
  canonical_inventory_sha256: string;
  source_id: string;
  evidence_sha256: string;
  comparison_sha256: string;
  reviewer: string;
  reviewed_at: string;
  stats: Record<TenRuslWilayahLevel | 'total', number>;
}
export function tenruslSameRegionStats(a: unknown, b: unknown): boolean {
  if (!a || typeof a !== 'object' || Array.isArray(a) || !b || typeof b !== 'object' || Array.isArray(b)) return false;
  const left = a as Record<string, unknown>, right = b as Record<string, unknown>;
  const keys = [...TENRUSL_LEVELS, 'total'];
  if (Object.keys(left).length !== keys.length || Object.keys(right).length !== keys.length) return false;
  let total = 0;
  for (const level of TENRUSL_LEVELS) {
    const count = left[level];
    if (typeof count !== 'number' || !Number.isSafeInteger(count) || count < 0 || count !== right[level]) return false;
    total += count;
  }
  return Number.isSafeInteger(total) && left.total === total && right.total === total;
}
export function tenruslIsOfficialReview(value: unknown, version: string, stats: unknown): value is TenRuslOfficialReview {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const r = value as Record<string, unknown>;
  const keys = ['schema_version', 'scope', 'version', 'canonical_inventory_sha256', 'source_id', 'evidence_sha256', 'comparison_sha256', 'reviewer', 'reviewed_at', 'stats'];
  if (Object.keys(r).length !== keys.length || !keys.every(key => Object.hasOwn(r, key))) return false;
  // Historical canonical releases retain their original pending contract and checksum.
  if (/^v1\.0\.1-canonical\.[1-5]$/.test(version)) return false;
  const digest = (v: unknown): boolean => typeof v === 'string' && /^[a-f0-9]{64}$/.test(v);
  const date = r.reviewed_at;
  return r.schema_version === 1 && r.scope === 'national_administrative_identity' && r.version === version
    && digest(r.canonical_inventory_sha256) && typeof r.source_id === 'string' && /^official-[a-f0-9]{64}$/.test(r.source_id)
    && digest(r.evidence_sha256) && digest(r.comparison_sha256)
    && typeof r.reviewer === 'string' && r.reviewer.length > 0 && r.reviewer.length <= 256 && r.reviewer.trim() === r.reviewer && !/[\p{Cc}\p{Cf}]/u.test(r.reviewer)
    && typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date
    && tenruslSameRegionStats(r.stats, stats) && TENRUSL_LEVELS.every(level => Number((r.stats as Record<string, unknown>)[level]) > 0);
}
export const TENRUSL_ID_LENGTHS = Object.freeze({ provinsi: 4, kabupaten: 8, kecamatan: 12, kelurahan: 16 } as const);
export const TENRUSL_PARENT_LEVEL = Object.freeze({ kabupaten: 'provinsi', kecamatan: 'kabupaten', kelurahan: 'kecamatan' } as const);
export const TENRUSL_ID_PATTERNS = Object.freeze({
  provinsi: /^62(?:0[1-9]|[1-9][0-9])$/,
  kabupaten: /^62(?:0[1-9]|[1-9][0-9])1(?!000)[0-9]{3}$/,
  kecamatan: /^62(?:0[1-9]|[1-9][0-9])1(?!000)[0-9]{3}2(?!000)[0-9]{3}$/,
  kelurahan: /^62(?:0[1-9]|[1-9][0-9])1(?!000)[0-9]{3}2(?!000)[0-9]{3}3(?!000)[0-9]{3}$/,
} satisfies Record<TenRuslWilayahLevel, RegExp>);
export const TENRUSL_KEMENDAGRI_PATTERNS = Object.freeze({
  provinsi: /^[0-9]{2}$/,
  kabupaten: /^[0-9]{2}\.[0-9]{2}$/,
  kecamatan: /^[0-9]{2}\.[0-9]{2}\.[0-9]{2}$/,
  kelurahan: /^[0-9]{2}\.[0-9]{2}\.[0-9]{2}\.[0-9]{4}$/,
} satisfies Record<TenRuslWilayahLevel, RegExp>);
export const TENRUSL_BPS_LENGTHS = Object.freeze({ provinsi: 2, kabupaten: 4, kecamatan: 7, kelurahan: 10 } as const);
export const TENRUSL_KABUPATEN_JENIS = Object.freeze(['kabupaten', 'kota', 'kabupaten_administrasi', 'kota_administrasi'] as const);
export const TENRUSL_KECAMATAN_JENIS = Object.freeze(['kecamatan', 'distrik', 'kapanewon', 'kemantren'] as const);
export const TENRUSL_KELURAHAN_JENIS = Object.freeze(['desa', 'kelurahan', 'kalurahan', 'kampung', 'kampung_adat', 'gampong', 'nagari', 'pekon', 'nagori', 'kute', 'lembang', 'kepenghuluan', 'dusun', 'tiyuh', 'kampong'] as const);
export const TENRUSL_JENIS_BY_LEVEL = Object.freeze({ kabupaten: TENRUSL_KABUPATEN_JENIS, kecamatan: TENRUSL_KECAMATAN_JENIS, kelurahan: TENRUSL_KELURAHAN_JENIS });
export type TenRuslWilayahJenis = typeof TENRUSL_KABUPATEN_JENIS[number] | typeof TENRUSL_KECAMATAN_JENIS[number] | typeof TENRUSL_KELURAHAN_JENIS[number];
export type TenRuslLegacyWilayahJenis = Capitalize<TenRuslWilayahJenis>;
export type TenRuslJsonValue = null | boolean | number | string | TenRuslJsonValue[] | { [key: string]: TenRuslJsonValue };

/** Local neighbourhood units are not additional Kemendagri levels. IDs are scoped to their parent. */
export type TenRuslCoverageStatus = 'verified' | 'unverified' | 'not_available' | 'not_applicable';
export type TenRuslEnrichmentField = 'kode_bps' | 'kode_pos' | 'rukun_warga';
export interface TenRuslFieldProvenance {
  status: 'verified' | 'not_applicable';
  source_id: string;
  value_sha256: string;
}
/** Kept in the private source registry, not in immutable schema-v2 entity payloads. */
export type TenRuslFieldCoverage = Partial<Record<TenRuslEnrichmentField, TenRuslFieldProvenance>>;
export interface TenRuslRukunTetangga {
  id: string;
  rw_id: string;
  nomor: string;
  jenis: 'rt' | 'equivalent';
  nama: string | null;
  source_id: string;
}
export interface TenRuslRukunWarga {
  id: string;
  kelurahan_id: string;
  nomor: string;
  jenis: 'rw' | 'equivalent';
  nama: string | null;
  source_id: string;
  rukun_tetangga: TenRuslRukunTetangga[] | null;
}
export interface TenRuslPostalLookupQuery { kode_pos: string; }
export interface TenRuslRwQuery { kelurahan_id: string; }
export interface TenRuslRtQuery { rw_id: string; }
/** Planned UI/API locale; runtime support remains ID/EN until translation and routing gates pass. */
export type TenRuslRequestedLocale = TenRuslSupportedLanguage;
export interface TenRuslWilayahBase {
  id: string;
  nama: string;
  nama_singkat_lain: string[];
  level: TenRuslWilayahLevel;
  kode_lokal: string;
  kode_kemendagri: string;
  kode_bps: string | null;
  provinsi_id: string;
  luas_wilayah_m2: number | null;
  ibu_kota: string | null;
  logo: string | null;
  tahun_berdiri: number | null;
  tahun_resmi: number | null;
  dasar_hukum: string | null;
}
export interface TenRuslProvinsi extends TenRuslWilayahBase { level: 'provinsi'; }
export interface TenRuslKabupaten extends TenRuslWilayahBase {
  level: 'kabupaten';
  jenis: typeof TENRUSL_KABUPATEN_JENIS[number];
  kabupaten_id: string;
}
export interface TenRuslKecamatan extends TenRuslWilayahBase {
  level: 'kecamatan';
  jenis: typeof TENRUSL_KECAMATAN_JENIS[number];
  kabupaten_id: string;
  kecamatan_id: string;
}
export interface TenRuslKelurahan extends TenRuslWilayahBase {
  level: 'kelurahan';
  jenis: typeof TENRUSL_KELURAHAN_JENIS[number];
  kabupaten_id: string;
  kecamatan_id: string;
  kelurahan_id: string;
  /** null = unknown, [] = verified none; never manufacture metadata. */
  kode_pos: string[] | null;
  /** null = unknown; [] = reviewed none; typed within the reserved schema-v2 field. */
  rukun_warga: TenRuslRukunWarga[] | null;
}
export type TenRuslWilayahEntity = TenRuslProvinsi | TenRuslKabupaten | TenRuslKecamatan | TenRuslKelurahan;
const TENRUSL_BASE_FIELDS = Object.freeze(['id', 'nama', 'nama_singkat_lain', 'level', 'kode_lokal', 'kode_kemendagri', 'kode_bps', 'provinsi_id', 'luas_wilayah_m2', 'ibu_kota', 'logo', 'tahun_berdiri', 'tahun_resmi', 'dasar_hukum'] as const);
export const TENRUSL_CANONICAL_FIELDS = Object.freeze({
  provinsi: TENRUSL_BASE_FIELDS,
  kabupaten: Object.freeze([...TENRUSL_BASE_FIELDS, 'jenis', 'kabupaten_id'] as const),
  kecamatan: Object.freeze([...TENRUSL_BASE_FIELDS, 'jenis', 'kabupaten_id', 'kecamatan_id'] as const),
  kelurahan: Object.freeze([...TENRUSL_BASE_FIELDS, 'jenis', 'kabupaten_id', 'kecamatan_id', 'kelurahan_id', 'kode_pos', 'rukun_warga'] as const),
});

// ============================================================
// API Response Types
// ============================================================

export interface TenRuslApiResponseMeta {
  app: string;
  prefix: string;
  version: string;
  data_version: string;
  endpoint: string;
  language: string;
  cache: 'HIT' | 'MISS' | 'BYPASS';
  source: string;
  /** Full match count for search; envelope total remains the returned item count. */
  matched_total?: number;
}

export interface TenRuslApiSuccessResponse<T = unknown> {
  success: true;
  meta: TenRuslApiResponseMeta;
  total: number;
  data: T;
}

export type TenRuslErrorCode =
  | 'VALIDATION_ERROR'
  | 'MISSING_PARAMETER'
  | 'INVALID_PARAMETER'
  | 'NOT_FOUND'
  | 'METHOD_NOT_ALLOWED'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR' | 'SERVICE_UNAVAILABLE' | 'PAYLOAD_TOO_LARGE';

export interface TenRuslApiErrorDetail {
  code: TenRuslErrorCode;
  message: string;
  hint?: string;
  field?: string;
  received?: string;
  messageKey?: TenRuslTranslationKey;
  params?: Readonly<Record<string, string | number>>;
}

export interface TenRuslApiErrorResponse {
  success: false;
  error: TenRuslApiErrorDetail;
}

export type TenRuslApiResponse<T = unknown> = TenRuslApiSuccessResponse<T> | TenRuslApiErrorResponse;

// ============================================================
// Configuration Types
// ============================================================

export type TenRuslAllowedMethod = 'GET' | 'HEAD' | 'OPTIONS';

export interface TenRuslCacheConfig {
  enabled: boolean;
  ttl: number;
  maxSize: number;
  maxBytes?: number;
}

export interface TenRuslCorsConfig {
  enabled: boolean;
  origins: string[];
  methods: TenRuslAllowedMethod[];
  headers: string[];
  credentials: boolean;
}

export interface TenRuslRateLimitConfig {
  enabled: boolean;
  maxRequests: number;
  windowMs: number;
  maxEntries?: number;
}

export interface TenRuslApiConfig {
  environment?: TenRuslEnvironment;
  trustedProxyCidrs?: string[];
  appName: string;
  prefix: string;
  version: string;
  dataVersion: string;
  /** Independently approved SHA-256 of the exact checksum catalog bytes. */
  releaseChecksumSha256?: string;
  apiVersion: typeof TENRUSL_API_VERSION;
  schemaVersion: typeof TENRUSL_SCHEMA_VERSION;
  publicDir: string;
  dataDir: string;
  allowedMethods: TenRuslAllowedMethod[];
  allowedOrigins: string[];
  maxQueryLength: number;
  maxSearchResults: number;
  cache: TenRuslCacheConfig;
  cors: TenRuslCorsConfig;
  customHeaders: Record<string, string>;
  rateLimit: TenRuslRateLimitConfig;
  /** Per-instance admission and wall-clock deadlines, independent of rate-limit toggles. */
  traffic?: TenRuslTrafficConfig;
}

// ============================================================
// I18n Types
// ============================================================

export type TenRuslSupportedLanguage = 'id' | 'en' | 'ar';

export type TenRuslTranslationKey =
  | 'provinsi' | 'kabupaten' | 'kecamatan' | 'kelurahan'
  | 'provinces' | 'regencies' | 'districts' | 'villages'
  | 'search' | 'download' | 'all' | 'name' | 'code' | 'level' | 'type' | 'parent' | 'children' | 'postal_code'
  | 'list' | 'detail' | 'not_found' | 'error' | 'success'
  | 'no_data' | 'loading' | 'please_wait' | 'try_again'
  | 'validation_error' | 'invalid_parameter' | 'method_not_allowed' | 'service_unavailable' | 'payload_too_large'
  | 'regency' | 'city' | 'urban_village' | 'village' | 'retry_later' | 'parent_mismatch'
  | 'invalid_id' | 'missing_parameter' | 'parent_not_found' | 'rate_limited' | 'internal_error';

export type TenRuslTranslationMap = Record<TenRuslTranslationKey, string>;

export type TenRuslLocalizedStrings = Record<TenRuslSupportedLanguage, TenRuslTranslationMap>;

// ============================================================
// Validation Types
// ============================================================

export interface TenRuslValidationResult {
  valid: boolean;
  error?: TenRuslApiErrorDetail;
}

export interface TenRuslIdValidationRules {
  pattern: RegExp;
  minLength: number;
  maxLength: number;
  name: string;
  nameEn: string;
}

// ============================================================
// Cache Types
// ============================================================

export interface TenRuslCacheEntry<T = unknown> {
  data: T;
  etag?: string;
  timestamp: number;
  expiresAt?: number;
  hits: number;
}

export interface TenRuslCacheOptions {
  enabled?: boolean;
  ttl?: number;
  maxSize?: number;
  maxBytes?: number;
}

export interface TenRuslCacheStats {
  hits: number;
  misses: number;
  size: number;
  hitRate: number;
}

// ============================================================
// Data Reader Types
// ============================================================

export interface TenRuslFilePathResult {
  found: boolean;
  path?: string;
  error?: string;
}

export interface TenRuslDataLoadResult<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  etag?: string;
}

// ============================================================
// Type Guards
// ============================================================

export function tenruslIsErrorResponse(tenruslResponse: TenRuslApiResponse): tenruslResponse is TenRuslApiErrorResponse {
  return !tenruslResponse.success;
}

export function tenruslIsSuccessResponse<T>(tenruslResponse: TenRuslApiResponse<T>): tenruslResponse is TenRuslApiSuccessResponse<T> {
  return tenruslResponse.success;
}

/** Platform-neutral contracts: providers are injected, never selected from user input. */
export type TenRuslEnvironment = 'development' | 'production' | 'edge' | 'test';
export type TenRuslHeaders = Record<string, string | string[] | undefined>;
export interface TenRuslRequest {
  method: string;
  url: string;
  headers: TenRuslHeaders;
  query: Record<string, string | undefined>;
  body?: string;
  signal?: AbortSignal;
  clientId?: string;
}
export interface TenRuslResponse {
  status: number;
  headers: Record<string, string>;
  body: string;
}
export interface TenRuslStorageObject {
  bytes: Uint8Array;
  etag?: string;
  contentType?: string;
}
export interface TenRuslSha256 {
  update(bytes: Uint8Array): void | Promise<void>;
  finish(): string | Promise<string>;
  abort?(): void | Promise<void>;
}
export interface TenRuslStorageProvider {
  /** Optional native incremental SHA-256; shared core provides a portable fallback. */
  createSha256?(): TenRuslSha256;
  read(key: string, signal?: AbortSignal): Promise<TenRuslStorageObject | null>;
  exists(key: string, signal?: AbortSignal): Promise<boolean>;
  open?(key: string, signal?: AbortSignal): Promise<ReadableStream<Uint8Array> | null>;
}
export interface TenRuslCacheProvider<T = unknown> {
  get(key: string): Promise<T | undefined>;
  set(key: string, value: T, ttlSeconds?: number): Promise<void>;
  delete(key: string): Promise<void>;
}
export interface TenRuslRequestContext {
  config: TenRuslApiConfig;
  storage: TenRuslStorageProvider;
  cache?: TenRuslCacheProvider;
  language: TenRuslSupportedLanguage;
}
export type TenRuslRequestHandler = (request: TenRuslRequest, context: TenRuslRequestContext) => Promise<TenRuslResponse>;

export { tenruslIsErrorResponse as isErrorResponse };
export { tenruslIsSuccessResponse as isSuccessResponse };
export type {
  TenRuslWilayahBase as WilayahBase,
  TenRuslWilayahLevel as WilayahLevel,
  TenRuslWilayahJenis as WilayahJenis,
  TenRuslProvinsi as Provinsi,
  TenRuslKabupaten as Kabupaten,
  TenRuslKecamatan as Kecamatan,
  TenRuslKelurahan as Kelurahan,
  TenRuslWilayahEntity as WilayahEntity,
  TenRuslApiResponseMeta as ApiResponseMeta,
  TenRuslApiSuccessResponse as ApiSuccessResponse,
  TenRuslErrorCode as ErrorCode,
  TenRuslApiErrorDetail as ApiErrorDetail,
  TenRuslApiErrorResponse as ApiErrorResponse,
  TenRuslApiResponse as ApiResponse,
  TenRuslAllowedMethod as AllowedMethod,
  TenRuslCacheConfig as CacheConfig,
  TenRuslCorsConfig as CorsConfig,
  TenRuslRateLimitConfig as RateLimitConfig,
  TenRuslApiConfig as ApiConfig,
  TenRuslSupportedLanguage as SupportedLanguage,
  TenRuslTranslationKey as TranslationKey,
  TenRuslTranslationMap as TranslationMap,
  TenRuslLocalizedStrings as LocalizedStrings,
  TenRuslValidationResult as ValidationResult,
  TenRuslIdValidationRules as IdValidationRules,
  TenRuslCacheEntry as CacheEntry,
  TenRuslCacheOptions as CacheOptions,
  TenRuslCacheStats as CacheStats,
  TenRuslFilePathResult as FilePathResult,
  TenRuslDataLoadResult as DataLoadResult
};

export interface TenRuslTrafficConfig {
  searchConcurrency: number;
  downloadConcurrency: number;
  lookupConcurrency: number;
  requestTimeoutMs: number;
  downloadTimeoutMs: number;
}
