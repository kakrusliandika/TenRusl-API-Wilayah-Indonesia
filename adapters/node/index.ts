/**
 * TenRusl API - Node.js Server Adapter
 * 
 * Adapter untuk Node.js HTTP server.
 * Deploy menggunakan node server atau PM2.
 * 
 * @adapter node
 */

import * as http from 'http';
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
// Node.js Server Entry Point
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
function serveStatic(req: http.IncomingMessage, res: http.ServerResponse): boolean {
  const url = req.url || '/';
  const filePath = path.join(config.publicDir, url);

  // Security: prevent directory traversal
  if (!filePath.startsWith(config.publicDir)) {
    return false;
  }

  // Check if file exists
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    return false;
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

    res.writeHead(200, {
      'Content-Type': contentTypes[ext] || 'application/octet-stream',
      'Cache-Control': 'public, max-age=3600',
    });
    res.end(content);
    return true;
  } catch (error) {
    return false;
  }
}

/**
 * Create HTTP server
 */
function createServer(): http.Server {
  return http.createServer(async (req, res) => {
    try {
      const url = req.url || '/';

      // API routes
      if (url.startsWith('/api/')) {
        const query = parseQuery(url);
        const headers: Record<string, string | string[] | undefined> = {};
        
        if (req.headers) {
          for (const [key, value] of Object.entries(req.headers)) {
            headers[key] = value;
          }
        }

        // Security: block dangerous User-Agents
        const ua = headers['user-agent'];
        const uaStr = Array.isArray(ua) ? ua[0] : (typeof ua === 'string' ? ua : undefined);
        if (isBotRequest(uaStr)) {
          const errResponse = SAFE_ERRORS.NOT_FOUND();
          res.writeHead(errResponse.status, errResponse.headers);
          res.end(errResponse.body);
          return;
        }

        // Security: comprehensive security checks
        const securityResult = runSecurityChecks(
          req.method || 'GET',
          url,
          headers,
          config
        );

        if (!securityResult.safe && securityResult.errorResponse) {
          res.writeHead(securityResult.errorResponse.status, securityResult.errorResponse.headers);
          res.end(securityResult.errorResponse.body);
          return;
        }

        const result = await router.handleRequest(
          req.method || 'GET',
          url,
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

        res.writeHead(result.status, responseHeaders);
        res.end(result.body);
        return;
      }

      // Static files
      if (serveStatic(req, res)) {
        return;
      }

      // 404
      const errResponse = SAFE_ERRORS.NOT_FOUND();
      res.writeHead(errResponse.status, errResponse.headers);
      res.end(errResponse.body);
    } catch (error) {
      console.error('Server error:', error);
      const errResponse = SAFE_ERRORS.INTERNAL_ERROR();
      res.writeHead(errResponse.status, errResponse.headers);
      res.end(errResponse.body);
    }
  });
}

// ============================================================
// Start Server
// ============================================================

const port = parseInt(process.env.PORT || '3000', 10);
const server = createServer();

server.listen(port, () => {
  console.log(`🚀 TenRusl API server running on http://localhost:${port}`);
  console.log(`📦 Data directory: ${config.dataDir}`);
  console.log(`🌐 Public directory: ${config.publicDir}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received. Shutting down gracefully...');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT received. Shutting down gracefully...');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});
