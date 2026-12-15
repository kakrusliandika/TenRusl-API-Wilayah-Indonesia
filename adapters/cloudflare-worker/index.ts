/** TenRusl Workers adapter and shared Fetch transport. No Node filesystem dependency. */
import { tenruslCreateConfig, tenruslValidateAssetOrigin, type TenRuslEnv } from '../../src/core/config.ts';
import { TenRuslRouter } from '../../src/core/router.ts';
import { tenruslCreatePortableSha256 } from '../../src/core/data-reader.ts';
import { tenruslBuildFrontendCsp, tenruslGetSecurityHeaders, tenruslGetHstsHeader, tenruslResolveClientIp } from '../../src/core/security.ts';
import type { TenRuslApiConfig, TenRuslStorageObject, TenRuslStorageProvider, TenRuslSha256 } from '../../src/core/types.ts';

export interface TenRuslAssetBinding { fetch(tenruslRequest: Request): Promise<Response>; }
export interface TenRuslWorkerEnv extends Record<string, unknown> { ASSETS: TenRuslAssetBinding; }
export type TenRuslAssetFetch = (tenruslPath: string, tenruslMethod: 'GET' | 'HEAD', tenruslSignal?: AbortSignal) => Promise<Response>;
const TENRUSL_READ_LIMIT = 1024 * 1024;
import { TENRUSL_FRONTEND_FILES, TENRUSL_FRONTEND_ROUTES } from '../../src/core/frontend-inventory.ts';
const TENRUSL_PUBLIC_FILES = new Set(TENRUSL_FRONTEND_FILES);

