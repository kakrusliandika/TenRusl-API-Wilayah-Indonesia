/** TenRusl Vercel Node function. Dataset is served from an explicitly configured
 * immutable HTTPS static origin; no dataset bundle or request-controlled upstream. */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { tenruslCreateRemoteRuntime, tenruslTransportError } from '../cloudflare-worker/index.ts';
import { tenruslCreateNodeHandler, type TenRuslNodeHandler } from '../node/index.ts';
let tenruslHandler: TenRuslNodeHandler | undefined;
export default async function tenruslVercel(tenruslReq: IncomingMessage, tenruslRes: ServerResponse): Promise<void> {
    try {
        tenruslHandler ??= tenruslCreateNodeHandler(tenruslCreateRemoteRuntime(process.env));
        await tenruslHandler(tenruslReq, tenruslRes);
    } catch {
        if (tenruslRes.headersSent) { tenruslRes.destroy(); return; }
        const tenruslResponse = tenruslTransportError(tenruslReq.method ?? 'GET');
        tenruslRes.writeHead(tenruslResponse.status, Object.fromEntries(tenruslResponse.headers.entries()));
        tenruslRes.end(tenruslReq.method === 'HEAD' ? undefined : await tenruslResponse.text());
    }
}
