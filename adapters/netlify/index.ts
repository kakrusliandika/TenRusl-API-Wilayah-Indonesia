/**
 * TenRusl API - Netlify Edge Functions Adapter
 * 
 * Adapter untuk Netlify Edge Functions.
 * Deploy menggunakan netlify CLI atau git integration.
 * 
 * @adapter netlify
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
// Netlify Edge Function Entry Point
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
 * Netlify Edge Function handler
 * File: netlify/edge-functions/api.ts
 */
export default async (request: Request): Promise<Response> => {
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
    if (isBotRequest(uaStr)) {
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

    // Merge security headers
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
    console.error('Netlify Edge Function error:', error);
    const errResponse = SAFE_ERRORS.INTERNAL_ERROR();
    return new Response(errResponse.body, {
      status: errResponse.status,
      headers: errResponse.headers,
    });
  }
};

/**
 * Netlify Edge Function config
 */
export const config = {
  path: '/api/*',
};
