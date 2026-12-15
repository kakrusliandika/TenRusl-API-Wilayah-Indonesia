import type { ApiConfig as TenRuslApiConfig, AllowedMethod as TenRuslAllowedMethod, TenRuslEnvironment } from './types.ts';
import { TENRUSL_API_VERSION, TENRUSL_SCHEMA_VERSION } from './types.ts';
import { tenruslCacheControl, type TenRuslCacheKind } from './utils/cache-control.ts';
export const TENRUSL_VERSION = '1.0.1';
// Staging candidate only. The release pipeline must approve and publish a new immutable snapshot.
export const TENRUSL_DATA_VERSION = 'v1.0.1-canonical.5';
export { TENRUSL_API_VERSION, TENRUSL_SCHEMA_VERSION };
export type TenRuslConfigOverride = Partial<Omit<TenRuslApiConfig, 'cache' | 'cors' | 'rateLimit' | 'traffic'>> & {
  cache?: Partial<TenRuslApiConfig['cache']>;
  cors?: Partial<TenRuslApiConfig['cors']>;
  rateLimit?: Partial<TenRuslApiConfig['rateLimit']>;
  traffic?: Partial<NonNullable<TenRuslApiConfig['traffic']>>;
};
export type TenRuslEnv = Readonly<Record<string, unknown>>;
export const TENRUSL_TRAFFIC_DEFAULTS = Object.freeze({ searchConcurrency: 2, downloadConcurrency: 2, lookupConcurrency: 4, requestTimeoutMs: 15000, downloadTimeoutMs: 120000 });
const TENRUSL_METHODS: TenRuslAllowedMethod[] = ['GET', 'HEAD', 'OPTIONS'];
function tenruslDefaults(): TenRuslApiConfig {
  return {
    appName: 'TenRusl Wilayah Indonesia Edge API', prefix: 'TenRusl', version: TENRUSL_VERSION,
    dataVersion: TENRUSL_DATA_VERSION, apiVersion: TENRUSL_API_VERSION, schemaVersion: TENRUSL_SCHEMA_VERSION, publicDir: './public', dataDir: `./public/data/${TENRUSL_DATA_VERSION}`,
    environment: 'development', trustedProxyCidrs: [], allowedMethods: [...TENRUSL_METHODS], allowedOrigins: ['*'],
    maxQueryLength: 100, maxSearchResults: 50,
    cache: { enabled: true, ttl: 3600, maxSize: 1000, maxBytes: 33554432 },
    cors: { enabled: true, origins: ['*'], methods: [...TENRUSL_METHODS], headers: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept', 'Origin', 'Cache-Control', 'If-None-Match', 'Accept-Language', 'X-TenRusl-Language'], credentials: false },
    customHeaders: { 'X-TenRusl-Version': TENRUSL_VERSION, 'X-TenRusl-Data-Version': TENRUSL_DATA_VERSION },
    traffic: { ...TENRUSL_TRAFFIC_DEFAULTS },
    rateLimit: { enabled: false, maxRequests: 100, windowMs: 60000, maxEntries: 10000 },
  };
}
// Compatibility snapshot; never used as mutable state by the loader.
function tenruslFreeze<T extends object>(tenruslValue: T): T {
  for (const tenruslChild of Object.values(tenruslValue)) if (tenruslChild && typeof tenruslChild === 'object') tenruslFreeze(tenruslChild);
  return Object.freeze(tenruslValue);
}
export const TENRUSL_DEFAULT_CONFIG = tenruslFreeze(tenruslDefaults());
function tenruslString(tenruslEnv: TenRuslEnv, tenruslKey: string): string | undefined {
  const tenruslValue = tenruslEnv[tenruslKey];
  if (tenruslValue === undefined) return undefined;
  if (typeof tenruslValue !== 'string') throw new TypeError(`Invalid ${tenruslKey}`);
  return tenruslValue.trim();
}
function tenruslNumber(tenruslEnv: TenRuslEnv, tenruslKey: string): number | undefined {
  const tenruslValue = tenruslString(tenruslEnv, tenruslKey);
  if (tenruslValue === undefined) return undefined;
  if (!/^\d+$/.test(tenruslValue) || !Number.isSafeInteger(Number(tenruslValue))) throw new TypeError(`Invalid ${tenruslKey}`);
  return Number(tenruslValue);
}
function tenruslBoolean(tenruslEnv: TenRuslEnv, tenruslKey: string): boolean | undefined {
  const tenruslValue = tenruslString(tenruslEnv, tenruslKey);
  if (tenruslValue === undefined) return undefined;
  if (tenruslValue === 'true' || tenruslValue === '1') return true;
  if (tenruslValue === 'false' || tenruslValue === '0') return false;
  throw new TypeError(`Invalid ${tenruslKey}`);
}
function tenruslList(tenruslEnv: TenRuslEnv, tenruslKey: string): string[] | undefined {
  const tenruslValue = tenruslString(tenruslEnv, tenruslKey);
  if (tenruslValue === undefined) return undefined;
  return tenruslValue === '' ? [] : [...new Set(tenruslValue.split(',').map(tenruslItem => tenruslItem.trim()))];
}
function tenruslDefined<T extends object>(tenruslObject: T): Partial<T> {
  return Object.fromEntries(Object.entries(tenruslObject).filter(([, tenruslValue]) => tenruslValue !== undefined)) as Partial<T>;
}
/** Operator-owned distribution origin, never obtained from request data. */
export function tenruslValidateAssetOrigin(origin: unknown): string {
  if (typeof origin !== 'string' || origin.length > 2048 || origin.trim() !== origin || /[\x00-\x20\x7f]/.test(origin)) throw new TypeError('Invalid TENRUSL_ASSET_ORIGIN');
  let url: URL; try { url = new URL(origin); } catch { throw new TypeError('Invalid TENRUSL_ASSET_ORIGIN'); }
  if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash || origin.includes('?') || origin.includes('#')) throw new TypeError('Invalid TENRUSL_ASSET_ORIGIN');
  return url.origin;
}
export function tenruslLoadEnvConfig(tenruslEnv: TenRuslEnv = {}): TenRuslConfigOverride {
  if (tenruslEnv.TENRUSL_ASSET_ORIGIN !== undefined) tenruslValidateAssetOrigin(tenruslEnv.TENRUSL_ASSET_ORIGIN);
  const tenruslMode = tenruslString(tenruslEnv, 'NODE_ENV');
  if (tenruslMode !== undefined && !['development', 'production', 'edge', 'test'].includes(tenruslMode)) throw new TypeError('Invalid NODE_ENV');
  return tenruslDefined({
    environment: tenruslMode as TenRuslEnvironment | undefined,
    appName: tenruslString(tenruslEnv, 'TENRUSL_APP_NAME'), version: tenruslString(tenruslEnv, 'TENRUSL_VERSION'),
    releaseChecksumSha256: tenruslString(tenruslEnv, 'TENRUSL_RELEASE_CHECKSUM_SHA256') || undefined,
    dataVersion: tenruslString(tenruslEnv, 'TENRUSL_DATA_VERSION'), publicDir: tenruslString(tenruslEnv, 'TENRUSL_PUBLIC_DIR'), dataDir: tenruslString(tenruslEnv, 'TENRUSL_DATA_DIR'),
    maxQueryLength: tenruslNumber(tenruslEnv, 'TENRUSL_MAX_QUERY_LENGTH'), maxSearchResults: tenruslNumber(tenruslEnv, 'TENRUSL_MAX_SEARCH_RESULTS'),
    trustedProxyCidrs: tenruslList(tenruslEnv, 'TENRUSL_TRUSTED_PROXY_CIDRS'),
    cache: tenruslDefined({ enabled: tenruslBoolean(tenruslEnv, 'TENRUSL_CACHE_ENABLED'), ttl: tenruslNumber(tenruslEnv, 'TENRUSL_CACHE_TTL'), maxSize: tenruslNumber(tenruslEnv, 'TENRUSL_CACHE_MAX_SIZE'), maxBytes: tenruslNumber(tenruslEnv, 'TENRUSL_CACHE_MAX_BYTES') }),
    cors: tenruslDefined({ enabled: tenruslBoolean(tenruslEnv, 'TENRUSL_CORS_ENABLED'), origins: tenruslList(tenruslEnv, 'TENRUSL_CORS_ORIGINS') }),
    traffic: tenruslDefined({ searchConcurrency: tenruslNumber(tenruslEnv, 'TENRUSL_SEARCH_CONCURRENCY'), downloadConcurrency: tenruslNumber(tenruslEnv, 'TENRUSL_DOWNLOAD_CONCURRENCY'), lookupConcurrency: tenruslNumber(tenruslEnv, 'TENRUSL_LOOKUP_CONCURRENCY'), requestTimeoutMs: tenruslNumber(tenruslEnv, 'TENRUSL_REQUEST_TIMEOUT_MS'), downloadTimeoutMs: tenruslNumber(tenruslEnv, 'TENRUSL_DOWNLOAD_TIMEOUT_MS') }),
    rateLimit: tenruslDefined({ enabled: tenruslBoolean(tenruslEnv, 'TENRUSL_RATE_LIMIT_ENABLED'), maxRequests: tenruslNumber(tenruslEnv, 'TENRUSL_RATE_LIMIT_MAX_REQUESTS'), windowMs: tenruslNumber(tenruslEnv, 'TENRUSL_RATE_LIMIT_WINDOW_MS'), maxEntries: tenruslNumber(tenruslEnv, 'TENRUSL_RATE_LIMIT_MAX_ENTRIES') }),
  });
}
function tenruslMerge(tenruslBase: TenRuslApiConfig, tenruslPatch: TenRuslConfigOverride): TenRuslApiConfig {
  const tenruslOrigins = tenruslPatch.cors?.origins ?? tenruslPatch.allowedOrigins ?? tenruslBase.cors.origins;
  const tenruslMethods = tenruslPatch.allowedMethods ?? tenruslPatch.cors?.methods ?? tenruslBase.allowedMethods;
  return {
    ...tenruslBase, ...tenruslDefined(tenruslPatch),
    allowedMethods: [...tenruslMethods], allowedOrigins: [...tenruslOrigins], trustedProxyCidrs: [...(tenruslPatch.trustedProxyCidrs ?? tenruslBase.trustedProxyCidrs ?? [])],
    cache: { ...tenruslBase.cache, ...tenruslDefined(tenruslPatch.cache ?? {}) },
    cors: { ...tenruslBase.cors, ...tenruslDefined(tenruslPatch.cors ?? {}), origins: [...tenruslOrigins], methods: [...tenruslMethods], headers: [...(tenruslPatch.cors?.headers ?? tenruslBase.cors.headers)] },
    customHeaders: { ...tenruslBase.customHeaders, ...tenruslPatch.customHeaders },
    traffic: { ...TENRUSL_TRAFFIC_DEFAULTS, ...tenruslBase.traffic, ...tenruslDefined(tenruslPatch.traffic ?? {}) },
    rateLimit: { ...tenruslBase.rateLimit, ...tenruslDefined(tenruslPatch.rateLimit ?? {}) },
  };
}
export const TENRUSL_DEV_CONFIG: TenRuslConfigOverride = tenruslFreeze({ environment: 'development', cache: { enabled: false }, rateLimit: { enabled: false } });
export const TENRUSL_PROD_CONFIG: TenRuslConfigOverride = tenruslFreeze({ environment: 'production', rateLimit: { enabled: true } });
export const TENRUSL_EDGE_CONFIG: TenRuslConfigOverride = tenruslFreeze({ environment: 'edge', cache: { ttl: 300, maxSize: 500 }, rateLimit: { enabled: true } });
export function tenruslMergeConfig(tenruslCustom: TenRuslConfigOverride = {}, tenruslEnv: TenRuslEnv = {}): TenRuslApiConfig {
  const tenruslEnvConfig = tenruslLoadEnvConfig(tenruslEnv);
  const tenruslMode = tenruslCustom.environment ?? tenruslEnvConfig.environment;
  const tenruslPreset = tenruslMode === 'production' ? TENRUSL_PROD_CONFIG : tenruslMode === 'edge' ? TENRUSL_EDGE_CONFIG : tenruslMode === 'development' ? TENRUSL_DEV_CONFIG : {};
  const tenruslConfig = tenruslMerge(tenruslMerge(tenruslMerge(tenruslDefaults(), tenruslPreset), tenruslEnvConfig), tenruslCustom);
  tenruslConfig.dataDir = tenruslCustom.dataDir ?? tenruslEnvConfig.dataDir ?? `${tenruslConfig.publicDir.replace(/\/+$/, '')}/data/${tenruslConfig.dataVersion}`;
  // Version metadata cannot diverge from configuration overrides.
  for (const tenruslKey of Object.keys(tenruslConfig.customHeaders)) if (['x-tenrusl-version', 'x-tenrusl-data-version', 'x-tenrusl-environment'].includes(tenruslKey.toLowerCase())) delete tenruslConfig.customHeaders[tenruslKey];
  Object.assign(tenruslConfig.customHeaders, { 'X-TenRusl-Version': tenruslConfig.version, 'X-TenRusl-Data-Version': tenruslConfig.dataVersion, 'X-TenRusl-Environment': tenruslConfig.environment ?? 'development' });
  return tenruslConfig;
}
function tenruslRange(tenruslKey: string, tenruslValue: number, tenruslMin: number, tenruslMax: number): void {
  if (!Number.isSafeInteger(tenruslValue) || tenruslValue < tenruslMin || tenruslValue > tenruslMax) throw new RangeError(`Invalid ${tenruslKey}`);
}
export function tenruslValidateConfig(tenruslConfig: TenRuslApiConfig): void {
  for (const tenruslValue of [tenruslConfig.appName, tenruslConfig.prefix, tenruslConfig.publicDir, tenruslConfig.dataDir]) if (typeof tenruslValue !== 'string' || !tenruslValue.trim() || /[\x00-\x1f\x7f]/.test(tenruslValue)) throw new TypeError('Invalid configuration text');
  if (!/^\d+\.\d+\.\d+(?:-[a-zA-Z0-9.-]+)?$/.test(tenruslConfig.version) || typeof tenruslConfig.dataVersion !== 'string' || tenruslConfig.dataVersion.length > 80 || !/^v\d+\.\d+\.\d+(?:-[A-Za-z0-9]+(?:[.-][A-Za-z0-9]+)*)?$/.test(tenruslConfig.dataVersion)) throw new TypeError('Invalid version');
  if (tenruslConfig.apiVersion !== TENRUSL_API_VERSION || tenruslConfig.schemaVersion !== TENRUSL_SCHEMA_VERSION) throw new TypeError('Unsupported API or canonical schema version');
  if (tenruslConfig.environment && !['development', 'production', 'edge', 'test'].includes(tenruslConfig.environment)) throw new TypeError('Invalid environment');
  if (tenruslConfig.releaseChecksumSha256 !== undefined && (typeof tenruslConfig.releaseChecksumSha256 !== 'string' || !/^[a-f0-9]{64}$/.test(tenruslConfig.releaseChecksumSha256))) throw new TypeError('Invalid TENRUSL_RELEASE_CHECKSUM_SHA256');
  if (['production', 'edge'].includes(tenruslConfig.environment ?? '') && !tenruslConfig.releaseChecksumSha256) throw new TypeError('Approved TENRUSL_RELEASE_CHECKSUM_SHA256 required in production/edge');
  if (!tenruslConfig.allowedMethods.length || tenruslConfig.allowedMethods.some(tenruslMethod => !TENRUSL_METHODS.includes(tenruslMethod))) throw new TypeError('Invalid methods');
  for (const tenruslValue of [tenruslConfig.cache.enabled, tenruslConfig.cors.enabled, tenruslConfig.cors.credentials, tenruslConfig.rateLimit.enabled]) if (typeof tenruslValue !== 'boolean') throw new TypeError('Invalid boolean configuration');
  if (['production', 'edge'].includes(tenruslConfig.environment ?? '') && !tenruslConfig.rateLimit.enabled) throw new TypeError('Rate limiting must be enabled in production/edge');
  tenruslRange('maxQueryLength', tenruslConfig.maxQueryLength, 1, 1000);
  tenruslRange('maxSearchResults', tenruslConfig.maxSearchResults, 1, 100);
  tenruslRange('cache.ttl', tenruslConfig.cache.ttl, 0, 86400);
  tenruslRange('cache.maxSize', tenruslConfig.cache.maxSize, 1, 10000);
  tenruslRange('cache.maxBytes', tenruslConfig.cache.maxBytes ?? 33554432, 1, 268435456);
  tenruslRange('rateLimit.maxRequests', tenruslConfig.rateLimit.maxRequests, 1, 1000000);
  tenruslRange('rateLimit.windowMs', tenruslConfig.rateLimit.windowMs, 1000, 86400000);
  tenruslRange('rateLimit.maxEntries', tenruslConfig.rateLimit.maxEntries ?? 10000, 1, 1000000);
  const traffic = { ...TENRUSL_TRAFFIC_DEFAULTS, ...tenruslConfig.traffic };
  for (const key of ['searchConcurrency', 'downloadConcurrency', 'lookupConcurrency'] as const) tenruslRange(`traffic.${key}`, traffic[key], 1, 8);
  tenruslRange('traffic.requestTimeoutMs', traffic.requestTimeoutMs, 1000, 60000);
  tenruslRange('traffic.downloadTimeoutMs', traffic.downloadTimeoutMs, 1000, 300000);
  const tenruslOrigins = tenruslConfig.cors.origins;
  if (tenruslOrigins.includes('*') && (tenruslConfig.cors.credentials || tenruslOrigins.length !== 1)) throw new TypeError('Invalid wildcard CORS policy');
  for (const tenruslOrigin of tenruslOrigins) {
    if (tenruslOrigin === '*') continue;
    const tenruslUrl = new URL(tenruslOrigin);
    if (!['http:', 'https:'].includes(tenruslUrl.protocol) || tenruslUrl.origin !== tenruslOrigin) throw new TypeError('Invalid CORS origin');
  }
  for (const tenruslHeader of tenruslConfig.cors.headers) if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(tenruslHeader)) throw new TypeError('Invalid CORS header');
  new Headers(tenruslConfig.customHeaders);
  // The security provider must independently parse CIDRs and trust only verified peers.
  for (const tenruslCidr of tenruslConfig.trustedProxyCidrs ?? []) {
    const tenruslMatch = /^([0-9a-fA-F:.]+)\/(\d{1,3})$/.exec(tenruslCidr);
    if (!tenruslMatch) throw new TypeError('Invalid trusted proxy CIDR');
    const tenruslIpv6 = tenruslMatch[1].includes(':');
    if (Number(tenruslMatch[2]) < 1 || Number(tenruslMatch[2]) > (tenruslIpv6 ? 128 : 32)) throw new TypeError('Invalid trusted proxy prefix');
    if (tenruslIpv6) new URL(`http://[${tenruslMatch[1]}]/`);
    else if (!/^(?:0|[1-9]\d{0,2})(?:\.(?:0|[1-9]\d{0,2})){3}$/.test(tenruslMatch[1]) || tenruslMatch[1].split('.').some(tenruslPart => Number(tenruslPart) > 255)) throw new TypeError('Invalid trusted proxy address');
  }
}
export function tenruslCreateConfig(tenruslCustom: TenRuslConfigOverride = {}, tenruslEnv: TenRuslEnv = {}): TenRuslApiConfig {
  const tenruslConfig = tenruslMergeConfig(tenruslCustom, tenruslEnv);
  tenruslValidateConfig(tenruslConfig);
  return tenruslConfig;
}
export function tenruslLoadConfig(tenruslEnv: TenRuslEnv = typeof process !== 'undefined' ? process.env : {}): TenRuslApiConfig { return tenruslCreateConfig({}, tenruslEnv); }
export function tenruslGetConfigForEnvironment(tenruslEnvironment: 'development' | 'production' | 'edge', tenruslCustom: TenRuslConfigOverride = {}, tenruslEnv: TenRuslEnv = {}): TenRuslApiConfig { return tenruslCreateConfig({ ...tenruslCustom, environment: tenruslEnvironment }, tenruslEnv); }
export function tenruslGetCacheControlHeader(tenruslConfig: TenRuslApiConfig, tenruslKind: TenRuslCacheKind = 'data', tenruslBypass = false): string {
  return tenruslCacheControl({ kind: tenruslKind, enabled: tenruslConfig.cache.enabled, bypass: tenruslBypass, clientTtl: Math.min(tenruslConfig.cache.ttl, 300), edgeTtl: tenruslConfig.cache.ttl });
}
export { TENRUSL_DEFAULT_CONFIG as DEFAULT_CONFIG, TENRUSL_DEFAULT_CONFIG as config, TENRUSL_DEV_CONFIG as DEV_CONFIG, TENRUSL_PROD_CONFIG as PROD_CONFIG, TENRUSL_EDGE_CONFIG as EDGE_CONFIG, tenruslLoadEnvConfig as loadEnvConfig, tenruslMergeConfig as mergeConfig, tenruslValidateConfig as validateConfig, tenruslCreateConfig as createConfig, tenruslLoadConfig as loadConfig, tenruslGetConfigForEnvironment as getConfigForEnvironment, tenruslGetCacheControlHeader as getCacheControlHeader };
