/** Bun transport; shared immutable local storage, startup trust and HTTP router. */
import { tenruslResolveClientIp, tenruslIsTrustedPeer } from '../../src/core/security.ts';
import { tenruslCreateLocalRuntime, tenruslPort, tenruslListenHost, tenruslLoadLocalConfig, tenruslVerifyLocalRelease } from '../node/index.ts';
export function tenruslStartBun() {
    const config = tenruslLoadLocalConfig(Bun.env);
    tenruslVerifyLocalRelease(config);
    const runtime = tenruslCreateLocalRuntime(config);
    const server = Bun.serve({ port: tenruslPort(Bun.env.PORT), hostname: tenruslListenHost(Bun.env.HOST), fetch(request, transport) {
        const peer = transport.requestIP(request)?.address;
        const headers = Object.fromEntries(request.headers.entries());
        const secure = new URL(request.url).protocol === 'https:' || (tenruslIsTrustedPeer(peer, config.trustedProxyCidrs ?? []) && request.headers.get('x-forwarded-proto') === 'https');
        return runtime.fetch(request, tenruslResolveClientIp(headers, peer, config.trustedProxyCidrs), secure);
    } });
    if (import.meta.main) {
        let stopping = false;
        const cleanup = () => { process.removeListener('SIGINT', shutdown); process.removeListener('SIGTERM', shutdown); };
        const shutdown = () => {
            if (stopping) return;
            stopping = true;
            const timer = setTimeout(() => { void Promise.resolve(server.stop(true)).catch(() => {}); }, 10000);
            void Promise.resolve(server.stop()).catch(() => { process.exitCode = 1; }).finally(() => { clearTimeout(timer); cleanup(); });
        };
        process.once('SIGINT', shutdown); process.once('SIGTERM', shutdown);
    }
    return server;
}
if (import.meta.main) tenruslStartBun();
