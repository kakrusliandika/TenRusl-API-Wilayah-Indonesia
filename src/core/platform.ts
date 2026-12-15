import type { TenRuslApiConfig, TenRuslRequest, TenRuslResponse, TenRuslRequestContext, TenRuslRequestHandler, TenRuslHeaders } from './types.ts';
import { TenRuslError, tenruslSanitizeError, tenruslGetStatusCodeFromError } from './errors.ts';
import { tenruslParseQuery, tenruslValidateLanguage, tenruslValidateCacheParam } from './validator.ts';
import { tenruslNegotiateLanguage } from './i18n.ts';
import { tenruslRepresentationETag, tenruslHasMatchingETag } from './utils/etag.ts';
export type TenRuslPlatformRequest = TenRuslRequest;
export type TenRuslPlatformResponse = TenRuslResponse;
export interface TenRuslPlatformAdapter {
  readonly name: string;
  normalizeRequest(tenruslRequest: unknown): TenRuslRequest | Promise<TenRuslRequest>;
  formatResponse(tenruslResponse: TenRuslResponse): unknown;
  serveStatic?(tenruslRequest: TenRuslRequest): TenRuslResponse | null | Promise<TenRuslResponse | null>;
  getConfigOverride(): Partial<TenRuslApiConfig>;
}
export interface TenRuslExecutionContext { waitUntil(promise: Promise<unknown>): void; passThroughOnException(): void; }
export interface TenRuslCloudflareWorkerRequest { request: Request; env: Record<string, unknown>; ctx: TenRuslExecutionContext; }
export interface TenRuslCloudflarePagesContext extends TenRuslExecutionContext { request: Request; functionPath: string; env: Record<string, unknown>; }
export interface TenRuslVercelRequest { method: string; url: string; headers: Record<string, string>; query: Record<string, string | string[]>; body?: unknown; }
export interface TenRuslVercelResponse { status(code: number): TenRuslVercelResponse; json(data: unknown): void; send(data: string): void; setHeader(name: string, value: string): TenRuslVercelResponse; }
export type TenRuslNetlifyRequest = Request;
export interface TenRuslNetlifyContext { request: Request; waitUntil(promise: Promise<unknown>): void; next(request?: Request): Promise<Response>; }
export interface TenRuslDenoRequest { method: string; url: string; headers: Headers; }
export interface TenRuslNodeRequest { method: string; url: string; headers: TenRuslHeaders; socket?: { remoteAddress?: string }; }
export interface TenRuslNodeResponse { writeHead(status: number, headers?: Record<string, string>): TenRuslNodeResponse; write(data: string): void; end(data?: string): void; }
export type TenRuslPlatformType = 'cloudflare-worker' | 'cloudflare-pages' | 'vercel' | 'netlify' | 'deno' | 'bun' | 'node' | 'unknown';
export function tenruslDetectPlatform(): TenRuslPlatformType {
  if ('Cloudflare' in globalThis) return 'cloudflare-worker';
  if ('Deno' in globalThis) return 'deno';
  if ('Bun' in globalThis) return 'bun';
  if (typeof process !== 'undefined') { if (process.env.VERCEL === '1') return 'vercel'; if (process.env.NETLIFY === 'true') return 'netlify'; if (process.versions?.node) return 'node'; }
  return 'unknown';
}
export function tenruslGetPlatformConfigOverride(tenruslPlatform: TenRuslPlatformType): Partial<TenRuslApiConfig> {
  return ['cloudflare-worker', 'cloudflare-pages', 'netlify', 'vercel'].includes(tenruslPlatform) ? { environment: 'edge' } : {};
}
export function tenruslNormalizeHeaders(tenruslHeaders: Headers | TenRuslHeaders): Record<string, string> {
  const tenruslResult: Record<string, string> = Object.create(null);
  const tenruslInput = tenruslHeaders instanceof Headers ? [...tenruslHeaders.entries()] : Object.entries(tenruslHeaders);
  for (const [tenruslName, tenruslValue] of tenruslInput) {
    if (tenruslValue === undefined) continue;
    const tenruslKey = tenruslName.toLowerCase();
    const tenruslText = Array.isArray(tenruslValue) ? tenruslValue.join(', ') : tenruslValue;
    if (!/^[!#$%&'*+.^_`|~0-9a-z-]+$/.test(tenruslKey) || /[\r\n\x00]/.test(tenruslText)) throw new TenRuslError('Invalid header', 'INVALID_PARAMETER');
    tenruslResult[tenruslKey] = Object.hasOwn(tenruslResult, tenruslKey) ? `${tenruslResult[tenruslKey]}, ${tenruslText}` : tenruslText;
  }
  return tenruslResult;
}
/** No implicit trust of forwarding headers; clientId comes from the adapter. */
export function tenruslNormalizeRequest(tenruslRequest: Pick<TenRuslRequest, 'method' | 'url' | 'headers' | 'body' | 'signal' | 'clientId'>, tenruslBase = 'http://localhost'): TenRuslRequest {
  if (tenruslRequest.url.length > 16384) throw new TenRuslError('URL too long', 'INVALID_PARAMETER');
  const tenruslRawPath = tenruslRequest.url.split(/[?#]/, 1)[0];
  if (/[\\\x00-\x20\x7f]/.test(tenruslRawPath) || /%(?:2f|5c|00|25)/i.test(tenruslRawPath) || /(?:^|\/)(?:\.|%2e){1,2}(?:\/|$)/i.test(tenruslRawPath)) throw new TenRuslError('Invalid path', 'INVALID_PARAMETER');
  let tenruslUrl: URL;
  try { tenruslUrl = new URL(tenruslRequest.url, tenruslBase); } catch { throw new TenRuslError('Invalid URL', 'INVALID_PARAMETER'); }
  if (!['http:', 'https:'].includes(tenruslUrl.protocol) || tenruslUrl.username || tenruslUrl.password || tenruslUrl.hash) throw new TenRuslError('Invalid URL', 'INVALID_PARAMETER');
  if (/%(?![0-9a-fA-F]{2})/.test(tenruslUrl.search)) throw new TenRuslError('Invalid query encoding', 'INVALID_PARAMETER');
  return { ...tenruslRequest, method: tenruslRequest.method.toUpperCase(), url: tenruslUrl.href, headers: tenruslNormalizeHeaders(tenruslRequest.headers), query: tenruslParseQuery(tenruslUrl.searchParams) };
}
export function tenruslFromFetchRequest(tenruslRequest: Request, tenruslClientId?: string): TenRuslRequest { return tenruslNormalizeRequest({ method: tenruslRequest.method, url: tenruslRequest.url, headers: tenruslNormalizeHeaders(tenruslRequest.headers), signal: tenruslRequest.signal, clientId: tenruslClientId }); }
export function tenruslHasNoBody(tenruslMethod: string, tenruslStatus: number): boolean { return tenruslMethod.toUpperCase() === 'HEAD' || tenruslStatus < 200 || [204, 205, 304].includes(tenruslStatus); }
export function tenruslToFetchResponse(tenruslResponse: TenRuslResponse, tenruslMethod = 'GET'): Response {
  const tenruslHeaders = new Headers(tenruslResponse.headers);
  if (tenruslResponse.status < 200 || [204, 205, 304].includes(tenruslResponse.status)) { tenruslHeaders.delete('content-length'); tenruslHeaders.delete('transfer-encoding'); }
  return new Response(tenruslHasNoBody(tenruslMethod, tenruslResponse.status) ? null : tenruslResponse.body, { status: tenruslResponse.status, headers: tenruslHeaders });
}
/** Body is the selected representation, including for HEAD; finalizer strips it after validation. */
export async function tenruslFinalizeResponse(tenruslRequest: TenRuslRequest, tenruslResponse: TenRuslResponse): Promise<TenRuslResponse> {
  const tenruslHeaders = tenruslNormalizeHeaders(tenruslResponse.headers);
  let tenruslStatus = tenruslResponse.status;
  if (tenruslStatus >= 400 || !tenruslHeaders['cache-control']) tenruslHeaders['cache-control'] = 'no-store';
  if (/\bno-store\b/i.test(tenruslHeaders['cache-control'])) delete tenruslHeaders.etag;
  if (tenruslHeaders['content-language']) {
    const tenruslVary = (tenruslHeaders.vary ?? '').split(',').map(tenruslValue => tenruslValue.trim()).filter(Boolean);
    if (!tenruslVary.some(tenruslValue => ['*', 'accept-language'].includes(tenruslValue.toLowerCase()))) tenruslVary.push('Accept-Language');
    tenruslHeaders.vary = tenruslVary.join(', ');
  }
  if (tenruslStatus === 200 && ['GET', 'HEAD'].includes(tenruslRequest.method) && !/\bno-store\b/i.test(tenruslHeaders['cache-control'] ?? '')) {
    tenruslHeaders.etag = await tenruslRepresentationETag(tenruslResponse.body, tenruslHeaders['content-language'], tenruslHeaders['content-type']);
    const tenruslIfNone = tenruslNormalizeHeaders(tenruslRequest.headers)['if-none-match'];
    if (tenruslHasMatchingETag(tenruslIfNone, tenruslHeaders.etag)) tenruslStatus = 304;
  }
  if (tenruslStatus < 200 || [204, 205, 304].includes(tenruslStatus)) { delete tenruslHeaders['content-length']; delete tenruslHeaders['transfer-encoding']; }
  return { status: tenruslStatus, headers: tenruslHeaders, body: tenruslHasNoBody(tenruslRequest.method, tenruslStatus) ? '' : tenruslResponse.body };
}
export interface TenRuslPipelineOptions {
  context: Omit<TenRuslRequestContext, 'language'>;
  handler: TenRuslRequestHandler;
  /** Security gate supplies CORS, rate limit and trusted-peer policy; it must not mutate inputs. */
  security?: (tenruslRequest: TenRuslRequest, tenruslContext: TenRuslRequestContext) => Promise<TenRuslResponse | null>;
  /** Dedicated limiter; required whenever rateLimit.enabled is true. */
  rateLimit?: (tenruslRequest: TenRuslRequest, tenruslContext: TenRuslRequestContext) => Promise<TenRuslResponse | null>;
  /** Response security/CORS hook, also applied to errors. */
  secureResponse?: (tenruslRequest: TenRuslRequest, tenruslResponse: TenRuslResponse, tenruslContext: TenRuslRequestContext) => TenRuslResponse | Promise<TenRuslResponse>;
}
export function tenruslCreateRequestPipeline(tenruslOptions: TenRuslPipelineOptions): (tenruslRequest: TenRuslRequest) => Promise<TenRuslResponse> {
  if (tenruslOptions.context.config.rateLimit.enabled && !tenruslOptions.rateLimit) throw new Error('Rate limiting requires an integrated security provider');
  return async (tenruslRaw) => {
    let tenruslRequest = tenruslRaw;
    let tenruslContext: TenRuslRequestContext = { ...tenruslOptions.context, language: 'id' };
    let tenruslResponse: TenRuslResponse;
    try {
      tenruslRequest = tenruslNormalizeRequest(tenruslRaw);
      const tenruslHeaders = tenruslNormalizeHeaders(tenruslRequest.headers);
      tenruslContext = { ...tenruslContext, language: tenruslNegotiateLanguage(tenruslHeaders['accept-language'], tenruslRequest.query.lang, undefined) };
      if (!tenruslContext.config.allowedMethods.some(tenruslMethod => tenruslMethod === tenruslRequest.method)) throw new TenRuslError('Method not allowed', 'METHOD_NOT_ALLOWED');
      for (const tenruslResult of [tenruslValidateLanguage(tenruslRequest.query.lang, tenruslContext.language), tenruslValidateCacheParam(tenruslRequest.query.cache, tenruslContext.language)]) if (!tenruslResult.valid) throw new TenRuslError('Invalid query', 'INVALID_PARAMETER', 400, undefined, tenruslResult.error?.field);
      tenruslResponse = (await tenruslOptions.security?.(tenruslRequest, tenruslContext)) ?? (tenruslContext.config.rateLimit.enabled ? await tenruslOptions.rateLimit!(tenruslRequest, tenruslContext) : null) ?? await tenruslOptions.handler(tenruslRequest, tenruslContext);
    } catch (tenruslError) {
      const tenruslStatus = tenruslGetStatusCodeFromError(tenruslError);
      tenruslResponse = { status: tenruslStatus, headers: { 'content-type': 'application/json; charset=utf-8', 'content-language': tenruslContext.language, 'cache-control': 'no-store', ...(tenruslStatus === 405 ? { allow: tenruslContext.config.allowedMethods.join(', ') } : {}) }, body: JSON.stringify({ success: false, error: tenruslSanitizeError(tenruslError, tenruslContext.language) }) };
    }
    try {
      if (tenruslOptions.secureResponse) tenruslResponse = await tenruslOptions.secureResponse(tenruslRequest, tenruslResponse, tenruslContext);
      if (!tenruslContext.config.cache.enabled || ['0', 'false'].includes(tenruslRequest.query.cache?.toLowerCase() ?? '')) tenruslResponse = { ...tenruslResponse, headers: { ...tenruslNormalizeHeaders(tenruslResponse.headers), 'cache-control': 'no-store' } };
      return await tenruslFinalizeResponse(tenruslRequest, tenruslResponse);
    } catch {
      return { status: 500, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'content-language': tenruslContext.language }, body: tenruslRequest.method.toUpperCase() === 'HEAD' ? '' : JSON.stringify({ success: false, error: tenruslSanitizeError(null, tenruslContext.language) }) };
    }
  };
}
export type { TenRuslPlatformRequest as PlatformRequest, TenRuslPlatformResponse as PlatformResponse, TenRuslPlatformAdapter as PlatformAdapter, TenRuslCloudflareWorkerRequest as CloudflareWorkerRequest, TenRuslExecutionContext as ExecutionContext, TenRuslCloudflarePagesContext as CloudflarePagesContext, TenRuslVercelRequest as VercelRequest, TenRuslVercelResponse as VercelResponse, TenRuslNetlifyRequest as NetlifyRequest, TenRuslNetlifyContext as NetlifyContext, TenRuslDenoRequest as DenoRequest, TenRuslNodeRequest as NodeRequest, TenRuslNodeResponse as NodeResponse, TenRuslPlatformType as PlatformType };
export { tenruslDetectPlatform as detectPlatform, tenruslGetPlatformConfigOverride as getPlatformConfigOverride };

/** Deadline applies to dispatch and the entire response stream, not merely time to headers. */
export function tenruslRequestDeadline(signal: AbortSignal | undefined, timeoutMs: number): AbortSignal {
  const deadline = AbortSignal.timeout(timeoutMs);
  return signal ? AbortSignal.any([signal, deadline]) : deadline;
}
/** Keep a concurrency lease until EOF, cancellation, or stream error. No eager buffering. */
export function tenruslLeaseStream(source: ReadableStream<Uint8Array>, signal: AbortSignal, release: () => void): ReadableStream<Uint8Array> {
  const reader = source.getReader();
  let finished = false;
  let controller: ReadableStreamDefaultController<Uint8Array>;
  const finish = () => { if (finished) return; finished = true; signal.removeEventListener('abort', abort); try { reader.releaseLock(); } finally { release(); } };
  const cancel = async (reason: unknown) => { if (finished) return; try { await reader.cancel(reason); } finally { finish(); } };
  const abort = () => { if (finished) return; try { controller.error(signal.reason); } catch {/* already closed */ } void cancel(signal.reason).catch(() => { }); };
  return new ReadableStream<Uint8Array>({
    start(output) { controller = output; signal.addEventListener('abort', abort, { once: true }); if (signal.aborted) abort(); },
    async pull(output) { try { signal.throwIfAborted(); const next = await reader.read(); if (finished || signal.aborted) return; if (next.done) { finish(); output.close(); } else output.enqueue(next.value); } catch (error) { if (!finished) { try { output.error(error); } finally { await cancel(error).catch(() => { }); } } } },
    cancel,
  }, { highWaterMark: 0 });
}