/** Reject ambiguous encodings, traversal, dotfiles and platform-specific path syntax. */
export function tenruslSafeAssetKey(tenruslKey: string): string {
    if (tenruslKey.length > 512 || !tenruslKey.split('/').every(tenruslPart => /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(tenruslPart) && !tenruslPart.endsWith('.') && !/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(tenruslPart)))
        throw new TypeError('Invalid asset key');
    return tenruslKey;
}
export function tenruslIsApiPath(tenruslPath: string): boolean { return tenruslPath === '/api' || tenruslPath.startsWith('/api/'); }
export function tenruslPublicKey(tenruslPath: string): string | null {
    if (Object.hasOwn(TENRUSL_FRONTEND_ROUTES,tenruslPath)) return TENRUSL_FRONTEND_ROUTES[tenruslPath];
    if (!tenruslPath.endsWith('/') && Object.hasOwn(TENRUSL_FRONTEND_ROUTES,tenruslPath+'/')) return TENRUSL_FRONTEND_ROUTES[tenruslPath+'/'];
    if (!tenruslPath.startsWith('/')) return null;
    try {
        const tenruslKey = tenruslSafeAssetKey(tenruslPath.slice(1));
        return TENRUSL_PUBLIC_FILES.has(tenruslKey) ? tenruslKey : null;
    } catch { return null; }
}
export function tenruslMime(tenruslKey: string): string {
    if (tenruslKey.endsWith('.css')) return 'text/css; charset=utf-8';
    if (tenruslKey.endsWith('.js')) return 'text/javascript; charset=utf-8';
    if (tenruslKey.endsWith('.html')) return 'text/html; charset=utf-8';
    if (tenruslKey.endsWith('.json')) return 'application/json; charset=utf-8';
    if (tenruslKey.endsWith('.ndjson')) return 'application/x-ndjson; charset=utf-8';
    if (tenruslKey.endsWith('.csv')) return 'text/csv; charset=utf-8';
    if (tenruslKey.endsWith('.svg')) return 'image/svg+xml';
    if (tenruslKey.endsWith('.xml')) return 'application/xml; charset=utf-8';
    if (tenruslKey.endsWith('.webmanifest')) return 'application/manifest+json';
    return 'text/plain; charset=utf-8';
}
export async function tenruslReadBounded(tenruslStream: ReadableStream<Uint8Array>, tenruslLimit = TENRUSL_READ_LIMIT, tenruslSignal?: AbortSignal): Promise<Uint8Array> {
    const tenruslReader = tenruslStream.getReader();
    const tenruslChunks: Uint8Array[] = []; let tenruslSize = 0;
    const tenruslAbort = () => { void tenruslReader.cancel().catch(() => {}); };
    tenruslSignal?.addEventListener('abort', tenruslAbort, { once: true });
    try {
        while (true) {
            tenruslSignal?.throwIfAborted();
            const tenruslItem = await tenruslReader.read();
            tenruslSignal?.throwIfAborted();
            if (tenruslItem.done) break;
            tenruslSize += tenruslItem.value.byteLength;
            if (tenruslSize > tenruslLimit) throw new RangeError('Asset exceeds read budget');
            tenruslChunks.push(tenruslItem.value);
        }
        const tenruslBytes = new Uint8Array(tenruslSize); let tenruslOffset = 0;
        for (const tenruslChunk of tenruslChunks) { tenruslBytes.set(tenruslChunk, tenruslOffset); tenruslOffset += tenruslChunk.byteLength; }
        return tenruslBytes;
    } finally { tenruslSignal?.removeEventListener('abort', tenruslAbort); await tenruslReader.cancel().catch(() => {}); tenruslReader.releaseLock(); }
}
/** No redirects, cookies, request-supplied hosts or arbitrary external URLs. */
export function tenruslRemoteAssets(tenruslOrigin: unknown, tenruslFetch: typeof fetch = fetch): TenRuslAssetFetch {
    const origin=tenruslValidateAssetOrigin(tenruslOrigin);
    return (tenruslPath, tenruslMethod, tenruslSignal) => tenruslFetch(new URL(tenruslPath === 'index.html' ? '/' : '/' + tenruslSafeAssetKey(tenruslPath), origin), { method: tenruslMethod, redirect: 'error', credentials: 'omit', signal: tenruslSignal });
}
export class TenRuslFetchStorage implements TenRuslStorageProvider {
    private readonly tenruslFetch: TenRuslAssetFetch;
    private readonly tenruslPrefix: string;
    constructor(tenruslFetch: TenRuslAssetFetch, tenruslPrefix: string) { this.tenruslFetch = tenruslFetch; this.tenruslPrefix = tenruslSafeAssetKey(tenruslPrefix); }
    private async tenruslGet(tenruslKey: string, tenruslMethod: 'GET' | 'HEAD', tenruslSignal?: AbortSignal): Promise<Response | null> {
        tenruslSignal?.throwIfAborted();
        const tenruslResponse = await this.tenruslFetch(`${this.tenruslPrefix}/${tenruslSafeAssetKey(tenruslKey)}`, tenruslMethod, tenruslSignal);
        if (tenruslResponse.status === 404) { await tenruslResponse.body?.cancel(); return null; }
        // Reject HTML fallbacks and redirects. CDN compression is handled by the Fetch runtime.
        const tenruslType = tenruslResponse.headers.get('content-type') ?? '';
        if (tenruslResponse.status !== 200 || /(?:text\/html|application\/xhtml)/i.test(tenruslType) || tenruslResponse.redirected) { await tenruslResponse.body?.cancel(); throw new Error('Asset unavailable'); }
        if (tenruslSignal?.aborted) { await tenruslResponse.body?.cancel(); tenruslSignal.throwIfAborted(); }
        return tenruslResponse;
    }
    createSha256():TenRuslSha256 {
        // Cloudflare native streaming digest (no Node compatibility flag required).
        const DigestStream=(crypto as Crypto&{DigestStream?:new(algorithm:string)=>WritableStream<Uint8Array>&{digest:Promise<ArrayBuffer>}}).DigestStream;
        if(!DigestStream)return tenruslCreatePortableSha256();
        const stream=new DigestStream('SHA-256'),writer=stream.getWriter();
        // Consume rejected digest promises even when cancellation happens before finish.
        void stream.digest.catch(()=>{});
        return {update:bytes=>writer.write(bytes),async finish(){try{await writer.close();return Array.from(new Uint8Array(await stream.digest),byte=>byte.toString(16).padStart(2,'0')).join('');}finally{writer.releaseLock();}},async abort(){try{await writer.abort();}finally{try{writer.releaseLock();}catch{/* already released */}}}};
    }
    async exists(tenruslKey: string, tenruslSignal?: AbortSignal): Promise<boolean> { const tenruslResponse = await this.tenruslGet(tenruslKey, 'HEAD', tenruslSignal); await tenruslResponse?.body?.cancel(); return tenruslResponse !== null; }
    async open(tenruslKey: string, tenruslSignal?: AbortSignal): Promise<ReadableStream<Uint8Array> | null> { const tenruslResponse = await this.tenruslGet(tenruslKey, 'GET', tenruslSignal); if (!tenruslResponse) return null; if (!tenruslResponse.body) throw new Error('Missing asset body'); return tenruslResponse.body; }
    async read(tenruslKey: string, tenruslSignal?: AbortSignal): Promise<TenRuslStorageObject | null> { const tenruslResponse = await this.tenruslGet(tenruslKey, 'GET', tenruslSignal); if (!tenruslResponse) return null; if (!tenruslResponse.body) throw new Error('Missing asset body'); return { bytes: await tenruslReadBounded(tenruslResponse.body, TENRUSL_READ_LIMIT, tenruslSignal), etag: tenruslResponse.headers.get('etag') ?? undefined, contentType: tenruslResponse.headers.get('content-type') ?? undefined }; }
}
export function tenruslTransportError(tenruslMethod: string, tenruslStatus = 503): Response {
    return new Response(tenruslMethod === 'HEAD' ? null : JSON.stringify({ success: false, error: { code: tenruslStatus === 404 ? 'NOT_FOUND' : tenruslStatus === 405 ? 'METHOD_NOT_ALLOWED' : tenruslStatus === 400 ? 'INVALID_PARAMETER' : 'SERVICE_UNAVAILABLE' } }), { status: tenruslStatus, headers: { ...tenruslGetSecurityHeaders(), 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...(tenruslStatus === 405 ? { allow: 'GET, HEAD' } : {}) } });
}
/** Exact public inventory. Unknown document routes return a real HTML 404;
 * private, encoded, and asset-like routes never reach storage. */
