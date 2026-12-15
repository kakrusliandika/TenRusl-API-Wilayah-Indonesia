/** TenRusl Deno adapter. Native read-only Deno filesystem and Deno.serve transport.
 * Grant read permission only for the public/data roots, net for the listener and env for configured keys. */
import { tenruslResolveClientIp, tenruslIsTrustedPeer } from '../../src/core/security.ts';
import { tenruslCreateLocalRuntime, tenruslPort, tenruslListenHost, tenruslLoadLocalConfig, tenruslVerifyLocalRelease, type TenRuslLocalFs } from '../node/index.ts';
const TENRUSL_DENO_FS: TenRuslLocalFs = {
    async stat(tenruslPath) { const tenruslStat = await Deno.lstat(tenruslPath); return { isFile: tenruslStat.isFile, isDirectory: tenruslStat.isDirectory, isSymlink: tenruslStat.isSymlink }; },
    realpath: (tenruslPath) => Deno.realPath(tenruslPath),
    async open(tenruslPath) { const tenruslFile = await Deno.open(tenruslPath, { read: true }); try { if (!(await tenruslFile.stat()).isFile) throw new Error('Not a file'); } catch (tenruslError) { tenruslFile.close(); throw tenruslError; } return { read: (tenruslBuffer) => tenruslFile.read(tenruslBuffer), async close() { tenruslFile.close(); } }; },
    missing: (tenruslError) => tenruslError instanceof Deno.errors.NotFound,
};
const TENRUSL_DENO_ENV_KEYS = ['NODE_ENV', 'PORT', 'HOST', 'TENRUSL_APP_NAME', 'TENRUSL_VERSION', 'TENRUSL_DATA_VERSION', 'TENRUSL_RELEASE_CHECKSUM_SHA256', 'TENRUSL_PUBLIC_DIR', 'TENRUSL_DATA_DIR', 'TENRUSL_MAX_QUERY_LENGTH', 'TENRUSL_MAX_SEARCH_RESULTS', 'TENRUSL_TRUSTED_PROXY_CIDRS', 'TENRUSL_CACHE_ENABLED', 'TENRUSL_CACHE_TTL', 'TENRUSL_CACHE_MAX_SIZE', 'TENRUSL_CACHE_MAX_BYTES', 'TENRUSL_CORS_ENABLED', 'TENRUSL_CORS_ORIGINS', 'TENRUSL_RATE_LIMIT_ENABLED', 'TENRUSL_RATE_LIMIT_MAX_REQUESTS', 'TENRUSL_RATE_LIMIT_WINDOW_MS', 'TENRUSL_RATE_LIMIT_MAX_ENTRIES', 'TENRUSL_SEARCH_CONCURRENCY', 'TENRUSL_DOWNLOAD_CONCURRENCY', 'TENRUSL_LOOKUP_CONCURRENCY', 'TENRUSL_REQUEST_TIMEOUT_MS', 'TENRUSL_DOWNLOAD_TIMEOUT_MS'] as const;
export function tenruslStartDeno() {
    const env = Object.fromEntries(TENRUSL_DENO_ENV_KEYS.map(key => [key, Deno.env.get(key)]));
    const config = tenruslLoadLocalConfig(env);
    tenruslVerifyLocalRelease(config);
    const runtime = tenruslCreateLocalRuntime(config, TENRUSL_DENO_FS);
    const abort = new AbortController();
    const server = Deno.serve({ port: tenruslPort(env.PORT), hostname: tenruslListenHost(env.HOST), signal: abort.signal }, (request, info) => {
        const peer = 'hostname' in info.remoteAddr ? info.remoteAddr.hostname : undefined;
        const headers = Object.fromEntries(request.headers.entries());
        const secure = new URL(request.url).protocol === 'https:' || (tenruslIsTrustedPeer(peer, config.trustedProxyCidrs ?? []) && request.headers.get('x-forwarded-proto') === 'https');
        return runtime.fetch(request, tenruslResolveClientIp(headers, peer, config.trustedProxyCidrs), secure);
    });
    if (import.meta.main) {
        const signals: Deno.Signal[] = [];
        let stopping = false;
        const cleanup = () => { for (const signal of signals.splice(0)) Deno.removeSignalListener(signal, shutdown); };
        const shutdown = () => {
            if (stopping) return;
            stopping = true;
            const timer = setTimeout(() => abort.abort(), 10000);
            void server.shutdown().catch(() => abort.abort()).finally(() => { clearTimeout(timer); cleanup(); });
        };
        for (const signal of (Deno.build.os === 'windows' ? ['SIGINT'] : ['SIGINT', 'SIGTERM']) as Deno.Signal[]) {
            Deno.addSignalListener(signal, shutdown); signals.push(signal);
        }
        void server.finished.then(cleanup, cleanup);
    }
    return server;
}
if (import.meta.main) tenruslStartDeno();
