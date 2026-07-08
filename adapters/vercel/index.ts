/**
 * TenRusl API - Vercel Functions Adapter
 * 
 * Adapter untuk Vercel Serverless Functions.
 * Deploy menggunakan vercel CLI atau git integration.
 * 
 * @adapter vercel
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
import type { VercelRequest, VercelResponse } from '@vercel/node';

// ============================================================
// Vercel Serverless Function Entry Point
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
 * Vercel Serverless Function handler
 * File: api/index.ts
 */
export default async function handler(
  req: VercelRequest,
  res: VercelResponse
): Promise<void> {
  try {
    const routerInstance = getRouter();

    // Convert Vercel request to generic format
    const query: Record<string, string | undefined> = {};
    if (req.query) {
      for (const [key, value] of Object.entries(req.query)) {
        query[key] = Array.isArray(value) ? value[0] : value;
      }
    }

    const headers = req.headers as Record<string, string | string[] | undefined>;

    // Security: block dangerous User-Agents on API endpoints
    const ua = headers['user-agent'];
    const uaStr = Array.isArray(ua) ? ua[0] : (typeof ua === 'string' ? ua : undefined);
    if (isBotRequest(uaStr) && (req.url || '/').startsWith('/api/')) {
      const errResponse = SAFE_ERRORS.NOT_FOUND();
      res.writeHead(errResponse.status, errResponse.headers);
      res.end(errResponse.body);
      return;
    }

    // Security: comprehensive security checks
    const securityResult = runSecurityChecks(
      req.method || 'GET',
      req.url || '/',
      headers,
      config
    );

    if (!securityResult.safe && securityResult.errorResponse) {
      res.writeHead(securityResult.errorResponse.status, securityResult.errorResponse.headers);
      res.end(securityResult.errorResponse.body);
      return;
    }

    // Handle request via router
    const result = await routerInstance.handleRequest(
      req.method || 'GET',
      req.url || '/',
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
      (req.url || '/').startsWith('/api/')
    );
    Object.assign(responseHeaders, securityHeaders);

    // Send response
    res.writeHead(result.status, responseHeaders);
    res.end(result.body);
  } catch (error) {
    console.error('Vercel handler error:', error);
    const errResponse = SAFE_ERRORS.INTERNAL_ERROR();
    res.writeHead(errResponse.status, errResponse.headers);
    res.end(errResponse.body);
  }
}