export async function tenruslServePublic(tenruslPath: string, tenruslMethod: string, tenruslAssets: TenRuslAssetFetch, tenruslSignal?: AbortSignal, tenruslHttps = false): Promise<Response> {
    if (tenruslMethod !== 'GET' && tenruslMethod !== 'HEAD') return tenruslTransportError(tenruslMethod, 405);
    let key = tenruslPublicKey(tenruslPath);
    if (!key) {
        if (/^\/(?:data|assets)(?:\/|$)/i.test(tenruslPath)||!/^(?:\/[A-Za-z0-9_-]+)+\/?$/.test(tenruslPath)||tenruslPath.length>512) return tenruslTransportError(tenruslMethod,404);
        key='404.html';
    }
    const html=key.endsWith('.html'), status=key==='404.html'?404:200;
    const response=await tenruslAssets(key,html?'GET':tenruslMethod,tenruslSignal);
    if(response.redirected||(response.status!==200&&!(status===404&&response.status===404&&/text\/html/i.test(response.headers.get('content-type')??'')))){await response.body?.cancel();return tenruslTransportError(tenruslMethod,response.status===404?404:503);}
    if(html !== /(?:text\/html|application\/xhtml)/i.test(response.headers.get('content-type')??'')){await response.body?.cancel();return tenruslTransportError(tenruslMethod,404);}
    const headers=new Headers({...tenruslGetSecurityHeaders(),...tenruslGetHstsHeader(tenruslHttps),'content-type':tenruslMime(key),'cache-control':status===404?'no-store':html?'no-cache':'public, max-age=300'});
    if(html){
        if(!response.body)throw new Error('Missing HTML body');
        const text=new TextDecoder('utf-8',{fatal:true}).decode(await tenruslReadBounded(response.body,TENRUSL_READ_LIMIT,tenruslSignal));
        headers.set('content-security-policy',await tenruslBuildFrontendCsp(text));
        return new Response(tenruslMethod==='HEAD'?null:text,{status,headers});
    }
    if(tenruslMethod==='HEAD'){await response.body?.cancel();return new Response(null,{status,headers});}
    return new Response(response.body,{status,headers});
}
export interface TenRuslFetchRuntime { router: TenRuslRouter; config: TenRuslApiConfig; fetch(tenruslRequest: Request, tenruslClientId?: string, tenruslHttps?: boolean): Promise<Response>; }
export function tenruslCreateFetchRuntime(tenruslConfig: TenRuslApiConfig, tenruslStorage: TenRuslStorageProvider, tenruslAssets: TenRuslAssetFetch): TenRuslFetchRuntime {
    const tenruslRouter = new TenRuslRouter(tenruslConfig, tenruslStorage);
    return { router: tenruslRouter, config: tenruslConfig, async fetch(tenruslRequest, tenruslClientId, tenruslHttps = false) {
        try {
            const tenruslPath = new URL(tenruslRequest.url).pathname;
            if (!tenruslIsApiPath(tenruslPath)) return await tenruslServePublic(tenruslPath, tenruslRequest.method, tenruslAssets, tenruslRequest.signal, tenruslHttps);
            const tenruslResponse = await tenruslRouter.fetch(tenruslRequest, tenruslClientId);
            const tenruslHeaders = new Headers(tenruslResponse.headers);
            for (const [tenruslName, tenruslValue] of Object.entries(tenruslGetHstsHeader(tenruslHttps))) tenruslHeaders.set(tenruslName, tenruslValue);
            return new Response(tenruslResponse.body, { status: tenruslResponse.status, headers: tenruslHeaders });
        } catch { return tenruslTransportError(tenruslRequest.method); }
    } };
}
export function tenruslEdgeConfig(env: TenRuslEnv): TenRuslApiConfig {
    if (typeof env.TENRUSL_DATA_VERSION !== 'string' || !env.TENRUSL_DATA_VERSION.trim()) throw new TypeError('Explicit TENRUSL_DATA_VERSION required for edge deployment');
    // Edge storage always uses data/<version>, not arbitrary filesystem overrides.
    if (env.TENRUSL_DATA_DIR !== undefined || env.TENRUSL_PUBLIC_DIR !== undefined) throw new TypeError('Local storage overrides are unsupported on edge');
    return tenruslCreateConfig({ environment: 'edge' }, env);
}
/** Serverless adapters fetch only the pinned dataset from a dedicated origin.
 * Frontend assets are served by the provider's separate generated static output. */
