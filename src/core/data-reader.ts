/** TenRusl — provider-relative JSON storage. Provider must be rooted at the configured data version. */
import type { TenRuslApiConfig, TenRuslDataLoadResult, TenRuslFilePathResult, TenRuslStorageProvider, TenRuslSupportedLanguage, TenRuslWilayahLevel, TenRuslWilayahEntity, TenRuslSha256, TenRuslRukunWarga, TenRuslRukunTetangga, TenRuslCoverageStatus, TenRuslOfficialReview, TenRuslOfficialVerification } from './types.ts';
import { TENRUSL_ID_VALIDATION_RULES, tenruslValidateId, tenruslValidateIds, tenruslValidateParentChild, tenruslValidateCacheParam, tenruslIsCanonicalEntity, tenruslNormalizeSearchText, tenruslValidateLocalNumber } from './validator.ts';
import { TenRuslError, TenRuslValidationError, TenRuslNotFoundError } from './errors.ts';
import { TenRuslLRUCache, tenruslAbortCheck, tenruslAwaitSignal, tenruslCacheKey, type TenRuslCacheResult, type TenRuslCacheStatus } from './cache.ts';
import { tenruslRepresentationETag } from './utils/etag.ts';
export { TENRUSL_LEVELS as TENRUSL_REGION_LEVELS } from './types.ts';
import { TENRUSL_LEVELS as TENRUSL_REGION_LEVELS, TENRUSL_SCHEMA_VERSION, TENRUSL_KEMENDAGRI_PATTERNS, tenruslIsOfficialReview, tenruslSameRegionStats } from './types.ts';
const TENRUSL_INDEX_BYTES = 1024 * 1024;
// Bounded metadata budget shared with the release generator and file gate.
// Expanded provenance must not turn a valid immutable candidate into HTTP 503.
export const TENRUSL_META_BYTES = 256 * 1024;
const TENRUSL_DISTRIBUTION_BYTES = 64 * 1024 * 1024;
const TENRUSL_INDEX_ROWS = 10000;
const TENRUSL_IO_TIMEOUT = 10000;
/** Storage schema; optional fields are checked by level at the read boundary. */
export type TenRuslStoredRegion = TenRuslWilayahEntity;
/** Shared search projection and conservative trigram Bloom filter. A negative is definitive;
 * positives still require ranking against the full canonical record. */
