/** TenRusl shared security gate. Only adapters may assert a verified peer identity. */
import type { TenRuslApiConfig, TenRuslHeaders, TenRuslAllowedMethod, TenRuslRequest, TenRuslSupportedLanguage } from './types.ts';
import { tenruslNormalizeHeaders } from './platform.ts';
import { TENRUSL_TRAFFIC_DEFAULTS } from './config.ts';
import { TenRuslError, TenRuslValidationError } from './errors.ts';
import { tenruslBaseHeaders, tenruslErrorResponse, tenruslMergeVary, type TenRuslHttpResponse } from './response.ts';
import { tenruslGetLevelFromId, tenruslSearchNeedsWideScan } from './validator.ts';
const TENRUSL_TOKEN = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
export const TENRUSL_API_CSP = "default-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'";
/** Hash only trusted HTML shipped by the application; never hash user-submitted HTML. */
export async function tenruslBuildFrontendCsp(tenruslHtml: string): Promise<string> {
    const tenruslScriptHashes = new Set<string>();
    const tenruslStyleHashes = new Set<string>();
    for (const tenruslMatch of tenruslHtml.matchAll(/<(script|style)\b([^>]*)>([\s\S]*?)<\/\1\s*>/gi)) {
        if (/\bsrc\s*=/i.test(tenruslMatch[2])) continue;
        const tenruslBytes = new TextEncoder().encode(tenruslMatch[3].replace(/\r\n?/g, '\n'));
        const tenruslDigest = new Uint8Array(await crypto.subtle.digest('SHA-256', tenruslBytes));
        const tenruslHashes = tenruslMatch[1].toLowerCase() === 'script' ? tenruslScriptHashes : tenruslStyleHashes;
        tenruslHashes.add(`'sha256-${btoa(String.fromCharCode(...tenruslDigest))}'`);
    }
    return `default-src 'none'; script-src 'self' ${[...tenruslScriptHashes].join(' ')}; script-src-attr 'none'; style-src 'self' ${[...tenruslStyleHashes].join(' ')}; style-src-attr 'none'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; object-src 'none'`;
}
export function tenruslGetSecurityHeaders(tenruslCsp = TENRUSL_API_CSP): Record<string, string> {
    return { 'content-security-policy': tenruslCsp, 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer', 'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=()', 'cross-origin-resource-policy': 'cross-origin' };
}
/** Apply only when adapter independently knows the transport is HTTPS. */
export function tenruslGetHstsHeader(tenruslVerifiedHttps: boolean, tenruslMaxAge = 31536000): Record<string, string> {
    if (!Number.isSafeInteger(tenruslMaxAge) || tenruslMaxAge < 0 || tenruslMaxAge > 63072000)
        throw new TypeError('Invalid HSTS max-age');
    return tenruslVerifiedHttps ? { 'strict-transport-security': `max-age=${tenruslMaxAge}` } : {};
}
export function tenruslGenerateRequestId(): string { return crypto.randomUUID(); }
export function tenruslValidateMethod(tenruslMethod: string, tenruslAllowed: readonly TenRuslAllowedMethod[]): boolean { return tenruslAllowed.some(tenruslValue => tenruslValue === tenruslMethod.toUpperCase()); }
export function tenruslIsSafeMethod(tenruslMethod: string): boolean { return ['GET', 'HEAD', 'OPTIONS'].includes(tenruslMethod.toUpperCase()); }
export function tenruslEscapeHtml(tenruslInput: string): string { return tenruslInput.replace(/[&<>"']/g, tenruslChar => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[tenruslChar]!)); }
export function tenruslSanitizeString(tenruslInput: string): string { return tenruslInput.replace(/[\x00-\x1f\x7f]/g, ''); }
export function tenruslSanitizeSearchQuery(tenruslInput: string): string { if (/[\x00-\x1f\x7f\ufffd]/.test(tenruslInput))
    throw new TenRuslValidationError('Invalid search', 'q'); return tenruslInput.trim(); }
/** Legacy alias, deliberately rejects instead of repairing an invalid identifier. */
export function tenruslSanitizeId(tenruslInput: string): string { if (typeof tenruslInput !== 'string' || tenruslGetLevelFromId(tenruslInput) === null)
    throw new TenRuslValidationError('Invalid ID', 'id'); return tenruslInput; }
interface TenRuslIp {
    bits: 32 | 128;
    value: bigint;
    text: string;
}
function tenruslParseIp(tenruslInput: string | undefined): TenRuslIp | null {
    if (!tenruslInput || tenruslInput.length > 64 || /[^0-9a-fA-F:.]/.test(tenruslInput))
        return null;
    if (!tenruslInput.includes(':')) {
        if (!/^(?:0|[1-9]\d{0,2})(?:\.(?:0|[1-9]\d{0,2})){3}$/.test(tenruslInput))
            return null;
        const tenruslParts = tenruslInput.split('.').map(Number);
        if (tenruslParts.some(tenruslPart => tenruslPart > 255))
            return null;
        return { bits: 32, value: tenruslParts.reduce((tenruslAcc, tenruslPart) => (tenruslAcc << 8n) | BigInt(tenruslPart), 0n), text: tenruslParts.join('.') };
    }
    try {
        const tenruslText = new URL(`http://[${tenruslInput}]/`).hostname.slice(1, -1);
        const tenruslHalves = tenruslText.split('::');
        const tenruslLeft = tenruslHalves[0] ? tenruslHalves[0].split(':') : [];
        const tenruslRight = tenruslHalves[1] ? tenruslHalves[1].split(':') : [];
        const tenruslParts = tenruslHalves.length === 2 ? [...tenruslLeft, ...Array<string>(8 - tenruslLeft.length - tenruslRight.length).fill('0'), ...tenruslRight] : tenruslLeft;
        if (tenruslParts.length !== 8)
            return null;
        const tenruslValue = tenruslParts.reduce((tenruslAcc, tenruslPart) => (tenruslAcc << 16n) | BigInt(`0x${tenruslPart}`), 0n);
        if (tenruslValue >> 32n === 0xffffn) {
            const tenruslV4 = Number(tenruslValue & 0xffffffffn);
            return tenruslParseIp([24, 16, 8, 0].map(tenruslShift => (tenruslV4 >>> tenruslShift) & 255).join('.'));
        }
        return { bits: 128, value: tenruslValue, text: tenruslText };
    }
    catch {
        return null;
    }
}
export function tenruslIsTrustedPeer(tenruslPeer: string | undefined, tenruslCidrs: readonly string[]): boolean {
    const tenruslIp = tenruslParseIp(tenruslPeer);
    if (!tenruslIp)
        return false;
    return tenruslCidrs.some(tenruslCidr => {
        const [tenruslNetwork, tenruslPrefix, ...tenruslRest] = tenruslCidr.split('/');
        const tenruslBase = tenruslParseIp(tenruslNetwork);
        if (tenruslRest.length || !tenruslBase || tenruslBase.bits !== tenruslIp.bits || !/^\d{1,3}$/.test(tenruslPrefix ?? ''))
            return false;
        const tenruslLength = Number(tenruslPrefix);
        if (tenruslLength === 0 || tenruslLength > tenruslIp.bits)
            return false;
        const tenruslShift = BigInt(tenruslIp.bits - tenruslLength);
        return tenruslIp.value >> tenruslShift === tenruslBase.value >> tenruslShift;
    });
}
/** Walk X-Forwarded-For from right to left, trusting only explicitly configured hops.
 * The immediate peer MUST come from the transport, never from a header. A trusted
 * proxy must append/overwrite XFF correctly. Managed edge identity is supplied by its adapter. */
export function tenruslResolveClientIp(tenruslHeaders: TenRuslHeaders, tenruslPeer?: string, tenruslCidrs: readonly string[] = []): string | undefined {
    let tenruslCurrent = tenruslParseIp(tenruslPeer)?.text;
    if (!tenruslCurrent)
        return undefined;
    if (!tenruslIsTrustedPeer(tenruslCurrent, tenruslCidrs))
        return tenruslCurrent;
    const tenruslXff = tenruslNormalizeHeaders(tenruslHeaders)['x-forwarded-for'];
    if (!tenruslXff || tenruslXff.length > 2048)
        return tenruslCurrent;
    const tenruslHops = tenruslXff.split(',');
    if (tenruslHops.length > 32)
        return tenruslCurrent;
    for (let tenruslIndex = tenruslHops.length - 1; tenruslIndex >= 0; tenruslIndex--) {
        if (!tenruslIsTrustedPeer(tenruslCurrent, tenruslCidrs))
            break;
        const tenruslNext = tenruslParseIp(tenruslHops[tenruslIndex].trim());
        if (!tenruslNext)
            return tenruslParseIp(tenruslPeer)?.text;
        tenruslCurrent = tenruslNext.text;
    }
    return tenruslCurrent;
}
export function tenruslExtractIpAddress(tenruslHeaders: TenRuslHeaders, tenruslPeer?: string, tenruslCidrs: readonly string[] = []): string { return tenruslResolveClientIp(tenruslHeaders, tenruslPeer, tenruslCidrs) ?? 'unknown'; }
interface TenRuslRateEntry {
    count: number;
    reset: number;
}
export interface TenRuslRateDecision {
    allowed: boolean;
    remaining: number;
    retryAfter: number;
    reset: number;
}
/** Fixed windows, bounded cardinality, no timer and no eviction of active quotas. */
export class TenRuslRateLimiter {
    private readonly tenruslEntries = new Map<string, TenRuslRateEntry>();
    private readonly tenruslMaxRequests: number;
    private readonly tenruslWindowMs: number;
    private readonly tenruslMaxEntries: number;
    constructor(tenruslMaxRequests = 100, tenruslWindowMs = 60000, tenruslMaxEntries = 10000) {
        if (![tenruslMaxRequests, tenruslWindowMs, tenruslMaxEntries].every(tenruslN => Number.isSafeInteger(tenruslN) && tenruslN > 0) || tenruslMaxRequests > 1000000 || tenruslWindowMs > 86400000 || tenruslMaxEntries > 1000000)
            throw new TypeError('Invalid rate limit');
        this.tenruslMaxRequests = tenruslMaxRequests;
        this.tenruslWindowMs = tenruslWindowMs;
        this.tenruslMaxEntries = tenruslMaxEntries;
    }
    private tenruslKey(tenruslId: string): string { return tenruslParseIp(tenruslId)?.text ?? 'unknown'; }
    consume(tenruslId: string, tenruslCost = 1): TenRuslRateDecision {
        if (!Number.isSafeInteger(tenruslCost) || tenruslCost < 1 || tenruslCost > this.tenruslMaxRequests) throw new TypeError('Invalid rate cost');
        const tenruslNow = Date.now();
        const tenruslKey = this.tenruslKey(tenruslId);
        let tenruslEntry = this.tenruslEntries.get(tenruslKey);
        if (tenruslEntry && tenruslEntry.reset <= tenruslNow) {
            this.tenruslEntries.delete(tenruslKey);
            tenruslEntry = undefined;
        }
        if (!tenruslEntry) {
            // Map insertion order follows window start. Remove expired prefix only.
            for (const [tenruslOldKey, tenruslOld] of this.tenruslEntries) {
                if (tenruslOld.reset > tenruslNow)
                    break;
                this.tenruslEntries.delete(tenruslOldKey);
            }
            if (this.tenruslEntries.size >= this.tenruslMaxEntries) {
                const tenruslReset = this.tenruslEntries.values().next().value?.reset ?? tenruslNow + this.tenruslWindowMs;
                return { allowed: false, remaining: 0, retryAfter: Math.max(1, Math.ceil((tenruslReset - tenruslNow) / 1000)), reset: tenruslReset };
            }
            tenruslEntry = { count: 0, reset: tenruslNow + this.tenruslWindowMs };
            this.tenruslEntries.set(tenruslKey, tenruslEntry);
        }
        const tenruslAllowed = tenruslEntry.count <= this.tenruslMaxRequests - tenruslCost;
        if (tenruslAllowed)
            tenruslEntry.count += tenruslCost;
        return { allowed: tenruslAllowed, remaining: Math.max(0, this.tenruslMaxRequests - tenruslEntry.count), retryAfter: Math.max(1, Math.ceil((tenruslEntry.reset - tenruslNow) / 1000)), reset: tenruslEntry.reset };
    }
    check(tenruslId: string): boolean { return this.consume(tenruslId).allowed; }
    getRemaining(tenruslId: string): number { const tenruslEntry = this.tenruslEntries.get(this.tenruslKey(tenruslId)); return tenruslEntry && tenruslEntry.reset > Date.now() ? Math.max(0, this.tenruslMaxRequests - tenruslEntry.count) : this.tenruslMaxRequests; }
    getResetTime(tenruslId: string): number { const tenruslReset = this.tenruslEntries.get(this.tenruslKey(tenruslId))?.reset ?? 0; return tenruslReset > Date.now() ? tenruslReset : 0; }
    get size(): number { return this.tenruslEntries.size; }
    destroy(): void { this.tenruslEntries.clear(); }
}
export function tenruslIsOriginAllowed(tenruslOrigin: string, tenruslConfig: TenRuslApiConfig): boolean {
    if (!tenruslConfig.cors.enabled || tenruslOrigin.length > 2048)
        return false;
    try {
        const tenruslUrl = new URL(tenruslOrigin);
        if (!['http:', 'https:'].includes(tenruslUrl.protocol) || tenruslUrl.origin !== tenruslOrigin)
            return false;
    }
    catch {
        return false;
    }
    return tenruslConfig.cors.origins.includes('*') || tenruslConfig.cors.origins.includes(tenruslOrigin);
}
export function tenruslGetCorsHeaders(tenruslOrigin: string | undefined, tenruslConfig: TenRuslApiConfig): Record<string, string> {
    if (!tenruslConfig.cors.enabled)
        return {};
    const tenruslHeaders: Record<string, string> = {};
    if (!tenruslConfig.cors.origins.includes('*'))
        tenruslHeaders.vary = 'Origin';
    if (tenruslOrigin && tenruslIsOriginAllowed(tenruslOrigin, tenruslConfig)) {
        tenruslHeaders['access-control-allow-origin'] = tenruslConfig.cors.origins.includes('*') ? '*' : tenruslOrigin;
        if (tenruslConfig.cors.credentials)
            tenruslHeaders['access-control-allow-credentials'] = 'true';
        tenruslHeaders['access-control-expose-headers'] = 'ETag, Content-Disposition, X-TenRusl-Version, X-TenRusl-Data-Version, X-TenRusl-Cache, Content-Digest, Repr-Digest, Retry-After';
    }
    else if (!tenruslOrigin && tenruslConfig.cors.origins.includes('*'))
        tenruslHeaders['access-control-allow-origin'] = '*';
    return tenruslHeaders;
}
/** Bound headers before parsing; transport must also reject oversized request bodies. */
export function tenruslValidateRequestHeaders(tenruslHeaders: TenRuslHeaders): Record<string, string> {
    // Bound raw values before joining header arrays; normalization must not allocate an unbounded string.
    let rawSize=0;const entries=Object.entries(tenruslHeaders);
    if(entries.length>100)throw new TenRuslError('Too many headers','PAYLOAD_TOO_LARGE');
    for(const [name,value] of entries){
        if(name.length>256)throw new TenRuslError('Headers too large','PAYLOAD_TOO_LARGE');
        if(value===undefined)continue;
        const values=Array.isArray(value)?value:[value];
        if(values.length>100)throw new TenRuslError('Too many header values','PAYLOAD_TOO_LARGE');
        let size=0;
        for(const part of values){if(typeof part!=='string')throw new TenRuslValidationError('Invalid header');size+=part.length+2;if(size>16384)throw new TenRuslError('Headers too large','PAYLOAD_TOO_LARGE');}
        rawSize+=name.length+size+4;if(rawSize>32768)throw new TenRuslError('Headers too large','PAYLOAD_TOO_LARGE');
    }
    const tenruslNormalized = tenruslNormalizeHeaders(tenruslHeaders);
    let tenruslSize = 0;
    if (Object.keys(tenruslNormalized).length > 100)
        throw new TenRuslError('Too many headers', 'PAYLOAD_TOO_LARGE');
    for (const [tenruslKey, tenruslValue] of Object.entries(tenruslNormalized)) {
        tenruslSize += tenruslKey.length + tenruslValue.length + 4;
        if (tenruslValue.length > 16384 || tenruslSize > 32768)
            throw new TenRuslError('Headers too large', 'PAYLOAD_TOO_LARGE');
        if (/[\x00-\x08\x0a-\x1f\x7f]/.test(tenruslValue))
            throw new TenRuslValidationError('Invalid header');
    }
    return tenruslNormalized;
}
export type TenRuslTrafficClass = 'standard'|'search'|'download'|'lookup';
export function tenruslTrafficClass(request:TenRuslRequest):TenRuslTrafficClass {
    if(request.method==='OPTIONS')return 'standard';
    const path=new URL(request.url,'http://localhost').pathname.replace(/\/+$/,'');
    if(path==='/api/v1/search')return 'search';
    if(/^\/api\/v1\/download(?:\/|$)/.test(path))return 'download';
    if(/^\/api\/v1\/(?:kode-pos|lookup|rukun-warga|rukun-tetangga|data-quality|versions|openapi\.json)(?:\/|$)/.test(path))return 'lookup';
    return 'standard';
}
export class TenRuslSecurity {
    private readonly tenruslActive={search:0,download:0,lookup:0};
    /** Instance-local, fail closed on saturation. No unbounded wait queue. */
    acquire(request:TenRuslRequest):{timeoutMs:number;release:()=>void} {
        const group=tenruslTrafficClass(request),policy={...TENRUSL_TRAFFIC_DEFAULTS,...this.tenruslConfig.traffic};
        if(group==='standard')return {timeoutMs:policy.requestTimeoutMs,release:()=>{}};
        const cap=group==='search'?policy.searchConcurrency:group==='download'?policy.downloadConcurrency:policy.lookupConcurrency;
        if(this.tenruslActive[group]>=cap)throw new TenRuslError('Traffic concurrency exceeded','SERVICE_UNAVAILABLE');
        this.tenruslActive[group]++;let released=false;
        return {timeoutMs:group==='download'?policy.downloadTimeoutMs:policy.requestTimeoutMs,release:()=>{if(!released){released=true;this.tenruslActive[group]--;}}};
    }

    private readonly tenruslConfig: TenRuslApiConfig;
    private readonly tenruslLimiter: TenRuslRateLimiter;
    constructor(tenruslConfig: TenRuslApiConfig) { this.tenruslConfig = tenruslConfig; this.tenruslLimiter = new TenRuslRateLimiter(tenruslConfig.rateLimit.maxRequests, tenruslConfig.rateLimit.windowMs, tenruslConfig.rateLimit.maxEntries); }
    gate(tenruslRequest: TenRuslRequest, tenruslLanguage: TenRuslSupportedLanguage): TenRuslHttpResponse | null {
        const tenruslConfig = this.tenruslConfig;
        tenruslRequest.signal?.throwIfAborted();
        const tenruslHeaders = tenruslValidateRequestHeaders(tenruslRequest.headers);
        if (!tenruslValidateMethod(tenruslRequest.method, tenruslConfig.allowedMethods))
            return tenruslErrorResponse(new TenRuslError('Method not allowed', 'METHOD_NOT_ALLOWED'), tenruslConfig, tenruslLanguage, 405, { allow: tenruslConfig.allowedMethods.join(', ') });
        if (tenruslHeaders['transfer-encoding'] !== undefined || (tenruslHeaders['content-length'] !== undefined && tenruslHeaders['content-length'] !== '0') || tenruslRequest.body)
            throw new TenRuslValidationError('Request body not allowed');
        if (tenruslConfig.rateLimit.enabled) {
            // A single per-client budget covers all routes; expensive work cannot bypass it
            // by alternating endpoint, method, language, cache flag or trailing slash.
            const tenruslPath = new URL(tenruslRequest.url, 'http://localhost').pathname.replace(/\/$/, '');
            // Per-instance only: provider ingress must enforce cross-instance and bandwidth budgets.
            const wide=tenruslPath==='/api/v1/search'&&tenruslSearchNeedsWideScan(tenruslRequest.query.q??'')&&!['provinsi_id','kabupaten_id','kecamatan_id'].some(key=>tenruslRequest.query[key])&&tenruslRequest.query.level!=='provinsi';
            const group=tenruslTrafficClass(tenruslRequest);
            const tenruslWeight = group==='search' ? (wide?10:5) : group==='download' ? 20 : group==='lookup' ? 3 : 1;
            const tenruslCost = Math.min(tenruslWeight, tenruslConfig.rateLimit.maxRequests);
            const tenruslDecision = this.tenruslLimiter.consume(tenruslRequest.clientId ?? 'unknown', tenruslCost);
            if (!tenruslDecision.allowed)
                return tenruslErrorResponse(new TenRuslError('Rate limited', 'RATE_LIMITED'), tenruslConfig, tenruslLanguage, 429, { 'retry-after': String(tenruslDecision.retryAfter) });
        }
        if (tenruslRequest.method !== 'OPTIONS')
            return null;
        const tenruslOrigin = tenruslHeaders.origin;
        const tenruslRequestedMethod = tenruslHeaders['access-control-request-method'];
        const tenruslRequestedHeaders = tenruslHeaders['access-control-request-headers'];
        const tenruslMethods = tenruslConfig.allowedMethods.filter(tenruslMethod => tenruslConfig.cors.methods.includes(tenruslMethod));
        const tenruslPreflightHeaders: Record<string, string> = { ...tenruslBaseHeaders(tenruslConfig), allow: tenruslConfig.allowedMethods.join(', '), 'cache-control': 'no-store', vary: 'Origin, Access-Control-Request-Method, Access-Control-Request-Headers' };
        if (tenruslOrigin || tenruslRequestedMethod || tenruslRequestedHeaders) {
            const tenruslAllowedHeaders = new Set(tenruslConfig.cors.headers.map(tenruslName => tenruslName.toLowerCase()));
            const tenruslNames = tenruslRequestedHeaders === undefined ? [] : tenruslRequestedHeaders.split(',').map(tenruslName => tenruslName.trim());
            if (!tenruslOrigin || !tenruslIsOriginAllowed(tenruslOrigin, tenruslConfig) || !tenruslRequestedMethod || !tenruslMethods.some(tenruslMethod => tenruslMethod === tenruslRequestedMethod) || tenruslNames.length > 64 || tenruslNames.some(tenruslName => !TENRUSL_TOKEN.test(tenruslName) || !tenruslAllowedHeaders.has(tenruslName.toLowerCase())))
                return tenruslErrorResponse(new TenRuslError('CORS preflight denied', 'INVALID_PARAMETER'), tenruslConfig, tenruslLanguage, 403, { vary: tenruslPreflightHeaders.vary });
            Object.assign(tenruslPreflightHeaders, { 'access-control-allow-methods': tenruslMethods.join(', '), 'access-control-allow-headers': tenruslConfig.cors.headers.join(', '), 'access-control-max-age': '600' });
        }
        return { status: 204, headers: tenruslPreflightHeaders, body: null };
    }
    secureResponse(tenruslRequest: TenRuslRequest, tenruslResponse: TenRuslHttpResponse): TenRuslHttpResponse {
        const tenruslHeaders = tenruslNormalizeHeaders(tenruslResponse.headers);
        let tenruslOrigin: string | undefined;
        try {
            tenruslOrigin = tenruslValidateRequestHeaders(tenruslRequest.headers).origin;
        }
        catch { /* malformed request */ }
        const method = typeof tenruslRequest.method==='string'?tenruslRequest.method.toUpperCase():'';
        for(const key of Object.keys(tenruslHeaders))if(key.startsWith('access-control-')&&!(method==='OPTIONS'&&tenruslResponse.status===204&&['access-control-allow-methods','access-control-allow-headers','access-control-max-age'].includes(key)))delete tenruslHeaders[key];
        const tenruslCors = this.tenruslConfig.cors.methods.some(tenruslMethod => tenruslMethod === method) ? tenruslGetCorsHeaders(tenruslOrigin, this.tenruslConfig) : {};
        const tenruslVary = tenruslCors.vary;
        delete tenruslCors.vary;
        // Custom headers cannot override representation, security, CORS or transport metadata.
        const tenruslCustom = tenruslNormalizeHeaders(this.tenruslConfig.customHeaders);
        for (const [tenruslKey, tenruslValue] of Object.entries(tenruslCustom))
            if (/^x-[a-z0-9-]+$/.test(tenruslKey) && !Object.hasOwn(tenruslHeaders, tenruslKey) && !/^x-(?:tenrusl-|content-type-options$|frame-options$|xss-protection$|request-id$)/.test(tenruslKey) && tenruslValue.length <= 4096 && !/[\x00-\x1f\x7f]/.test(tenruslValue))
                tenruslHeaders[tenruslKey] = tenruslValue;
        Object.assign(tenruslHeaders, tenruslGetSecurityHeaders(), tenruslBaseHeaders(this.tenruslConfig), tenruslCors);
        if (tenruslVary)
            tenruslMergeVary(tenruslHeaders, tenruslVary);
        // Wildcard policy also varies for malformed/opaque origins to prevent cached denial poisoning.
        if (this.tenruslConfig.cors.enabled)
            tenruslMergeVary(tenruslHeaders, 'Origin');
        return { ...tenruslResponse, headers: tenruslHeaders };
    }
}
export { TenRuslRateLimiter as RateLimiter, tenruslGetSecurityHeaders as getSecurityHeaders, tenruslIsOriginAllowed as isOriginAllowed, tenruslGetCorsHeaders as getCorsHeaders, tenruslExtractIpAddress as extractIpAddress, tenruslValidateMethod as validateMethod, tenruslIsSafeMethod as isSafeMethod, tenruslGenerateRequestId as generateRequestId, tenruslGetHstsHeader as getHstsHeader, tenruslEscapeHtml as escapeHtml, tenruslSanitizeId as sanitizeId, tenruslSanitizeSearchQuery as sanitizeSearchQuery, tenruslSanitizeString as sanitizeString };
export { tenruslGenerateETag as generateETag, tenruslHasMatchingETag as hasMatchingETag } from './utils/etag.ts';
export { tenruslGetCacheControlHeader as getCacheControlHeader } from './utils/cache-control.ts';