export function tenruslCreateRemoteRuntime(env: TenRuslEnv): TenRuslFetchRuntime {
    const config = tenruslEdgeConfig(env);
    const remote = tenruslRemoteAssets(env.TENRUSL_ASSET_ORIGIN);
    const prefix = `data/${config.dataVersion}/`;
    const assets: TenRuslAssetFetch = (key, method, signal) => key.startsWith(prefix)
        ? remote(key, method, signal) : Promise.resolve(new Response(null, { status: 404 }));
    return tenruslCreateFetchRuntime(config, new TenRuslFetchStorage(assets, `data/${config.dataVersion}`), assets);
}
export function tenruslCreateEdgeRuntime(tenruslEnv: TenRuslEnv, tenruslAssets: TenRuslAssetFetch): TenRuslFetchRuntime {
    const tenruslConfig = tenruslEdgeConfig(tenruslEnv);
    return tenruslCreateFetchRuntime(tenruslConfig, new TenRuslFetchStorage(tenruslAssets, `data/${tenruslConfig.dataVersion}`), tenruslAssets);
}
const tenruslWorkers = new WeakMap<TenRuslWorkerEnv, TenRuslFetchRuntime>();
const tenruslPages = new WeakMap<TenRuslWorkerEnv, TenRuslFetchRuntime>();
export function tenruslWorkerRuntime(tenruslEnv: TenRuslWorkerEnv, pagesMode = false): TenRuslFetchRuntime {
    const runtimes = pagesMode ? tenruslPages : tenruslWorkers;
    let tenruslRuntime = runtimes.get(tenruslEnv);
    if (!tenruslRuntime) {
        if (!tenruslEnv.ASSETS || typeof tenruslEnv.ASSETS.fetch !== 'function') throw new TypeError('Missing ASSETS binding');
        const config=tenruslEdgeConfig(tenruslEnv);
        const version=config.dataVersion;
        const local: TenRuslAssetFetch = (key, method, signal) => {
            signal?.throwIfAborted();
            const safe = tenruslSafeAssetKey(key);
            const assetPath = pagesMode && (safe === 'index.html' || safe.endsWith('/index.html')) ? safe.slice(0, -'index.html'.length) : safe;
            return tenruslEnv.ASSETS.fetch(new Request(`https://tenrusl.invalid/${assetPath}`, { method, redirect: 'manual', signal }));
        };
        const remote = tenruslRemoteAssets(tenruslEnv.TENRUSL_ASSET_ORIGIN);
        const origin = tenruslValidateAssetOrigin(tenruslEnv.TENRUSL_ASSET_ORIGIN);
        const prefix = `data/${version}/`;
        // Cache only a successfully parsed generated routing snapshot; request cancellation
        // is not shared across callers. No fallback to arbitrary paths or origins.
        let routes: ReadonlyMap<string,number> | undefined;
        async function getRoutes(signal?:AbortSignal): Promise<ReadonlyMap<string,number>> {
            if(routes) return routes;
            const response=await local('distribution-routing.json','GET',signal);
            if(response.status!==200||response.redirected||!response.body){await response.body?.cancel();throw new Error('Distribution routing unavailable');}
            const parsed:unknown=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await tenruslReadBounded(response.body,64*1024,signal)));
            if(!parsed||typeof parsed!=='object')throw new Error('Invalid distribution routing');
            const snapshot=parsed as {version?:unknown;origin?:unknown;checksum_sha256?:unknown;entries?:unknown};
            if(snapshot.version!==version||snapshot.origin!==origin||snapshot.checksum_sha256!==config.releaseChecksumSha256||!Array.isArray(snapshot.entries)||snapshot.entries.length>32)throw new Error('Distribution routing mismatch');
            const result=new Map<string,number>();
            for(const entry of snapshot.entries){
                if(!entry||typeof entry.path!=='string'||!/^((download\/(?:all\.(?:min\.json|ndjson|csv)|(?:provinsi|kabupaten|kecamatan|kelurahan)\.json))|tree\.json)$/.test(entry.path)||typeof entry.sha256!=='string'||!/^([a-f0-9]{64})$/.test(entry.sha256)||!Number.isSafeInteger(entry.bytes)||entry.bytes<1||entry.bytes>64*1024*1024||result.has(entry.path))throw new Error('Invalid distribution entry');
                result.set(entry.path,entry.bytes);
            }
            for(const key of ['download/all.min.json','download/all.csv','download/all.ndjson'])if(!result.has(key))throw new Error('Missing distribution entry');
            routes=result;return result;
        }
        const tenruslAssets:TenRuslAssetFetch=async(key,method,signal)=>{
            if(!key.startsWith(prefix))return local(key,method,signal);
            const relative=key.slice(prefix.length);
            if(!relative.startsWith('download/')&&relative!=='tree.json')return local(key,method,signal);
            const expected=(await getRoutes(signal)).get(relative);
            if(expected===undefined)return new Response(null,{status:404});
            const response=await remote(key,method,signal);
            if(response.status!==200||response.redirected||/text\/html|application\/xhtml/i.test(response.headers.get('content-type')??'')){await response.body?.cancel();throw new Error('Distribution origin unavailable');}
            const length=response.headers.get('content-length');
            if(!response.headers.has('content-encoding')&&length!==null&&Number(length)!==expected){await response.body?.cancel();throw new Error('Distribution size mismatch');}
            if(method==='HEAD'){await response.body?.cancel();return new Response(null,{headers:response.headers});}
            if(!response.body)throw new Error('Missing distribution body');
            return response;
        };
        tenruslRuntime = tenruslCreateFetchRuntime(config, new TenRuslFetchStorage(tenruslAssets, `data/${version}`), tenruslAssets); runtimes.set(tenruslEnv, tenruslRuntime);
    }
    return tenruslRuntime;
}
/** CF-Connecting-IP is trusted ONLY at Cloudflare's managed ingress. Never reuse this handler on arbitrary ingress. */
export async function tenruslCloudflareFetch(tenruslRequest: Request, tenruslEnv: TenRuslWorkerEnv, pagesMode = false): Promise<Response> {
    try { if(/^\/data(?:\/|$)/.test(new URL(tenruslRequest.url).pathname))return tenruslTransportError(tenruslRequest.method,404); return await tenruslWorkerRuntime(tenruslEnv,pagesMode).fetch(tenruslRequest, tenruslResolveClientIp({}, tenruslRequest.headers.get('cf-connecting-ip') ?? undefined), new URL(tenruslRequest.url).protocol === 'https:'); }
    catch { return tenruslTransportError(tenruslRequest.method); }
}
export default { fetch: (request:Request,env:TenRuslWorkerEnv)=>tenruslCloudflareFetch(request,env,false) };
