/** TenRusl HTTP response contract. Adapters must use this contract for streaming bodies. */
import type { TenRuslApiConfig, TenRuslApiResponse, TenRuslApiResponseMeta, TenRuslApiSuccessResponse, TenRuslApiErrorResponse, TenRuslSupportedLanguage, TenRuslRequest } from './types.ts';
import { tenruslGetCacheControlHeader as tenruslPolicy } from './config.ts';
import { tenruslNormalizeHeaders, tenruslHasNoBody } from './platform.ts';
import { tenruslRepresentationETag, tenruslHasMatchingETag } from './utils/etag.ts';
import { tenruslSanitizeError, tenruslGetStatusCodeFromError } from './errors.ts';
import type { TenRuslCacheKind } from './utils/cache-control.ts';
export type TenRuslHttpBody = string | ReadableStream<Uint8Array> | null;
export interface TenRuslHttpResponse {
  status: number;
  headers: Record<string, string>;
  body: TenRuslHttpBody;
  /** Stable semantic representation, excluding volatile cache diagnostics. Internal only. */
  tenruslValidatorBody?: string;
}
export interface TenRuslResponseOptions {
  status?: number;
  extraHeaders?: Record<string, string>;
  kind?: TenRuslCacheKind;
  bypass?: boolean;
  language?: TenRuslSupportedLanguage;
}
export function tenruslMergeVary(tenruslHeaders: Record<string, string>, ...tenruslNames: string[]): void {
  const tenruslMap = new Map<string, string>();
  for (const tenruslName of [...(tenruslHeaders.vary ?? '').split(','), ...tenruslNames]) {
    const tenruslTrimmed = tenruslName.trim();
    if (tenruslTrimmed)
      tenruslMap.set(tenruslTrimmed.toLowerCase(), tenruslTrimmed);
  }
  if (tenruslMap.size)
    tenruslHeaders.vary = tenruslMap.has('*') ? '*' : [...tenruslMap.values()].join(', ');
}
export function tenruslBuildSuccessResponse<T>(tenruslData: T, tenruslMeta: TenRuslApiResponseMeta, _tenruslConfig?: TenRuslApiConfig): TenRuslApiSuccessResponse<T> {
  return { success: true, meta: { ...tenruslMeta }, total: Array.isArray(tenruslData) ? tenruslData.length : 1, data: tenruslData };
}
export function tenruslBuildErrorResponse(tenruslError: unknown, tenruslMeta?: Partial<TenRuslApiResponseMeta>, _tenruslConfig?: TenRuslApiConfig): TenRuslApiErrorResponse {
  return { success: false, error: tenruslSanitizeError(tenruslError, tenruslMeta?.language === 'ar' ? 'ar' : tenruslMeta?.language === 'en' ? 'en' : 'id') };
}
export function tenruslBaseHeaders(tenruslConfig: TenRuslApiConfig): Record<string, string> {
  return { 'x-tenrusl-version': tenruslConfig.version, 'x-tenrusl-data-version': tenruslConfig.dataVersion };
}
export function tenruslBuildHttpResponse<T>(tenruslApiResponse: TenRuslApiResponse<T>, tenruslConfig: TenRuslApiConfig, tenruslOptions: TenRuslResponseOptions = {}): TenRuslHttpResponse {
  const tenruslStatus = tenruslOptions.status ?? (tenruslApiResponse.success ? 200 : 400);
  const tenruslLanguage = tenruslOptions.language ?? (tenruslApiResponse.success && ['id', 'en', 'ar'].includes(tenruslApiResponse.meta.language) ? tenruslApiResponse.meta.language : undefined);
  const tenruslHeaders = { ...tenruslBaseHeaders(tenruslConfig), ...tenruslNormalizeHeaders(tenruslOptions.extraHeaders ?? {}), 'content-type': 'application/json; charset=utf-8', 'cache-control': tenruslPolicy(tenruslConfig, tenruslStatus >= 400 ? 'error' : tenruslOptions.kind ?? 'data', tenruslOptions.bypass) };
  if (tenruslLanguage)
    Object.assign(tenruslHeaders, { 'content-language': tenruslLanguage });
  if (tenruslHasNoBody('GET', tenruslStatus))
    return { status: tenruslStatus, headers: tenruslHeaders, body: null };
  // Cache HIT/MISS is a diagnostic, not a change in the resource. Weak ETags can
  // identify semantically equivalent representations despite this field changing.
  const tenruslValidatorBody = tenruslApiResponse.success && !/\bno-store\b/i.test(tenruslHeaders['cache-control']) ? JSON.stringify({ ...tenruslApiResponse, meta: { ...tenruslApiResponse.meta, cache: 'BYPASS' } }) : undefined;
  return { status: tenruslStatus, headers: tenruslHeaders, body: JSON.stringify(tenruslApiResponse), tenruslValidatorBody };
}
export function tenruslErrorResponse(tenruslError: unknown, tenruslConfig: TenRuslApiConfig, tenruslLanguage: TenRuslSupportedLanguage, tenruslStatus = tenruslGetStatusCodeFromError(tenruslError), tenruslHeaders: Record<string, string> = {}): TenRuslHttpResponse {
  return tenruslBuildHttpResponse(tenruslBuildErrorResponse(tenruslError, { language: tenruslLanguage }), tenruslConfig, { status: tenruslStatus, language: tenruslLanguage, kind: 'error', extraHeaders: tenruslHeaders });
}
/** Raw machine-readable documents must not be wrapped in the API success envelope. */
export function tenruslBuildDocumentResponse(document: unknown, config: TenRuslApiConfig, bypass = false): TenRuslHttpResponse {
  return { status: 200, headers: { ...tenruslBaseHeaders(config), 'content-type': 'application/json; charset=utf-8', 'cache-control': tenruslPolicy(config, 'metadata', bypass) }, body: JSON.stringify(document) + '\n' };
}
interface TenRuslDownloadResponseOptions {
  filename?: string;
  bypass?: boolean;
  etag?: string;
  contentDigest?: string;
}
export function tenruslBuildStreamingResponse(tenruslStream: ReadableStream<Uint8Array>, tenruslContentType: string, tenruslConfig: TenRuslApiConfig, tenruslOptions: TenRuslDownloadResponseOptions = {}): TenRuslHttpResponse {
  return tenruslBuildDownloadResponse(tenruslStream, tenruslContentType, tenruslConfig, tenruslOptions);
}
/** Only for HEAD after the immutable inventory has been authenticated. */
export function tenruslBuildDownloadMetadataResponse(tenruslContentType: string, tenruslConfig: TenRuslApiConfig, tenruslOptions: TenRuslDownloadResponseOptions): TenRuslHttpResponse {
  return tenruslBuildDownloadResponse(null, tenruslContentType, tenruslConfig, tenruslOptions);
}
function tenruslBuildDownloadResponse(tenruslStream: ReadableStream<Uint8Array> | null, tenruslContentType: string, tenruslConfig: TenRuslApiConfig, tenruslOptions: TenRuslDownloadResponseOptions): TenRuslHttpResponse {
  const tenruslHeaders: Record<string, string> = { ...tenruslBaseHeaders(tenruslConfig), 'content-type': tenruslContentType, 'cache-control': `${tenruslPolicy(tenruslConfig, 'download', tenruslOptions.bypass)}, no-transform` };
  if (tenruslOptions.filename) {
    if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(tenruslOptions.filename))
      throw new TypeError('Invalid download filename');
    tenruslHeaders['content-disposition'] = `attachment; filename="${tenruslOptions.filename}"`;
  }
  if (tenruslOptions.etag && /^(?:W\/)?"[\x21\x23-\x7e\x80-\xff]*"$/.test(tenruslOptions.etag))
    tenruslHeaders.etag = tenruslOptions.etag;
  if (tenruslOptions.contentDigest) { if (!/^sha-256=:[A-Za-z0-9+/]{43}=:$/u.test(tenruslOptions.contentDigest)) throw new TypeError('Invalid SHA-256 digest'); tenruslHeaders['content-digest'] = tenruslOptions.contentDigest; tenruslHeaders['repr-digest'] = tenruslOptions.contentDigest; }
  return { status: 200, headers: tenruslHeaders, body: tenruslStream };
}
export function tenruslBuildNotModifiedResponse(tenruslEtag: string, tenruslHeaders: Record<string, string> = {}): TenRuslHttpResponse {
  return { status: 304, headers: { ...tenruslNormalizeHeaders(tenruslHeaders), etag: tenruslEtag }, body: null };
}
export async function tenruslDiscardBody(tenruslBody: TenRuslHttpBody): Promise<void> {
  if (tenruslBody !== null && typeof tenruslBody !== 'string') {
    // Cancellation is best-effort; never buffer or wait indefinitely for a provider.
    try {
      void tenruslBody.cancel().catch(() => { });
    }
    catch { /* already closed/locked */ }
  }
}
/** Exactly one finalizer; no transfer framing is set by application code. */
export async function tenruslFinalizeHttpResponse(tenruslRequest: TenRuslRequest, tenruslResponse: TenRuslHttpResponse): Promise<TenRuslHttpResponse> {
  const tenruslHeaders = tenruslNormalizeHeaders(tenruslResponse.headers);
  let tenruslStatus = tenruslResponse.status;
  const tenruslMethod = tenruslRequest.method.toUpperCase();
  if (tenruslStatus >= 400 || !tenruslHeaders['cache-control'])
    tenruslHeaders['cache-control'] = 'no-store';
  if (tenruslHeaders['content-language'])
    tenruslMergeVary(tenruslHeaders, 'Accept-Language', 'X-TenRusl-Language');
  if (/\bno-store\b/i.test(tenruslHeaders['cache-control']))
    delete tenruslHeaders.etag;
  else if (tenruslStatus === 200 && ['GET', 'HEAD'].includes(tenruslMethod)) {
    if (typeof tenruslResponse.body === 'string')
      tenruslHeaders.etag = await tenruslRepresentationETag(tenruslResponse.tenruslValidatorBody ?? tenruslResponse.body, tenruslHeaders['content-language'], tenruslHeaders['content-type']);
    const tenruslIfNone = tenruslNormalizeHeaders(tenruslRequest.headers)['if-none-match'];
    if (tenruslIfNone?.trim() === '*' || (tenruslHeaders.etag && tenruslHasMatchingETag(tenruslIfNone, tenruslHeaders.etag)))
      tenruslStatus = 304;
  }
  delete tenruslHeaders['transfer-encoding'];
  delete tenruslHeaders['content-length']; // transport owns length; no accidental HEAD/304 length
  let tenruslBody = tenruslResponse.body;
  if (tenruslHasNoBody(tenruslMethod, tenruslStatus)) {
    await tenruslDiscardBody(tenruslBody);
    tenruslBody = null;
    delete tenruslHeaders['content-digest'];
  }
  if ([204, 205, 304].includes(tenruslStatus))
    delete tenruslHeaders['content-type'];
  return { status: tenruslStatus, headers: tenruslHeaders, body: tenruslBody };
}
/** Safe Fetch adapter conversion; Node adapters must stream with backpressure. */
export function tenruslToHttpFetchResponse(tenruslResponse: TenRuslHttpResponse, tenruslMethod = 'GET'): Response {
  if (tenruslHasNoBody(tenruslMethod, tenruslResponse.status)) {
    void tenruslDiscardBody(tenruslResponse.body);
    return new Response(null, { status: tenruslResponse.status, headers: tenruslResponse.headers });
  }
  return new Response(tenruslResponse.body, { status: tenruslResponse.status, headers: tenruslResponse.headers });
}
export { tenruslBuildSuccessResponse as buildSuccessResponse, tenruslBuildErrorResponse as buildErrorResponse, tenruslBuildHttpResponse as buildHttpResponse, tenruslBuildStreamingResponse as buildStreamingResponse, tenruslBuildNotModifiedResponse as buildNotModifiedResponse };
export { tenruslGenerateETag as generateETag, tenruslHasMatchingETag as hasMatchingETag } from './utils/etag.ts';
export { tenruslGetCacheControlHeader as getCacheControlHeader } from './utils/cache-control.ts';
export { tenruslFormatErrorForLogging as formatErrorForLogging } from './errors.ts';