const TENRUSL_SEARCH_SIGNATURE_BYTES = 4096;
const TENRUSL_BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
// Exact length and canonical padding for 4096 bytes (one trailing byte).
const TENRUSL_SEARCH_SIGNATURE_PATTERN = /^[A-Za-z0-9+/]{5461}[AQgw]==$/;
const TENRUSL_SEARCH_READ_WINDOW = 4;
export function tenruslFoldSearchText(value: string): string { return tenruslNormalizeSearchText(value); }
export function tenruslSearchFields(row: TenRuslStoredRegion): { names: string[]; codes: string[] } {
  return { names: [row.nama, ...row.nama_singkat_lain].map(tenruslFoldSearchText), codes: [row.id, row.kode_kemendagri, row.kode_kemendagri.replace(/\./g, ''), row.kode_bps ?? '', ...(row.level === 'kelurahan' ? row.kode_pos ?? [] : [])] };
}
function tenruslGramBit(value: string, index: number): number {
  let hash = 2166136261; for (let j = 0; j < 3; j++)hash = Math.imul(hash ^ value.charCodeAt(index + j), 16777619); return (hash >>> 0) % (TENRUSL_SEARCH_SIGNATURE_BYTES * 8);
}
export function tenruslBuildSearchSignature(rows: readonly TenRuslStoredRegion[]): string {
  const bits = new Uint8Array(TENRUSL_SEARCH_SIGNATURE_BYTES);
  for (const row of rows) { const { names, codes } = tenruslSearchFields(row); for (const value of [...names, ...codes]) for (let i = 0; i + 2 < value.length; i++) { const bit = tenruslGramBit(value, i); bits[bit >>> 3] |= 1 << (bit & 7); } }
  return btoa(String.fromCharCode(...bits));
}
export function tenruslMayMatchSearchSignature(signature: string, query: string): boolean {
  const words = tenruslFoldSearchText(query).split(' '); if (!words.some(word => word.length >= 3)) return true;
  if (!TENRUSL_SEARCH_SIGNATURE_PATTERN.test(signature)) throw tenruslUnavailable('Invalid search signature');
  // Read only the Base64 sextets covering the requested Bloom bit. Avoid
  // decoding 4 KiB for every candidate and preserve the exact bit order.
  for (const word of words) for (let i = 0; i + 2 < word.length; i++) {
    const bit = tenruslGramBit(word, i), byte = bit >>> 3, offset = bit & 7;
    const group = Math.floor(byte / 3) * 4, position = byte % 3;
    const left = TENRUSL_BASE64.indexOf(signature[group + position]);
    const right = TENRUSL_BASE64.indexOf(signature[group + position + 1]);
    const value = ((left << (2 + position * 2)) | (right >>> (4 - position * 2))) & 255;
    if (!(value & (1 << offset))) return false;
  }
  return true;
}
interface TenRuslSearchShardEntry { path: string; rows: number; signature: string; }
export interface TenRuslReadOptions {
  signal?: AbortSignal;
  bypass?: boolean;
  language?: TenRuslSupportedLanguage;
  /** HTTP finalizer owns representation ETag; standalone callers retain existing contract. */
  representationEtag?: boolean;
}
export interface TenRuslReadResult<T> extends TenRuslDataLoadResult<T> {
  cache: TenRuslCacheStatus;
  errorCode?: string;
  status?: number;
}
export interface TenRuslDownloadResult extends TenRuslReadResult<ReadableStream<Uint8Array>> {
  contentType?: string;
  filename?: string;
  sha256?: string;
  contentDigest?: string;
  bytes?: number;
}
export interface TenRuslDataMeta {
  version: string;
  stats: Record<TenRuslWilayahLevel | 'total', number>;
  layout: 'parent-index';
  schema_version: number;
  search_shards: { path: string; bytes: number }[];
  search_catalog: { path: string; bytes: number };
  distribution: { path: string; bytes: number; storage: string }[];
  official_verification?: TenRuslOfficialVerification;
  official_review?: TenRuslOfficialReview;
  [tenruslKey: string]: unknown;
}
export type TenRuslParentParams = Record<string, string>;
export type TenRuslDownloadFormat = 'json' | 'csv' | 'ndjson';
function tenruslUnavailable(tenruslMessage = 'Dataset unavailable'): TenRuslError { return new TenRuslError(tenruslMessage, 'SERVICE_UNAVAILABLE'); }
function tenruslObject(tenruslValue: unknown): tenruslValue is Record<string, unknown> { return !!tenruslValue && typeof tenruslValue === 'object' && !Array.isArray(tenruslValue); }
function tenruslSameReview(a: TenRuslOfficialReview, b: TenRuslOfficialReview): boolean {
  return (Object.keys(a) as (keyof TenRuslOfficialReview)[]).every(key => key === 'stats' ? tenruslSameRegionStats(a.stats, b.stats) : a[key] === b[key]);
}
function tenruslQualityMatchesMeta(report: unknown, meta: TenRuslDataMeta): boolean {
  if (!tenruslObject(report) || report.lookup_version !== 1 || !tenruslObject(report.coverage) || !tenruslSameRegionStats(report.stats, meta.stats) || report.official_verification !== (meta.official_verification ?? 'pending')) return false;
  if (meta.official_verification !== 'approved') return !Object.hasOwn(report, 'official_review');
  const proof = meta.official_review;
  if (!proof || !tenruslIsOfficialReview(report.official_review, meta.version, meta.stats) || !tenruslSameReview(proof, report.official_review) || report.canonical_inventory_sha256 !== proof.canonical_inventory_sha256 || !Array.isArray(report.sources) || !report.sources.some(source => tenruslObject(source) && source.id === proof.source_id && source.review_status === 'human_attested_integrity_verified' && tenruslObject(source.scope) && source.scope.kind === 'national' && Array.isArray(source.scope.codes) && source.scope.codes.length === 0)) return false;
  const coverage = report.coverage;
  return TENRUSL_REGION_LEVELS.every(level => { const fields = coverage[level]; if (!tenruslObject(fields) || !tenruslObject(fields.kode_kemendagri)) return false; const code = fields.kode_kemendagri, count = meta.stats[level]; return code.total === count && code.filled === count && code.verified === count && code.unverified === 0 && code.not_available === 0 && code.not_applicable === 0 && code.null === 0 && code.empty_array === 0; });
}
export function tenruslLevelDepth(tenruslLevel: TenRuslWilayahLevel): number {
  const tenruslDepth = TENRUSL_REGION_LEVELS.indexOf(tenruslLevel); if (tenruslDepth < 0)
    throw new TenRuslValidationError('Invalid level', 'level'); return tenruslDepth;
}
function tenruslIdLength(tenruslLevel: TenRuslWilayahLevel): number { return TENRUSL_ID_VALIDATION_RULES[tenruslLevel].maxLength; }
export function tenruslParentParams(tenruslLevel: TenRuslWilayahLevel, tenruslId: string): TenRuslParentParams {
  if (!tenruslValidateId(tenruslId, tenruslLevel).valid)
    throw new TenRuslValidationError('Invalid ID', `${tenruslLevel}_id`);
  return Object.fromEntries(TENRUSL_REGION_LEVELS.slice(0, tenruslLevelDepth(tenruslLevel)).map(tenruslParent => [`${tenruslParent}_id`, tenruslId.slice(0, tenruslIdLength(tenruslParent))]));
}
function tenruslIndexPath(tenruslLevel: TenRuslWilayahLevel, tenruslParams: TenRuslParentParams): string {
  const tenruslParents = TENRUSL_REGION_LEVELS.slice(0, tenruslLevelDepth(tenruslLevel));
  if (!tenruslValidateIds(tenruslParams).valid || Object.keys(tenruslParams).some(tenruslKey => !tenruslParents.some(tenruslParent => `${tenruslParent}_id` === tenruslKey)))
    throw new TenRuslValidationError('Invalid parent parameters');
  const tenruslIds = tenruslParents.map((tenruslParent, tenruslIndex) => {
    const tenruslId = tenruslParams[`${tenruslParent}_id`]; if (!tenruslValidateId(tenruslId, tenruslParent).valid || (tenruslIndex > 0 && !tenruslValidateParentChild(tenruslId, tenruslParent, tenruslParams[`${tenruslParents[tenruslIndex - 1]}_id`], tenruslParents[tenruslIndex - 1]).valid))
      throw new TenRuslValidationError('Invalid parent ID', `${tenruslParent}_id`); return tenruslId;
  });
  return [tenruslLevel, ...tenruslIds, 'index.json'].join('/');
}
/** These compatibility helpers resolve a relative key, not an existence check or a local path. */
export function tenruslResolveWilayahListPath(_tenruslConfig: TenRuslApiConfig, tenruslLevel: TenRuslWilayahLevel, tenruslParams: TenRuslParentParams): TenRuslFilePathResult {
  try {
    return { found: true, path: tenruslIndexPath(tenruslLevel, tenruslParams) };
  }
  catch {
    return { found: false, error: 'Invalid region parameters' };
  }
}
export function tenruslResolveWilayahDetailPath(tenruslConfig: TenRuslApiConfig, tenruslLevel: TenRuslWilayahLevel, tenruslId: string): TenRuslFilePathResult {
  try {
    return tenruslResolveWilayahListPath(tenruslConfig, tenruslLevel, tenruslParentParams(tenruslLevel, tenruslId));
  }
  catch {
    return { found: false, error: 'Invalid region ID' };
  }
}
/** Runtime schema validation; provenance and whole-dataset cross-checks belong to the release gate. */
export function tenruslValidateStoredRegion(tenruslValue: unknown, tenruslExpectedLevel?: TenRuslWilayahLevel, tenruslExpectedParents?: TenRuslParentParams): TenRuslStoredRegion {
  if (!tenruslIsCanonicalEntity(tenruslValue) || (tenruslExpectedLevel !== undefined && tenruslValue.level !== tenruslExpectedLevel)) throw tenruslUnavailable('Invalid canonical region');
  // The canonical guard already validates every ancestor ID. Only construct
  // a second parent map when the caller supplies an external constraint.
  if (tenruslExpectedParents) {
    const parents = tenruslParentParams(tenruslValue.level, tenruslValue.id);
    for (const [key, value] of Object.entries(tenruslExpectedParents)) if (parents[key] !== value) throw tenruslUnavailable('Invalid region hierarchy');
  }
  return tenruslValue;
}
export function tenruslCombinedSignal(tenruslSignal: AbortSignal | undefined, tenruslTimeout: number): AbortSignal { const tenruslDeadline = AbortSignal.timeout(tenruslTimeout); return tenruslSignal ? AbortSignal.any([tenruslSignal, tenruslDeadline]) : tenruslDeadline; }
async function tenruslOpen(tenruslStorage: TenRuslStorageProvider, tenruslKey: string, tenruslSignal?: AbortSignal): Promise<ReadableStream<Uint8Array>> {
  tenruslAbortCheck(tenruslSignal);
  if (!tenruslStorage.open)
    throw tenruslUnavailable('Streaming storage provider required');
  const tenruslTask = tenruslStorage.open(tenruslKey, tenruslSignal).then(tenruslStream => {
    if (tenruslSignal?.aborted && tenruslStream) {
      void tenruslStream.cancel().catch(() => { });
      tenruslAbortCheck(tenruslSignal);
    } return tenruslStream;
  });
  const tenruslStream = await tenruslAwaitSignal(tenruslTask, tenruslSignal);
  if (!tenruslStream)
    throw new TenRuslNotFoundError('Dataset object not found');
  return tenruslStream;
}
/** Backpressure and cancellation are preserved; provider must honor AbortSignal and emit chunks of at most 1 MiB. */
export async function* tenruslStreamChunks(tenruslStream: ReadableStream<Uint8Array>, tenruslMaxBytes: number, tenruslSignal?: AbortSignal): AsyncGenerator<Uint8Array> {
  const tenruslReader = tenruslStream.getReader();
  let tenruslBytes = 0;
  let tenruslDone = false;
  try {
    while (true) {
      tenruslAbortCheck(tenruslSignal);
      const tenruslChunk = await tenruslAwaitSignal(tenruslReader.read(), tenruslSignal);
      if (tenruslChunk.done) {
        tenruslDone = true;
        break;
      }
      if (!(tenruslChunk.value instanceof Uint8Array) || tenruslChunk.value.byteLength > 1024 * 1024)
        throw tenruslUnavailable('Invalid or oversized storage chunk');
      tenruslBytes += tenruslChunk.value.byteLength;
      if (tenruslBytes > tenruslMaxBytes)
        throw tenruslUnavailable('Dataset byte budget exceeded');
      yield tenruslChunk.value;
    }
  }
  finally {
    if (!tenruslDone)
      void tenruslReader.cancel().catch(() => { });
    tenruslReader.releaseLock();
  }
}
const TENRUSL_SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
function tenruslHex(bytes: Uint8Array): string { return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join(''); }
function tenruslRotate(v: number, n: number): number { return (v >>> n) | (v << (32 - n)); }
/** FIPS 180-4 portable incremental fallback for runtimes without a native streaming hash.
 * Used only for bounded download preflight; no custom cryptographic protocol. */
