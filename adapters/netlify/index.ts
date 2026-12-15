/** TenRusl Netlify Edge adapter. Deployment must discover this file via the configured
 * edge-functions directory and route declarations. No local filesystem access. */
import { tenruslCreateRemoteRuntime, tenruslIsApiPath, tenruslTransportError, type TenRuslFetchRuntime } from '../cloudflare-worker/index.ts';
import { tenruslResolveClientIp } from '../../src/core/security.ts';
interface TenRuslNetlifyContext { ip?: string; }
interface TenRuslNetlifyEnvironment { env: { get(tenruslName: string): string | undefined }; }
const TENRUSL_NETLIFY_KEYS = ['NODE_ENV', 'TENRUSL_ASSET_ORIGIN', 'TENRUSL_APP_NAME', 'TENRUSL_VERSION', 'TENRUSL_DATA_VERSION', 'TENRUSL_RELEASE_CHECKSUM_SHA256', 'TENRUSL_MAX_QUERY_LENGTH', 'TENRUSL_MAX_SEARCH_RESULTS', 'TENRUSL_CACHE_ENABLED', 'TENRUSL_CACHE_TTL', 'TENRUSL_CACHE_MAX_SIZE', 'TENRUSL_CACHE_MAX_BYTES', 'TENRUSL_CORS_ENABLED', 'TENRUSL_CORS_ORIGINS', 'TENRUSL_RATE_LIMIT_ENABLED', 'TENRUSL_RATE_LIMIT_MAX_REQUESTS', 'TENRUSL_RATE_LIMIT_WINDOW_MS', 'TENRUSL_RATE_LIMIT_MAX_ENTRIES', 'TENRUSL_SEARCH_CONCURRENCY', 'TENRUSL_DOWNLOAD_CONCURRENCY', 'TENRUSL_LOOKUP_CONCURRENCY', 'TENRUSL_REQUEST_TIMEOUT_MS', 'TENRUSL_DOWNLOAD_TIMEOUT_MS'] as const;
let tenruslRuntime: TenRuslFetchRuntime | undefined;
export default async function tenruslNetlify(tenruslRequest: Request, tenruslContext: TenRuslNetlifyContext): Promise<Response> {
    try {
        if (!tenruslIsApiPath(new URL(tenruslRequest.url).pathname)) return tenruslTransportError(tenruslRequest.method, 404);
        if (!tenruslRuntime) {
            const tenruslPlatform = (globalThis as typeof globalThis & { Netlify?: TenRuslNetlifyEnvironment }).Netlify;
            if (!tenruslPlatform) throw new Error('Missing Netlify runtime');
            const tenruslEnv = Object.fromEntries(TENRUSL_NETLIFY_KEYS.map(tenruslKey => [tenruslKey, tenruslPlatform.env.get(tenruslKey)]));
            tenruslRuntime = tenruslCreateRemoteRuntime(tenruslEnv);
        }
        return await tenruslRuntime.fetch(tenruslRequest, tenruslResolveClientIp({}, tenruslContext.ip), new URL(tenruslRequest.url).protocol === 'https:');
    } catch { return tenruslTransportError(tenruslRequest.method); }
}

/** Native inline route declaration, effective only after edge directory discovery. */
const tenruslNetlifyConfig = { path: ['/api', '/api/*'] };
export { tenruslNetlifyConfig as config };
