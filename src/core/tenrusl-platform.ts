/**
 * TenRusl API Wilayah Indonesia - Platform Adapter Interface
 * 
 * Abstract adapter interface yang memungkinkan deployment di berbagai platform.
 * Core logic hanya ditulis sekali di tenrusl-router, adapter hanya membatasi
 * request dari platform-specific format ke format generic, lalu memanggil router.
 * 
 * @module tenrusl-platform
 * @version 1.0.1
 */

import type { ApiConfig } from './tenrusl-types.ts';

// ============================================================
// Platform Request/Response Types (Generic)
// ============================================================

/**
 * Generic HTTP request - semua adapter mengkonversi ke format ini
 */
export interface PlatformRequest {
  method: string;
  url: string;
  headers: Record<string, string | string[] | undefined>;
  query: Record<string, string | undefined>;
  body?: string;
}

/**
 * Generic HTTP response - router menghasilkan format ini
 */
export interface PlatformResponse {
  status: number;
  headers: Record<string, string>;
  body: string;
}

/**
 * Platform adapter interface
 * Setiap platform harus mengimplementasi interface ini
 */
export interface PlatformAdapter {
  /**
   * Nama platform
   */
  readonly name: string;

  /**
   * Convert platform-specific request ke generic request
   */
  normalizeRequest(platformRequest: unknown): PlatformRequest;

  /**
   * Convert generic response ke platform-specific response
   */
  formatResponse(response: PlatformResponse): unknown;

  /**
   * Serve static files (optional, untuk platform yang mendukung)
   */
  serveStatic?(request: PlatformRequest): PlatformResponse | null;

  /**
   * Get config override untuk platform ini
   */
  getConfigOverride(): Partial<ApiConfig>;
}

// ============================================================
// Cloudflare Worker Types
// ============================================================

export interface CloudflareWorkerRequest {
  request: Request;
  env: Record<string, unknown>;
  ctx: ExecutionContext;
}

export interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

// ============================================================
// Cloudflare Pages Types
// ============================================================

export interface CloudflarePagesContext {
  request: Request;
  functionPath: string;
  waitUntil: (promise: Promise<unknown>) => void;
  passThroughOnException: () => void;
  env: Record<string, unknown>;
}

// ============================================================
// Vercel Types
// ============================================================

export interface VercelRequest {
  method: string;
  url: string;
  headers: Record<string, string>;
  query: Record<string, string | string[]>;
  body?: unknown;
}

export interface VercelResponse {
  status(code: number): VercelResponse;
  json(data: unknown): void;
  send(data: string): void;
  setHeader(name: string, value: string): VercelResponse;
}

// ============================================================
// Netlify Types
// ============================================================

export interface NetlifyRequest extends Request {}

export interface NetlifyContext {
  request: Request;
  waitUntil: (promise: Promise<unknown>) => void;
  next: (request?: Request) => Promise<Response>;
}

// ============================================================
// Deno Types
// ============================================================

export interface DenoRequest {
  method: string;
  url: string;
  headers: Headers;
}

// ============================================================
// Node.js / Bun Types
// ============================================================

export interface NodeRequest {
  method: string;
  url: string;
  headers: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string };
}

export interface NodeResponse {
  writeHead(status: number, headers?: Record<string, string>): NodeResponse;
  write(data: string): void;
  end(data?: string): void;
}

// ============================================================
// Platform Detection
// ============================================================

export type PlatformType =
  | 'cloudflare-worker'
  | 'cloudflare-pages'
  | 'vercel'
  | 'netlify'
  | 'deno'
  | 'bun'
  | 'node'
  | 'unknown';

/**
 * Detect current runtime platform
 */
export function detectPlatform(): PlatformType {
  // Cloudflare Workers
  if (typeof globalThis !== 'undefined' && 'Cloudflare' in globalThis) {
    return 'cloudflare-worker';
  }

  // Deno
  if (typeof globalThis !== 'undefined' && 'Deno' in globalThis) {
    return 'deno';
  }

  // Bun
  if (typeof globalThis !== 'undefined' && 'Bun' in globalThis) {
    return 'bun';
  }

  // Node.js
  if (typeof process !== 'undefined' && process.versions?.node) {
    return 'node';
  }

  return 'unknown';
}

/**
 * Get config override berdasarkan platform
 */
export function getPlatformConfigOverride(platform: PlatformType): Partial<ApiConfig> {
  switch (platform) {
    case 'cloudflare-worker':
    case 'cloudflare-pages':
    case 'deno':
      // Edge runtime - gunakan default config
      return {};

    case 'bun':
    case 'node':
      // Server runtime - path relatif
      return {
        publicDir: './public',
        dataDir: './public/data/v1.0.1',
      };

    default:
      return {};
  }
}
