/**
 * TenRusl API - Bun Server Adapter
 * 
 * Adapter untuk Bun HTTP server.
 * Deploy menggunakan bun run atau PM2.
 * 
 * @adapter bun
 */

import * as fs from 'fs';
import * as path from 'path';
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
// Bun Server Entry Point
// ============================================================

const config: ApiConfig = loadConfig();
const router = new TenRuslRouter(config);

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
 * Serve static files
 */
function serveStatic(url: string): Response | null {
  const filePath = path.join(config.publicDir, url);

  // Security: prevent directory traversal
  if (!filePath.startsWith(config.publicDir)) {
    return null;
  }

  // Check if file exists
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    return null;
  }

  // Read and serve file
  try {
    const content = fs.readFileSync(filePath);
    const ext = path.extname(filePath).toLowerCase();
    const contentTypes: Record<string, string> = {
      '.json': 'application/json',
      '.html': 'text/html',
      '.css': 'text/css',
      '.js': 'application/javascript',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.gif': 'image/gif',
      '.svg': 'image/svg+xml',
      '.ico': 'image/x-icon',
    };

    return new Response(content, {
      status: 200,
      headers: {
        'Content-Type': contentTypes[ext] || 'application/octet-stream',
        'Cache-Control': 'public, max-age=3600',
      },
    });
  } catch (error) {
    return null;
  }
}

/**
 * Create Bun server
 */
function createServer() {
  return {
    port: parseInt(process.env.PORT || '3000', 10),
    fetch: async (request: Request): Promise<Response> => {
      try {
        const url = new URL(request.url);

        // API routes
        if (url.pathname.startsWith('/api/')) {
          const query: Record<string, string | undefined> = {};
          url.searchParams.forEach((value, key) => {
            query[key] = value;
          });

          const headers: Record<string, string | string[] | undefined> = {};
          request.headers.forEach((value, key) => {
            headers[key] = value;
          });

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
            true
          );
          Object.assign(responseHeaders, securityHeaders);

          return new Response(result.body, {
            status: result.status,
            headers: responseHeaders,
          });
        }

        // Static files
        const staticResponse = serveStatic(url.pathname);
        if (staticResponse) {
          return staticResponse;
        }

        // 404
        const errResponse = SAFE_ERRORS.NOT_FOUND();
        return new Response(errResponse.body, {
          status: errResponse.status,
          headers: errResponse.headers,
        });
      } catch (error) {
        console.error('Bun server error:', error);
        const errResponse = SAFE_ERRORS.INTERNAL_ERROR();
        return new Response(errResponse.body, {
          status: errResponse.status,
          headers: errResponse.headers,
        });
      }
    },
  };
}

// ============================================================
// Start Server
// ============================================================

const server = createServer();

console.log(`🚀 TenRusl API server running on http://localhost:${server.port}`);
console.log(`📦 Data directory: ${config.dataDir}`);
console.log(`🌐 Public directory: ${config.publicDir}`);

Bun.serve(server);
