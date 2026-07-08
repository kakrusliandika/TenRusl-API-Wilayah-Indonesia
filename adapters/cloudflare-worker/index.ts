/**
 * TenRusl API - Cloudflare Workers Adapter
 * 
 * Adapter untuk Cloudflare Workers dengan Static Assets support.
 * Deploy menggunakan wrangler.
 * 
 * @adapter cloudflare-worker
 */

import { TenRuslRouter } from '../../src/core/tenrusl-router.ts';
import { loadConfig } from '../../src/core/tenrusl-config.ts';
import {
  runSecurityChecks,
  getCompleteResponseHeaders,
  SAFE_ERRORS,
  isBotRequest,
} from '../../src/core/tenrusl-security.ts';
import type { ApiConfig } from '../../src/core/tenrusl-types.ts';

// ============================================================
// Cloudflare Worker Entry Point
// ============================================================

const config: ApiConfig = loadConfig();
let router: TenRuslRouter | null = null;

function getRouter(): TenRuslRouter {
  if (!router) {
    router = new TenRuslRouter(config);
  }
  return router;
}

/**
 * Parse URL query parameters
 */
function parseQuery(url: string): Record<string, string | undefined> {
  const queryString = url.split('?')[1];
  if (!queryString) return {};

  const query: Record<string, string | undefined> = {};
  const pairs = queryString.split('&');

  for (const pair of pairs) {
    const [key, value] = pair.split('=');
    if (key) {
      query[decodeURIComponent(key)] = value ? decodeURIComponent(value) : undefined;
    }
  }

  return query;
}

/**
 * Convert Headers to Record
 */
function headersToRecord(headers: Headers): Record<string, string | string[] | undefined> {
  const record: Record<string, string | string[] | undefined> = {};
  headers.forEach((value, key) => {
    record[key] = value;
  });
  return record;
}

/**
 * Cloudflare Workers fetch handler
 */
export default {
  async fetch(request: Request, env: Record<string, unknown>, ctx: ExecutionContext): Promise<Response> {
    try {
      const routerInstance = getRouter();
      const url = new URL(request.url);

      // Parse query parameters
      const query: Record<string, string | undefined> = {};
      url.searchParams.forEach((value, key) => {
        query[key] = value;
      });

      // Convert headers
      const headers = headersToRecord(request.headers);

      // Security: block dangerous User-Agents
      const ua = headers['user-agent'];
      const uaStr = Array.isArray(ua) ? ua[0] : (typeof ua === 'string' ? ua : undefined);
      if (isBotRequest(uaStr) && url.pathname.startsWith('/api/')) {
        const errResponse = SAFE_ERRORS.NOT_FOUND();
        return new Response(errResponse.body, {
          status: errResponse.status,
          headers: errResponse.headers,
        });
      }

      // Security: comprehensive security checks
      const securityResult = runSecurityChecks(
        request.method,
        url.pathname,
        headers,
        config
      );

      if (!securityResult.safe && securityResult.errorResponse) {
        return new Response(securityResult.errorResponse.body, {
          status: securityResult.errorResponse.status,
          headers: securityResult.errorResponse.headers,
        });
      }

      // Handle request via router
      const result = await routerInstance.handleRequest(
        request.method,
        url.pathname,
        headers,
        query
      );

      // Merge security headers with router response headers
      const responseHeaders = { ...result.headers };
      const securityHeaders = getCompleteResponseHeaders(
        headers['origin'],
        config,
        {
          version: config.version,
          dataVersion: config.dataVersion,
          cacheStatus: (result.headers['X-TenRusl-Cache'] as 'HIT' | 'MISS' | 'BYPASS') || 'MISS',
          requestId: securityResult.requestId,
        },
        url.pathname.startsWith('/api/')
      );
      Object.assign(responseHeaders, securityHeaders);

      // Convert to Response
      return new Response(result.body, {
        status: result.status,
        headers: responseHeaders,
      });
    } catch (error) {
      console.error('Worker error:', error);
      const errResponse = SAFE_ERRORS.INTERNAL_ERROR();
      return new Response(errResponse.body, {
        status: errResponse.status,
        headers: errResponse.headers,
      });
    }
  },
};

// ============================================================
// Types (for TypeScript compilation)
// ============================================================

interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}