export function tenruslCreatePortableSha256(): TenRuslSha256 {
  const state = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const block = new Uint8Array(64), w = new Uint32Array(64); let used = 0, total = 0, finished = false;
  function compress(bytes: Uint8Array, offset: number): void {
    for (let i = 0; i < 16; i++) { const j = offset + i * 4; w[i] = (bytes[j] << 24) | (bytes[j + 1] << 16) | (bytes[j + 2] << 8) | bytes[j + 3]; }
    for (let i = 16; i < 64; i++) { const a = w[i - 15], b = w[i - 2]; w[i] = (w[i - 16] + (tenruslRotate(a, 7) ^ tenruslRotate(a, 18) ^ (a >>> 3)) + w[i - 7] + (tenruslRotate(b, 17) ^ tenruslRotate(b, 19) ^ (b >>> 10))) >>> 0; }
    let [a, b, c, d, e, f, g, h] = state;
    for (let i = 0; i < 64; i++) { const t1 = (h + (tenruslRotate(e, 6) ^ tenruslRotate(e, 11) ^ tenruslRotate(e, 25)) + ((e & f) ^ (~e & g)) + TENRUSL_SHA256_K[i] + w[i]) >>> 0; const t2 = ((tenruslRotate(a, 2) ^ tenruslRotate(a, 13) ^ tenruslRotate(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0; h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0; }
    const next = [a, b, c, d, e, f, g, h]; for (let i = 0; i < 8; i++)state[i] = (state[i] + next[i]) >>> 0;
  }
  return { update(bytes) { if (finished) throw new Error('Hash finalized'); total += bytes.length; if (total > 128 * 1024 * 1024) throw tenruslUnavailable('Hash budget exceeded'); let offset = 0; if (used) { const n = Math.min(64 - used, bytes.length); block.set(bytes.subarray(0, n), used); used += n; offset = n; if (used === 64) { compress(block, 0); used = 0; } } while (offset + 64 <= bytes.length) { compress(bytes, offset); offset += 64; } if (offset < bytes.length) { block.set(bytes.subarray(offset), 0); used = bytes.length - offset; } }, finish() { if (finished) throw new Error('Hash finalized'); finished = true; block[used++] = 0x80; block.fill(0, used); if (used > 56) { compress(block, 0); block.fill(0); } const view = new DataView(block.buffer); view.setUint32(56, Math.floor(total / 0x20000000)); view.setUint32(60, (total * 8) >>> 0); compress(block, 0); return Array.from(state, v => v.toString(16).padStart(8, '0')).join(''); } };
}
async function tenruslSha256(bytes: Uint8Array): Promise<string> { return tenruslHex(new Uint8Array(await crypto.subtle.digest('SHA-256', new Uint8Array(bytes)))); }
const TENRUSL_DOWNLOAD_BLOCK = 256 * 1024;
const TENRUSL_DOWNLOAD_MAX = 128 * 1024 * 1024;
/** Fixed-size blocks independent of provider chunk boundaries. Copies only one block at a time. */
async function* tenruslDownloadBlocks(stream: ReadableStream<Uint8Array>, size: number, signal: AbortSignal): AsyncGenerator<Uint8Array> {
  let block = new Uint8Array(Math.min(TENRUSL_DOWNLOAD_BLOCK, size)), used = 0, received = 0;
  for await (const chunk of tenruslStreamChunks(stream, size, signal)) {
    received += chunk.length; let offset = 0;
    while (offset < chunk.length) { const n = Math.min(block.length - used, chunk.length - offset); block.set(chunk.subarray(offset, offset + n), used); used += n; offset += n; if (used === block.length) { yield block; block = new Uint8Array(TENRUSL_DOWNLOAD_BLOCK); used = 0; } }
  }
  if (received !== size) throw tenruslUnavailable('Download size mismatch');
  if (used) yield block.slice(0, used);
}
async function tenruslReadJson(tenruslStorage: TenRuslStorageProvider, tenruslKey: string, tenruslMaxBytes: number, tenruslSignal?: AbortSignal, digest?: string): Promise<unknown> {
  const tenruslDeadline = tenruslCombinedSignal(tenruslSignal, TENRUSL_IO_TIMEOUT);
  let bytes: Uint8Array;
  if (tenruslStorage.open) {
    const chunks: Uint8Array[] = []; let size = 0;
    for await (const chunk of tenruslStreamChunks(await tenruslOpen(tenruslStorage, tenruslKey, tenruslDeadline), tenruslMaxBytes, tenruslDeadline)) { chunks.push(chunk.slice()); size += chunk.length; }
    bytes = new Uint8Array(size); let offset = 0; for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  } else {
    const object = await tenruslAwaitSignal(tenruslStorage.read(tenruslKey, tenruslDeadline), tenruslDeadline);
    if (!object) throw new TenRuslNotFoundError('Dataset object not found');
    if (!(object.bytes instanceof Uint8Array) || object.bytes.length > tenruslMaxBytes) throw tenruslUnavailable('Dataset byte budget exceeded');
    bytes = object.bytes.slice();
  }
  tenruslAbortCheck(tenruslDeadline);
  if (digest && await tenruslSha256(bytes) !== digest) throw tenruslUnavailable('Release checksum mismatch');
  tenruslAbortCheck(tenruslDeadline);
  const tenruslText = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
  try {
    return JSON.parse(tenruslText) as unknown;
  }
  catch {
    throw tenruslUnavailable('Invalid JSON dataset');
  }
}
function tenruslFailure<T>(tenruslError: unknown, tenruslOptions: TenRuslReadOptions): TenRuslReadResult<T> { tenruslAbortCheck(tenruslOptions.signal); const tenruslCode = tenruslError instanceof TenRuslError ? tenruslError.code : 'SERVICE_UNAVAILABLE'; const tenruslStatus = tenruslError instanceof TenRuslError ? tenruslError.statusCode : 503; return { success: false, error: tenruslStatus === 404 ? 'Region or dataset object not found' : tenruslStatus === 400 ? 'Invalid parameters' : 'Dataset unavailable', errorCode: tenruslCode, status: tenruslStatus, cache: 'BYPASS' }; }
function tenruslDownloadKey(tenruslFormat: TenRuslDownloadFormat): string {
  if (!['json', 'csv', 'ndjson'].includes(tenruslFormat))
    throw new TenRuslValidationError('Invalid download format', 'format'); return `download/all.${tenruslFormat === 'json' ? 'min.json' : tenruslFormat}`;
}
export class TenRuslDataReader {
  private readonly tenruslConfig: TenRuslApiConfig;
  private readonly tenruslStorage: TenRuslStorageProvider;
  private readonly tenruslCache: TenRuslLRUCache<unknown>;
  private readonly tenruslCatalogCache: TenRuslLRUCache<Record<string, string>>;
  private pinnedCatalog?: Record<string, string>;
  private catalogGeneration = 0;
  private activeDownloads = 0;
  constructor(tenruslConfig: TenRuslApiConfig, tenruslStorage: TenRuslStorageProvider) {
    if (!tenruslStorage || typeof tenruslStorage.read !== 'function' || typeof tenruslStorage.exists !== 'function')
      throw new TypeError('TenRusl storage provider is required');
    this.tenruslConfig = structuredClone(tenruslConfig);
    this.tenruslStorage = tenruslStorage;
    this.tenruslCache = new TenRuslLRUCache(tenruslConfig.cache);
    this.tenruslCatalogCache = new TenRuslLRUCache({ ...tenruslConfig.cache, maxSize: 1, maxBytes: 16 * 1024 * 1024, maxInflight: 4 });
    if (['production', 'edge'].includes(tenruslConfig.environment ?? '') && !/^[a-f0-9]{64}$/.test(tenruslConfig.releaseChecksumSha256 ?? '')) throw new TypeError('Approved release checksum required');
  }
  get dataVersion(): string { return this.tenruslConfig.dataVersion; }
  get maxQueryLength(): number { return this.tenruslConfig.maxQueryLength; }
  get maxSearchResults(): number { return this.tenruslConfig.maxSearchResults; }
  getCache(): TenRuslLRUCache<unknown> { return this.tenruslCache; }
  getCacheStats() { return this.tenruslCache.getStats(); }
  clearCache(): void { this.tenruslCache.clear(); this.tenruslCatalogCache.clear(); this.pinnedCatalog = undefined; this.catalogGeneration++; }
  /** Internal namespaces are selected by callers, never from untrusted path strings. */
  async tenruslMemoize<T>(tenruslNamespace: string, tenruslParams: Record<string, string>, tenruslLoader: (tenruslSignal: AbortSignal) => Promise<T>, tenruslOptions: TenRuslReadOptions = {}): Promise<TenRuslCacheResult<T>> {
    const tenruslKey = tenruslCacheKey(tenruslNamespace, tenruslParams, {}, { version: `${this.dataVersion}:${this.tenruslConfig.releaseChecksumSha256 ?? 'unpinned'}`, representation: 'json', language: tenruslOptions.language ?? 'neutral' });
    const tenruslResult = await this.tenruslCache.getOrLoad(tenruslKey, tenruslLoader, tenruslOptions);
    return tenruslResult as TenRuslCacheResult<T>;
  }
  private async readChecksums(options: TenRuslReadOptions = {}): Promise<Record<string, string>> {
    tenruslAbortCheck(options.signal);
    const pin = this.tenruslConfig.releaseChecksumSha256;
    if (pin && this.tenruslConfig.cache.enabled && !options.bypass && this.pinnedCatalog) return this.pinnedCatalog;
    const generation = this.catalogGeneration;
    const result = await this.tenruslCatalogCache.getOrLoad(`${this.dataVersion}:${pin ?? 'unpinned'}`, async signal => {
      const value = await tenruslReadJson(this.tenruslStorage, 'checksum.json', 16 * 1024 * 1024, signal, pin);
      if (!tenruslObject(value) || Object.keys(value).length > 20000 || !Object.values(value).every(hash => typeof hash === 'string' && /^[a-f0-9]{64}$/.test(hash))) throw tenruslUnavailable('Invalid release checksums');
      // A valid pin from a different release must not relabel list/detail data.
      if (pin) {
        if (!Object.hasOwn(value, 'meta.json')) throw tenruslUnavailable('Missing release metadata checksum');
        const meta = await tenruslReadJson(this.tenruslStorage, 'meta.json', TENRUSL_META_BYTES, signal, value['meta.json'] as string);
        if (!tenruslObject(meta) || meta.version !== this.dataVersion || meta.schema_version !== TENRUSL_SCHEMA_VERSION || meta.layout !== 'parent-index') throw tenruslUnavailable('Release version or schema mismatch');
      }
      return value as Record<string, string>;
    }, { signal: options.signal, bypass: options.bypass });
    if (pin && this.tenruslConfig.cache.enabled && !options.bypass && generation === this.catalogGeneration) this.pinnedCatalog = Object.freeze(result.data);
    return result.data;
  }
  private async readVerified(key: string, maxBytes: number, signal?: AbortSignal, bypass = false): Promise<unknown> {
    let checksums: Record<string, string>;
    try { checksums = await this.readChecksums({ signal, bypass }); } catch (error) { tenruslAbortCheck(signal); throw tenruslUnavailable('Release checksum catalog unavailable'); }
    if (!Object.hasOwn(checksums, key)) throw new TenRuslNotFoundError('Dataset object not in inventory');
    try { return await tenruslReadJson(this.tenruslStorage, key, maxBytes, signal, checksums[key]); }
    catch (error) { tenruslAbortCheck(signal); if (error instanceof TenRuslNotFoundError) throw tenruslUnavailable('Missing checksummed release object'); throw error; }
  }
  private async tenruslReadIndex(tenruslLevel: TenRuslWilayahLevel, tenruslParams: TenRuslParentParams, tenruslOptions: TenRuslReadOptions): Promise<TenRuslCacheResult<TenRuslStoredRegion[]>> {
    const tenruslKey = tenruslIndexPath(tenruslLevel, tenruslParams);
    return this.tenruslMemoize('index', { key: tenruslKey }, async (tenruslSignal) => {
      let tenruslRows: unknown;
      try { tenruslRows = await this.readVerified(tenruslKey, TENRUSL_INDEX_BYTES, tenruslSignal, tenruslOptions.bypass); }
      catch (error) {
        if (error instanceof TenRuslNotFoundError) {
          const depth = tenruslLevelDepth(tenruslLevel);
          if (depth) { const parentLevel = TENRUSL_REGION_LEVELS[depth - 1], id = tenruslParams[`${parentLevel}_id`]; const parent = await this.readWilayahDetail(parentLevel, id, { signal: tenruslSignal, bypass: tenruslOptions.bypass }); if (parent.status === 404) throw error; }
          throw tenruslUnavailable('Missing release shard');
        } throw error;
      }
      if (!Array.isArray(tenruslRows) || tenruslRows.length === 0 || tenruslRows.length > TENRUSL_INDEX_ROWS)
        throw tenruslUnavailable('Invalid index schema');
      const tenruslIds = new Set<string>();
      return tenruslRows.map(tenruslValue => {
        const tenruslRow = tenruslValidateStoredRegion(tenruslValue, tenruslLevel, tenruslParams); if (tenruslIds.has(tenruslRow.id))
          throw tenruslUnavailable('Duplicate index ID'); tenruslIds.add(tenruslRow.id); return tenruslRow;
      });
    }, { ...tenruslOptions, language: undefined }); // raw data is language-neutral; localized response ETag is separate.
  }
  private async tenruslSuccess<T>(tenruslData: T, tenruslStatus: TenRuslCacheStatus, tenruslOptions: TenRuslReadOptions): Promise<TenRuslReadResult<T>> { const tenruslEtag = tenruslOptions.representationEtag === false ? undefined : await tenruslRepresentationETag(JSON.stringify(tenruslData), tenruslOptions.language ?? '', 'application/json'); tenruslAbortCheck(tenruslOptions.signal); return { success: true, data: tenruslData, cache: tenruslStatus, etag: tenruslEtag }; }
  async readWilayahList(tenruslLevel: TenRuslWilayahLevel, tenruslParams: TenRuslParentParams, tenruslQuery: Record<string, string> = {}, tenruslOptions: TenRuslReadOptions = {}): Promise<TenRuslReadResult<TenRuslStoredRegion[]>> {
    try {
      if (!tenruslValidateCacheParam(tenruslQuery.cache).valid)
        throw new TenRuslValidationError('Invalid cache flag', 'cache');
      const tenruslEffective = { ...tenruslOptions, bypass: tenruslOptions.bypass || ['false', '0'].includes(tenruslQuery.cache?.toLowerCase() ?? '') || ['true', '1'].includes(tenruslQuery['no-cache']?.toLowerCase() ?? '') };
      const tenruslResult = await this.tenruslReadIndex(tenruslLevel, tenruslParams, tenruslEffective);
      return await this.tenruslSuccess(tenruslResult.data, tenruslResult.cache, tenruslOptions);
    }
    catch (tenruslError) {
      return tenruslFailure(tenruslError, tenruslOptions);
    }
  }
  async readWilayahDetail(tenruslLevel: TenRuslWilayahLevel, tenruslId: string, tenruslOptions: TenRuslReadOptions = {}): Promise<TenRuslReadResult<TenRuslStoredRegion>> {
    try {
      const tenruslResult = await this.tenruslReadIndex(tenruslLevel, tenruslParentParams(tenruslLevel, tenruslId), tenruslOptions);
      const tenruslRow = tenruslResult.data.find(tenruslItem => tenruslItem.id === tenruslId);
      if (!tenruslRow)
        return { success: false, error: 'Region not found', errorCode: 'NOT_FOUND', status: 404, cache: tenruslResult.cache };
      return await this.tenruslSuccess(tenruslRow, tenruslResult.cache, tenruslOptions);
    }
    catch (tenruslError) {
      return tenruslFailure(tenruslError, tenruslOptions);
    }
  }
  async readMeta(tenruslOptions: TenRuslReadOptions = {}): Promise<TenRuslReadResult<TenRuslDataMeta>> {
    try {
      const tenruslResult = await this.tenruslMemoize('meta', {}, async (tenruslSignal) => {
        const tenruslMeta = await this.readVerified('meta.json', TENRUSL_META_BYTES, tenruslSignal, tenruslOptions.bypass); if (!tenruslObject(tenruslMeta) || tenruslMeta.version !== this.dataVersion || !tenruslObject(tenruslMeta.stats))
          throw tenruslUnavailable('Invalid metadata version or schema'); let tenruslTotal = 0; for (const tenruslLevel of TENRUSL_REGION_LEVELS) {
            const tenruslCount = tenruslMeta.stats[tenruslLevel];
            if (typeof tenruslCount !== 'number' || !Number.isSafeInteger(tenruslCount) || tenruslCount < 0)
              throw tenruslUnavailable('Invalid metadata count');
            tenruslTotal += tenruslCount;
          } if (tenruslMeta.stats.total !== tenruslTotal || !Number.isSafeInteger(tenruslTotal) || tenruslMeta.layout !== 'parent-index' || tenruslMeta.schema_version !== TENRUSL_SCHEMA_VERSION || !Array.isArray(tenruslMeta.search_shards) || !Array.isArray(tenruslMeta.distribution) || !tenruslObject(tenruslMeta.search_catalog) || tenruslMeta.search_catalog.path !== 'search/catalog.json' || !Number.isSafeInteger(tenruslMeta.search_catalog.bytes) || Number(tenruslMeta.search_catalog.bytes) < 1 || Number(tenruslMeta.search_catalog.bytes) > 2 * 1024 * 1024)
          throw tenruslUnavailable('Invalid metadata contract'); if (!tenruslMeta.search_shards.length || tenruslMeta.search_shards.length > 2000 || new Set(tenruslMeta.distribution.map(entry => tenruslObject(entry) ? entry.path : null)).size !== tenruslMeta.distribution.length || !tenruslMeta.distribution.every(entry => tenruslObject(entry) && typeof entry.path === 'string' && Number.isSafeInteger(entry.bytes) && Number(entry.bytes) > 0)) throw tenruslUnavailable('Invalid release inventory');
        const state = tenruslMeta.official_verification;
        if (state !== undefined && state !== 'pending' && state !== 'approved') throw tenruslUnavailable('Invalid official verification state');
        if (state === 'approved') {
          if (!this.tenruslConfig.releaseChecksumSha256 || tenruslMeta.lookup_version !== 1 || !tenruslIsOfficialReview(tenruslMeta.official_review, this.dataVersion, tenruslMeta.stats)) throw tenruslUnavailable('Invalid official review evidence');
          const proof = tenruslMeta.official_review;
          if (!Array.isArray(tenruslMeta.provenance) || !tenruslMeta.provenance.some(source => tenruslObject(source) && source.id === proof.source_id && source.review_status === 'human_attested_integrity_verified' && tenruslObject(source.scope) && source.scope.kind === 'national' && Array.isArray(source.scope.codes) && source.scope.codes.length === 0)) throw tenruslUnavailable('Official review provenance mismatch');
          // An approved metadata response must not contradict its checksummed coverage artifact.
          const coverage = await this.readVerified('lookup/coverage.json', 500 * 1024, tenruslSignal, tenruslOptions.bypass);
          if (!tenruslQualityMatchesMeta(coverage, tenruslMeta as unknown as TenRuslDataMeta)) throw tenruslUnavailable('Official review coverage mismatch');
        } else if (Object.hasOwn(tenruslMeta, 'official_review')) throw tenruslUnavailable('Unexpected official review evidence');
        return tenruslMeta as unknown as TenRuslDataMeta;
      }, { ...tenruslOptions, language: undefined });
      return await this.tenruslSuccess(tenruslResult.data, tenruslResult.cache, tenruslOptions);
    }
    catch (tenruslError) {
      return tenruslFailure(tenruslError instanceof TenRuslNotFoundError ? tenruslUnavailable('Metadata unavailable') : tenruslError, tenruslOptions);
    }
  }
  /** Lookup extension is opt-in by immutable release pin. Missing extension is 503, not an empty national dataset. */
  private async readLookup(key: string, options: TenRuslReadOptions = {}, optional = false): Promise<unknown> {
    if (!this.tenruslConfig.releaseChecksumSha256) throw tenruslUnavailable('Approved release pin required');
    const meta = await this.readMeta({ ...options, representationEtag: false });
    if (!meta.success || meta.data?.lookup_version !== 1) throw tenruslUnavailable('Lookup extension unavailable');
    const catalog = await this.readChecksums(options);
    if (!Object.hasOwn(catalog, key)) { if (optional) return []; throw tenruslUnavailable('Required lookup artifact unavailable'); }
    try { return await this.readVerified(key, 500 * 1024, options.signal, options.bypass); } catch (error) { tenruslAbortCheck(options.signal); throw tenruslUnavailable('Lookup artifact unavailable'); }
  }
  private async lookupResult<T>(namespace: string, params: Record<string, string>, load: (signal: AbortSignal) => Promise<T>, options: TenRuslReadOptions): Promise<TenRuslReadResult<T>> {
    try { const result = await this.tenruslMemoize(namespace, params, signal => load(tenruslCombinedSignal(signal, TENRUSL_IO_TIMEOUT)), options); return await this.tenruslSuccess(result.data, result.cache, options); }
    catch (error) { return tenruslFailure(error, options); }
  }
  async readOfficialLookup(code: string, options: TenRuslReadOptions = {}): Promise<TenRuslReadResult<unknown>> {
    return this.lookupResult('official-lookup', { code }, async signal => {
      const level = TENRUSL_REGION_LEVELS.find(item => TENRUSL_KEMENDAGRI_PATTERNS[item].test(code));
      if (!level) throw new TenRuslValidationError('Invalid official code', 'kode_kemendagri');
      const bucket = code.replace(/\./g, '').slice(0, 4), rows = await this.readLookup(`lookup/official/${bucket}.json`, { ...options, signal }, true);
      if (!Array.isArray(rows) || rows.length > 10000) throw tenruslUnavailable('Invalid official lookup');
      const seen = new Set<string>();
      for (const row of rows) { if (!tenruslObject(row) || typeof row.code !== 'string' || typeof row.id !== 'string' || !TENRUSL_REGION_LEVELS.includes(row.level as TenRuslWilayahLevel) || !TENRUSL_KEMENDAGRI_PATTERNS[row.level as TenRuslWilayahLevel].test(row.code) || !tenruslValidateId(row.id, row.level as TenRuslWilayahLevel).valid || row.code.replace(/\./g, '').slice(0, 4) !== bucket || seen.has(row.code)) throw tenruslUnavailable('Invalid official lookup row'); seen.add(row.code); }
      const match = rows.find(row => row.code === code); if (!match) throw new TenRuslNotFoundError('Code not present in snapshot');
      const detail = await this.readWilayahDetail(level, match.id, { ...options, signal, representationEtag: false });
      if (!detail.success || detail.data?.kode_kemendagri !== code) throw tenruslUnavailable('Lookup identity mismatch');
      const meta = await this.readMeta({ ...options, signal, representationEtag: false });
      if (!meta.success) throw tenruslUnavailable('Metadata unavailable');
      return { status: meta.data?.official_verification === 'approved' ? 'verified' : 'unverified', scope: 'canonical_snapshot', region: detail.data };
    }, options);
  }
  async readPostalLookup(code: string, options: TenRuslReadOptions = {}): Promise<TenRuslReadResult<unknown>> {
    return this.lookupResult('postal-lookup', { code }, async signal => {
      if (!/^[0-9]{5}$/.test(code)) throw new TenRuslValidationError('Invalid postal code', 'kode_pos');
      const prefix = code.slice(0, 3), rows = await this.readLookup(`lookup/postal/${prefix}.json`, { ...options, signal }, true);
      if (!Array.isArray(rows) || rows.length > 10000) throw tenruslUnavailable('Invalid postal index');
      const seen = new Set<string>();
      for (const row of rows) { if (!tenruslObject(row) || typeof row.code !== 'string' || !/^\d{5}$/.test(row.code) || !row.code.startsWith(prefix) || typeof row.id !== 'string' || !tenruslValidateId(row.id, 'kelurahan').valid || typeof row.source_id !== 'string' || !/^official-[a-f0-9]{64}$/.test(row.source_id) || seen.has(`${row.code}:${row.id}`)) throw tenruslUnavailable('Invalid postal index row'); seen.add(`${row.code}:${row.id}`); }
      const matches = rows.filter(row => row.code === code).map(row => ({ kelurahan_id: row.id, source_id: row.source_id, status: 'verified' }));
      return { kode_pos: code, scope: 'reviewed_field_attestations_only', coverage: 'partial_or_unknown', total: matches.length, matches };
    }, options);
  }
  async readLocalUnits(kind: 'rw' | 'rt', id: string, detail: boolean, options: TenRuslReadOptions = {}): Promise<TenRuslReadResult<unknown>> {
    return this.lookupResult('local-units', { kind, id, detail: String(detail) }, async signal => {
      const parts = id.split(':'), village = parts[0];
      const expected = kind === 'rw' ? (detail ? 3 : 1) : (detail ? 5 : 3);
      if (parts.length !== expected || !tenruslValidateId(village, 'kelurahan').valid || (expected >= 3 && (parts[1] !== 'rw' || !tenruslValidateLocalNumber(parts[2]))) || (expected === 5 && (parts[3] !== 'rt' || !tenruslValidateLocalNumber(parts[4])))) throw new TenRuslValidationError('Invalid local unit ID', 'id');
      const scoped = { ...options, signal, representationEtag: false };
      const region = await this.readWilayahDetail('kelurahan', village, scoped);
      if (!region.success) { if (region.status === 404) throw new TenRuslNotFoundError('Village not found'); throw tenruslUnavailable(); }
      if (region.data?.level !== 'kelurahan') throw tenruslUnavailable('Invalid local parent');
      const rows = await this.readLookup(`lookup/local/${village.slice(0, 12)}.json`, scoped, true);
      if (!Array.isArray(rows) || rows.length > 10000) throw tenruslUnavailable('Invalid local index');
      const seen = new Set<string>();
      for (const row of rows) { if (!tenruslObject(row) || typeof row.id !== 'string' || !tenruslValidateId(row.id, 'kelurahan').valid || !row.id.startsWith(village.slice(0, 12)) || !['verified', 'not_applicable'].includes(String(row.status)) || typeof row.source_id !== 'string' || !/^official-[a-f0-9]{64}$/.test(row.source_id) || seen.has(row.id)) throw tenruslUnavailable('Invalid local index row'); seen.add(row.id); }
      const proof = rows.find(row => row.id === village); const units = region.data.rukun_warga;
      const status: TenRuslCoverageStatus = proof?.status ?? (units === null ? 'not_available' : 'unverified');
      if (proof && ((status === 'not_applicable') !== (units === null))) throw tenruslUnavailable('Local proof mismatch');
      const result = (value: TenRuslRukunWarga[] | TenRuslRukunWarga | TenRuslRukunTetangga[] | TenRuslRukunTetangga | null, coverage: TenRuslCoverageStatus) => ({ status: coverage, source_id: proof?.source_id ?? null, items: value });
      if (status !== 'verified' || units === null) { if (detail || kind === 'rt') { if (status === 'not_applicable') throw new TenRuslNotFoundError('Local units not applicable'); throw tenruslUnavailable('Local coverage unavailable'); } return result(null, status); }
      if (kind === 'rw' && !detail) return result(units, status);
      const rw = units.find(item => item.id === parts.slice(0, 3).join(':'));
      if (!rw) throw new TenRuslNotFoundError('Local unit not found in reviewed data');
      if (kind === 'rw') return result(rw, status);
      if (rw.rukun_tetangga === null) { if (detail) throw tenruslUnavailable('RT coverage unavailable'); return result(null, 'not_available'); }
      if (!detail) return result(rw.rukun_tetangga, status);
      const rt = rw.rukun_tetangga.find(item => item.id === id); if (!rt) throw new TenRuslNotFoundError('Local unit not found in reviewed data'); return result(rt, status);
    }, options);
  }
  async readDataQuality(options: TenRuslReadOptions = {}): Promise<TenRuslReadResult<unknown>> {
    return this.lookupResult('data-quality', {}, async signal => {
      const scoped = { ...options, signal, representationEtag: false };
      const report = await this.readLookup('lookup/coverage.json', scoped), meta = await this.readMeta(scoped);
      if (!meta.success || !meta.data || !tenruslQualityMatchesMeta(report, meta.data)) throw tenruslUnavailable('Invalid or inconsistent coverage artifact');
      return report;
    }, options);
  }
  async readOpenApi(options: TenRuslReadOptions = {}): Promise<TenRuslReadResult<unknown>> {
    return this.lookupResult('openapi', {}, async signal => { const spec = await this.readLookup('lookup/openapi.json', { ...options, signal }); if (!tenruslObject(spec) || spec.openapi !== '3.1.0' || !tenruslObject(spec.paths)) throw tenruslUnavailable('Invalid OpenAPI artifact'); return spec; }, options);
  }
  /** Distribution-only, never used by readiness or normal list/detail. */
  async readDistribution(tenruslFile: 'manifest.json' | 'tree.json', tenruslOptions: TenRuslReadOptions = {}): Promise<TenRuslReadResult<unknown>> {
    try {
      if (!['manifest.json', 'tree.json'].includes(tenruslFile))
        throw new TenRuslValidationError('Invalid distribution file');
      const tenruslResult = await this.tenruslMemoize('distribution', { file: tenruslFile }, tenruslSignal => this.readVerified(tenruslFile, TENRUSL_DISTRIBUTION_BYTES, tenruslSignal, tenruslOptions.bypass), { ...tenruslOptions, bypass: true });
      return { success: true, data: tenruslResult.data, cache: 'BYPASS' };
    }
    catch (tenruslError) {
      return tenruslFailure(tenruslError, tenruslOptions);
    }
  }
  async checkDataHealth(tenruslSignal?: AbortSignal): Promise<{
    healthy: boolean;
    checks: Record<string, {
      status: 'ok' | 'error';
      message?: string;
    }>;
  }> {
    const tenruslChecks: Record<string, {
      status: 'ok' | 'error';
      message?: string;
    }> = {};
    const tenruslDeadline = tenruslCombinedSignal(tenruslSignal, TENRUSL_IO_TIMEOUT);
    const [tenruslMeta, tenruslIndex] = await Promise.all([this.readMeta({ bypass: true, signal: tenruslDeadline, representationEtag: false }), this.readWilayahList('provinsi', {}, {}, { bypass: true, signal: tenruslDeadline, representationEtag: false })]).catch(tenruslError => {
      tenruslAbortCheck(tenruslSignal); if (tenruslDeadline.aborted)
        return [{ success: false, data: undefined }, { success: false, data: undefined }] as const; throw tenruslError;
    });
    tenruslChecks.release_anchor = { status: tenruslMeta.success ? 'ok' : 'error', message: this.tenruslConfig.releaseChecksumSha256 ? 'Pinned checksum catalog; readiness is sampled' : 'Unpinned development/test catalog; not production approval' };
    tenruslChecks.meta = { status: tenruslMeta.success ? 'ok' : 'error' };
    tenruslChecks.provinsi_index = { status: tenruslIndex.success && tenruslIndex.data?.length === tenruslMeta.data?.stats.provinsi ? 'ok' : 'error' };
    try {
      const manifest = await this.readDistribution('manifest.json', { signal: tenruslDeadline, bypass: true });
      const valid = manifest.success && tenruslObject(manifest.data) && manifest.data.version === this.dataVersion && manifest.data.schema_version === TENRUSL_SCHEMA_VERSION && tenruslSameRegionStats(manifest.data.stats, tenruslMeta.data?.stats)
        && (tenruslMeta.data?.official_verification === 'approved' ? manifest.data.official_verification === 'approved' && !!tenruslMeta.data.official_review && tenruslIsOfficialReview(manifest.data.official_review, this.dataVersion, tenruslMeta.data.stats) && tenruslSameReview(tenruslMeta.data.official_review, manifest.data.official_review) : !Object.hasOwn(manifest.data, 'official_review') && (manifest.data.official_verification === undefined || manifest.data.official_verification === 'pending'));
      tenruslChecks.manifest = { status: valid ? 'ok' : 'error' };
      if (tenruslMeta.data) await this.readSearchCatalog(tenruslMeta.data, tenruslDeadline, true);
      const sample = tenruslMeta.data?.search_shards[0];
      if (!sample) throw tenruslUnavailable('Search catalog empty');
      const rows = await this.readVerified(sample.path, sample.bytes, tenruslDeadline, true);
      if (!Array.isArray(rows) || !rows.length) throw tenruslUnavailable('Search sample invalid');
      for (const row of rows) tenruslValidateStoredRegion(row);
      tenruslChecks.search_sample = { status: 'ok' };
    } catch { tenruslAbortCheck(tenruslSignal); tenruslChecks.search_sample = { status: 'error' }; tenruslChecks.manifest ??= { status: 'error' }; }
    for (const tenruslFormat of ['json', 'ndjson', 'csv'] as const) {
      let tenruslExists = false;
      try {
        tenruslExists = await tenruslAwaitSignal(this.tenruslStorage.exists(tenruslDownloadKey(tenruslFormat), tenruslDeadline), tenruslDeadline);
      }
      catch {
        tenruslAbortCheck(tenruslSignal);
      }
      tenruslChecks[`download_${tenruslFormat}`] = { status: tenruslExists ? 'ok' : 'error', message: 'Availability only; complete SHA-256 verified on download and by release validation' };
    }
    return { healthy: Object.values(tenruslChecks).every(tenruslCheck => tenruslCheck.status === 'ok'), checks: tenruslChecks };
  }
  private async readSearchCatalog(meta: TenRuslDataMeta, signal?: AbortSignal, bypass = false): Promise<TenRuslSearchShardEntry[]> {
    const result = await this.tenruslMemoize('search-catalog', {}, async deadline => {
      const raw = await this.readVerified(meta.search_catalog.path, meta.search_catalog.bytes, deadline, bypass);
      if (!tenruslObject(raw) || raw.schema_version !== TENRUSL_SCHEMA_VERSION || raw.filter !== 'trigram-fnv1a-32768' || !Array.isArray(raw.entries) || raw.entries.length !== meta.search_shards.length) throw tenruslUnavailable('Invalid search catalog');
      const expected = new Set(meta.search_shards.map(entry => entry.path));
      const counts: Record<TenRuslWilayahLevel, number> = { provinsi: 0, kabupaten: 0, kecamatan: 0, kelurahan: 0 };
      const entries: TenRuslSearchShardEntry[] = [];
      for (const value of raw.entries) {
        if (!tenruslObject(value) || typeof value.path !== 'string' || !expected.delete(value.path) || typeof value.rows !== 'number' || !Number.isSafeInteger(value.rows) || value.rows < 1 || value.rows > TENRUSL_INDEX_ROWS || typeof value.signature !== 'string' || !TENRUSL_SEARCH_SIGNATURE_PATTERN.test(value.signature)) throw tenruslUnavailable('Invalid search catalog entry');
        const match = /^search\/(\d{4})\/(provinsi|kabupaten|kecamatan|kelurahan)-\d+\.json$/.exec(value.path);
        if (!match) throw tenruslUnavailable('Invalid search catalog path');
        counts[match[2] as TenRuslWilayahLevel] += value.rows;
        entries.push({ path: value.path, rows: value.rows, signature: value.signature });
      }
      if (expected.size || TENRUSL_REGION_LEVELS.some(level => counts[level] !== meta.stats[level])) throw tenruslUnavailable('Search coverage mismatch');
      return entries;
    }, { signal, bypass }); return result.data;
  }
  /** Partitioned search source; scope can skip unrelated province/level shards. */
  async *iterateSearchBatches(signal?: AbortSignal, maxBytes = TENRUSL_DISTRIBUTION_BYTES, maxRows = 150000, scope: { province?: string; level?: string; query?: string; bypass?: boolean; minimumLevel?: number } = {}): AsyncGenerator<TenRuslStoredRegion[]> {
    const meta = await this.readMeta({ signal, bypass: scope.bypass, representationEtag: false });
    if (!meta.success || !meta.data) throw tenruslUnavailable('Search catalog unavailable');
    const checksums = await this.readChecksums({ signal, bypass: scope.bypass });
    const catalog = new Map((await this.readSearchCatalog(meta.data, signal, scope.bypass)).map(entry => [entry.path, entry]));
    let bytes = 0, count = 0; const seen = new Set<string>();
    const selected: { path: string; bytes: number; rows: number; level: TenRuslWilayahLevel; province: string; digest: string }[] = [];
    // Check all selected descriptors and aggregate budgets before starting
    // I/O. Parallel reads must never bypass the existing byte/row limits.
    for (const entry of meta.data.search_shards) {
      tenruslAbortCheck(signal);
      const match = /^search\/(\d{4})\/(provinsi|kabupaten|kecamatan|kelurahan)-\d+\.json$/.exec(entry.path);
      if (!match || !Number.isSafeInteger(entry.bytes) || entry.bytes < 1 || entry.bytes > 500 * 1024 || seen.has(entry.path)) throw tenruslUnavailable('Invalid search catalog');
      seen.add(entry.path);
      if ((scope.province && scope.province !== match[1]) || (scope.level && scope.level !== 'all' && scope.level !== match[2]) || (scope.minimumLevel !== undefined && TENRUSL_REGION_LEVELS.indexOf(match[2] as TenRuslWilayahLevel) < scope.minimumLevel)) continue;
      const candidate = catalog.get(entry.path); if (!candidate) throw tenruslUnavailable('Search shard absent from catalog');
      if (scope.query && !tenruslMayMatchSearchSignature(candidate.signature, scope.query)) continue;
      bytes += entry.bytes; count += candidate.rows;
      if (bytes > maxBytes || count > maxRows) throw tenruslUnavailable('Search byte or row budget exceeded');
      if (!Object.hasOwn(checksums, entry.path)) throw tenruslUnavailable('Search shard absent from checksums');
      selected.push({ path: entry.path, bytes: entry.bytes, rows: candidate.rows, level: match[2] as TenRuslWilayahLevel, province: match[1], digest: checksums[entry.path] });
    }
    // Bounded window: no more than four shard reads (2 MiB encoded) per
    // search. Preserve catalog order and cancel/drain siblings on failure.
    for (let offset = 0; offset < selected.length; offset += TENRUSL_SEARCH_READ_WINDOW) {
      tenruslAbortCheck(signal);
      const controller = new AbortController();
      const windowSignal = signal ? AbortSignal.any([signal, controller.signal]) : controller.signal;
      const tasks = selected.slice(offset, offset + TENRUSL_SEARCH_READ_WINDOW).map(async entry => {
        try {
          const rows = await tenruslReadJson(this.tenruslStorage, entry.path, entry.bytes, windowSignal, entry.digest);
          if (!Array.isArray(rows) || rows.length !== entry.rows) throw tenruslUnavailable('Invalid search shard');
          const batch: TenRuslStoredRegion[] = [];
          for (const value of rows) { tenruslAbortCheck(windowSignal); const row = tenruslValidateStoredRegion(value, entry.level); if (row.provinsi_id !== entry.province) throw tenruslUnavailable('Invalid search membership'); batch.push(row); }
          return batch;
        } catch (error) { if (!controller.signal.aborted) controller.abort(error); throw error; }
      });
      const results = await Promise.allSettled(tasks);
      tenruslAbortCheck(signal);
      if (controller.signal.aborted) throw tenruslUnavailable('Search shard unavailable or invalid');
      for (const result of results) { if (result.status === 'rejected') throw result.reason; tenruslAbortCheck(signal); yield result.value; }
    }
  }
  /** Compatibility row iterator, using the same verified bounded batches. */
  async *iterateSearchRows(signal?: AbortSignal, maxBytes = TENRUSL_DISTRIBUTION_BYTES, maxRows = 150000, scope: Parameters<TenRuslDataReader['iterateSearchBatches']>[3] = {}): AsyncGenerator<TenRuslStoredRegion> {
    for await (const batch of this.iterateSearchBatches(signal, maxBytes, maxRows, scope)) yield* batch;
  }
  /** Legacy method is intentionally an iterable now. Migrate old router to SearchService.searchFromReader. */
  readAllForSearch(tenruslLevel: string = 'all', tenruslSignal?: AbortSignal): AsyncIterable<TenRuslStoredRegion> {
    if (tenruslLevel !== 'all' && !TENRUSL_REGION_LEVELS.includes(tenruslLevel as TenRuslWilayahLevel))
      throw new TenRuslValidationError('Invalid search level', 'level'); const tenruslRows = this.iterateSearchRows(tenruslCombinedSignal(tenruslSignal, TENRUSL_IO_TIMEOUT)); return (async function*() {
        for await (const tenruslRow of tenruslRows)
          if (tenruslLevel === 'all' || tenruslRow.level === tenruslLevel)
            yield tenruslRow;
      })();
  }
  private async downloadDescriptor(format: TenRuslDownloadFormat, options: TenRuslReadOptions) {
    const key = tenruslDownloadKey(format);
    const meta = await this.readMeta({ ...options, representationEtag: false });
    const entry = meta.data?.distribution.find(e => e.path === key);
    if (!meta.success || !entry || entry.bytes < 1 || entry.bytes > TENRUSL_DOWNLOAD_MAX) throw tenruslUnavailable('Download not in release inventory');
    const checksums = await this.readChecksums(options);
    const sha256 = Object.hasOwn(checksums, key) ? checksums[key] : undefined;
    if (!sha256) throw tenruslUnavailable('Download checksum unavailable');
    return { key, bytes: entry.bytes, sha256, filename: key.slice('download/'.length), contentType: { json: 'application/json', csv: 'text/csv; charset=utf-8', ndjson: 'application/x-ndjson; charset=utf-8' }[format], contentDigest: `sha-256=:${btoa(String.fromCharCode(...(sha256.match(/../g) ?? []).map(b => parseInt(b, 16))))}:` };
  }
  /** HEAD describes the independently pinned inventory, not a fresh payload attestation.
   * GET always authenticates the actual bytes before streaming and during transfer. */
  async readPinnedDownloadMetadata(format: TenRuslDownloadFormat, options: TenRuslReadOptions = {}) {
    if (!this.tenruslConfig.releaseChecksumSha256) throw tenruslUnavailable('Release pin required for download metadata');
    try {
      const descriptor = await this.downloadDescriptor(format, options);
      if (!await tenruslAwaitSignal(this.tenruslStorage.exists(descriptor.key, options.signal), options.signal)) throw tenruslUnavailable('Download unavailable');
      tenruslAbortCheck(options.signal);
      return descriptor;
    } catch (error) { tenruslAbortCheck(options.signal); if (error instanceof TenRuslValidationError) throw error; throw tenruslUnavailable('Download metadata unavailable'); }
  }
  async readDownloadFile(tenruslFormat: TenRuslDownloadFormat, tenruslOptions: TenRuslReadOptions = {}): Promise<TenRuslDownloadResult> {
    if (this.activeDownloads >= (this.tenruslConfig.traffic?.downloadConcurrency ?? 2)) return tenruslFailure(tenruslUnavailable('Download capacity exceeded'), tenruslOptions);
    this.activeDownloads++;
    const controller = new AbortController();
    const signal = tenruslOptions.signal ? AbortSignal.any([tenruslOptions.signal, controller.signal]) : controller.signal;
    const timer = setTimeout(() => controller.abort(new DOMException('Download timeout', 'TimeoutError')), this.tenruslConfig.traffic?.downloadTimeoutMs ?? 120000);
    let released = false, handedOff = false;
    const release = () => { if (released) return; released = true; clearTimeout(timer); signal.removeEventListener('abort', release); this.activeDownloads--; };
    signal.addEventListener('abort', release, { once: true });
    let iterator: AsyncGenerator<Uint8Array> | undefined;
    try {
      tenruslAbortCheck(signal);
      const { key, bytes, sha256: expected, contentType, filename, contentDigest } = await this.downloadDescriptor(tenruslFormat, { signal, bypass: tenruslOptions.bypass });
      const entry = { bytes };
      // First pass authenticates the complete object before a 200 response can be built.
      // Retain only 32-byte hashes per fixed block, not the national download in RAM.
      const preflight = tenruslCombinedSignal(signal, 30000);
      const hash = this.tenruslStorage.createSha256?.() ?? tenruslCreatePortableSha256();
      const blocks: string[] = []; let finalized = false;
      try {
        for await (const block of tenruslDownloadBlocks(await tenruslOpen(this.tenruslStorage, key, preflight), entry.bytes, preflight)) {
          await tenruslAwaitSignal(Promise.resolve(hash.update(block)), preflight);
          blocks.push(await tenruslSha256(block)); tenruslAbortCheck(preflight);
        }
        const actual = await tenruslAwaitSignal(Promise.resolve(hash.finish()), preflight); finalized = true;
        if (actual !== expected || blocks.length !== Math.ceil(entry.bytes / TENRUSL_DOWNLOAD_BLOCK)) throw tenruslUnavailable('Download checksum mismatch');
      } finally { if (!finalized) try { void Promise.resolve(hash.abort?.()).catch(() => { }); } catch {/* best effort */ } }
      // Second pass prevents a changed origin object between preflight and transfer from
      // emitting unverified bytes. A mid-stream failure terminates the response, never success.
      iterator = tenruslDownloadBlocks(await tenruslOpen(this.tenruslStorage, key, signal), entry.bytes, signal);
      const source = iterator; let index = 0;
      const nextVerified = async () => { const next = await source.next(); if (next.done) { if (index !== blocks.length) throw tenruslUnavailable('Download truncated'); return next; } if (index >= blocks.length || await tenruslSha256(next.value) !== blocks[index++]) throw tenruslUnavailable('Download block changed'); tenruslAbortCheck(signal); return next; };
      let first: IteratorResult<Uint8Array> | undefined = await nextVerified();
      if (first.done) throw tenruslUnavailable('Download empty');
      const abortStream = () => { first = undefined; void source.return(undefined).catch(() => { }); };
      const finish = () => { signal.removeEventListener('abort', abortStream); release(); };
      signal.addEventListener('abort', abortStream, { once: true });
      const data = new ReadableStream<Uint8Array>({ async pull(output) { try { tenruslAbortCheck(signal); const next = first ?? await nextVerified(); first = undefined; if (next.done) { finish(); output.close(); } else output.enqueue(next.value); } catch (error) { controller.abort(); finish(); output.error(error); } }, cancel() { controller.abort(); finish(); } }, { highWaterMark: 0 });
      tenruslAbortCheck(signal); handedOff = true;
      return { success: true, data, cache: 'BYPASS', contentType, filename, sha256: expected, bytes: entry.bytes, contentDigest };
    } catch (error) { return tenruslFailure(error instanceof TenRuslNotFoundError ? tenruslUnavailable('Download unavailable') : error, tenruslOptions); }
    finally { if (!handedOff) { controller.abort(); void iterator?.return(undefined).catch(() => { }); release(); } }
  }
  async warmCache(tenruslSignal?: AbortSignal): Promise<number> {
    const tenruslRoot = await this.readWilayahList('provinsi', {}, {}, { signal: tenruslSignal }); if (!tenruslRoot.success || !tenruslRoot.data)
      return 0; let tenruslCount = 1; for (const tenruslRow of tenruslRoot.data) {
        tenruslAbortCheck(tenruslSignal);
        if ((await this.readWilayahList('kabupaten', { provinsi_id: tenruslRow.id }, {}, { signal: tenruslSignal })).success)
          tenruslCount++;
      } return tenruslCount;
  }
}
export function tenruslCreateDataReader(tenruslConfig: TenRuslApiConfig, tenruslStorage: TenRuslStorageProvider): TenRuslDataReader { return new TenRuslDataReader(tenruslConfig, tenruslStorage); }
export function tenruslReadDownloadFile(tenruslConfig: TenRuslApiConfig, tenruslFormat: TenRuslDownloadFormat, tenruslStorage: TenRuslStorageProvider, tenruslOptions?: TenRuslReadOptions) { return tenruslCreateDataReader(tenruslConfig, tenruslStorage).readDownloadFile(tenruslFormat, tenruslOptions); }
export function tenruslReadMeta(tenruslConfig: TenRuslApiConfig, tenruslStorage: TenRuslStorageProvider, tenruslOptions?: TenRuslReadOptions) { return tenruslCreateDataReader(tenruslConfig, tenruslStorage).readMeta(tenruslOptions); }
export function tenruslReadManifest(tenruslConfig: TenRuslApiConfig, tenruslStorage: TenRuslStorageProvider, tenruslOptions?: TenRuslReadOptions) { return tenruslCreateDataReader(tenruslConfig, tenruslStorage).readDistribution('manifest.json', tenruslOptions); }
export function tenruslReadTree(tenruslConfig: TenRuslApiConfig, tenruslStorage: TenRuslStorageProvider, tenruslOptions?: TenRuslReadOptions) { return tenruslCreateDataReader(tenruslConfig, tenruslStorage).readDistribution('tree.json', tenruslOptions); }
export function tenruslCheckDataHealth(tenruslConfig: TenRuslApiConfig, tenruslStorage: TenRuslStorageProvider, tenruslSignal?: AbortSignal) { return tenruslCreateDataReader(tenruslConfig, tenruslStorage).checkDataHealth(tenruslSignal); }
export { TenRuslDataReader as DataReader, tenruslCreateDataReader as createDataReader, tenruslResolveWilayahListPath as resolveWilayahListPath, tenruslResolveWilayahDetailPath as resolveWilayahDetailPath, tenruslReadDownloadFile as readDownloadFile, tenruslReadMeta as readMeta, tenruslReadManifest as readManifest, tenruslReadTree as readTree, tenruslCheckDataHealth as checkDataHealth };
