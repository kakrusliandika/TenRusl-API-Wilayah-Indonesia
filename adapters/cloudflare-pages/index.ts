/** Pages Advanced Mode: generated _worker.js owns all paths. The ASSETS binding
 * and explicit release version/pin/origin are required, exactly as on Workers. */
import { tenruslCloudflareFetch, type TenRuslWorkerEnv } from '../cloudflare-worker/index.ts';
export interface TenRuslPagesContext { request: Request; env: TenRuslWorkerEnv; }
export function tenruslOnRequest(context: TenRuslPagesContext): Promise<Response> {
    return tenruslCloudflareFetch(context.request, context.env, true);
}
export { tenruslOnRequest as onRequest };
export default { fetch(request: Request, env: TenRuslWorkerEnv): Promise<Response> { return tenruslOnRequest({ request, env }); } };
