/**
 * TenRusl API - Deno Deploy Adapter
 * 
 * Adapter untuk Deno Deploy atau Deno server standalone.
 * Deploy menggunakan deployctl atau deno run.
 * 
 * @adapter deno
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
// Deno Serve Entry Point
// ============================================================

const config: ApiConfig = loadConfig();
const router = new TenRuslRouter(config);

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
 * Deno serve handler
 */
async function handler(request: Request): Promise<Response> {
  try {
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
    const result = await router.handleRequest(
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
    console.error('Deno handler error:', error);
    const errResponse = SAFE_ERRORS.INTERNAL_ERROR();
    return new Response(errResponse.body, {
      status: errResponse.status,
      headers: errResponse.headers,
    });
  }
}

// ============================================================
// Deno.serve (Deno 1.25+)
// ============================================================

const port = parseInt(Deno.env.get('PORT') || '8000', 10);

Deno.serve({ port }, handler);
