/**
 * TenRusl API Wilayah Indonesia - Security
 * 
 * Security utilities: sanitization, rate limiting, CORS, headers.
 * 
 * @module tenrusl-security
 * @version 1.0.1
 */

import type { AllowedMethod, ApiConfig } from './tenrusl-types.ts';
import { generateETag, hasMatchingETag } from './utils/etag.ts';
import { getCacheControlHeader } from './utils/cache-control.ts';

// ============================================================
// Input Sanitization
// ============================================================

/**
 * Sanitize string input - remove potentially dangerous characters
 */
export function sanitizeString(input: string): string {
  if (!input || typeof input !== 'string') {
    return '';
  }
  
  return input
    .replace(/[<>]/g, '') // Remove HTML tags
    .replace(/['"`;]/g, '') // Remove quotes and semicolons
    .replace(/javascript:/gi, '') // Remove javascript: protocol
    .replace(/on\w+=/gi, '') // Remove event handlers
    .trim();
}

/**
 * Sanitize search query
 */
export function sanitizeSearchQuery(query: string): string {
  if (!query || typeof query !== 'string') {
    return '';
  }
  
  return query
    .replace(/[<>]/g, '') // Remove HTML tags
    .replace(/['"]/g, '') // Remove quotes
    .replace(/[;|&$]/g, '') // Remove special characters
    .replace(/\s+/g, ' ') // Normalize whitespace
    .trim()
    .substring(0, 100); // Limit length
}

/**
 * Sanitize ID input
 */
export function sanitizeId(id: string): string {
  if (!id || typeof id !== 'string') {
    return '';
  }
  
  // Only allow digits
  return id.replace(/\D/g, '');
}

/**
 * Escape HTML entities
 */
export function escapeHtml(input: string): string {
  if (!input || typeof input !== 'string') {
    return '';
  }
  
  const htmlEntities: Record<string, string> = {
    '&': '&',
    '<': '<',
    '>': '>',
    '"': '"',
    "'": '&#x27;',
    '/': '&#x2F;',
  };
  
  return input.replace(/[&<>"'/]/g, (char) => htmlEntities[char] || char);
}

// ============================================================
// Method Validation
// ============================================================

/**
 * Validate HTTP method against whitelist
 */
export function validateMethod(method: string, allowedMethods: AllowedMethod[]): boolean {
  if (!method || typeof method !== 'string') {
    return false;
  }
  
  return allowedMethods.includes(method.toUpperCase() as AllowedMethod);
}

/**
 * Check if method is safe (read-only)
 */
export function isSafeMethod(method: string): boolean {
  return ['GET', 'HEAD', 'OPTIONS'].includes(method.toUpperCase());
}

// ============================================================
// Rate Limiting
// ============================================================

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

/**
 * In-memory rate limiter
 */
export class RateLimiter {
  private store: Map<string, RateLimitEntry> = new Map();
  private maxRequests: number;
  private windowMs: number;
  private tenrusl_cleanupTimer: ReturnType<typeof setInterval> | null = null;
  
  constructor(maxRequests: number = 100, windowMs: number = 60000) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
    
    // Cleanup expired entries every minute
    this.tenrusl_cleanupTimer = setInterval(() => this.cleanup(), 60000);
    // Prevent timer from keeping process alive
    if (this.tenrusl_cleanupTimer && typeof this.tenrusl_cleanupTimer.unref === 'function') {
      this.tenrusl_cleanupTimer.unref();
    }
  }
  
  /**
   * Check if request is allowed
   */
  check(identifier: string): boolean {
    const now = Date.now();
    const entry = this.store.get(identifier);
    
    if (!entry || now > entry.resetTime) {
      // New window
      this.store.set(identifier, {
        count: 1,
        resetTime: now + this.windowMs,
      });
      return true;
    }
    
    if (entry.count >= this.maxRequests) {
      return false;
    }
    
    entry.count++;
    return true;
  }
  
  /**
   * Get remaining requests
   */
  getRemaining(identifier: string): number {
    const entry = this.store.get(identifier);
    if (!entry || Date.now() > entry.resetTime) {
      return this.maxRequests;
    }
    return Math.max(0, this.maxRequests - entry.count);
  }
  
  /**
   * Get reset time
   */
  getResetTime(identifier: string): number {
    const entry = this.store.get(identifier);
    if (!entry || Date.now() > entry.resetTime) {
      return 0;
    }
    return entry.resetTime;
  }
  
  /**
   * Cleanup expired entries
   */
  private cleanup(): void {
    const now = Date.now();
    for (const [key, entry] of this.store.entries()) {
      if (now > entry.resetTime) {
        this.store.delete(key);
      }
    }
  }

  /**
   * Destroy rate limiter — cleanup interval timer
   */
  destroy(): void {
    if (this.tenrusl_cleanupTimer) {
      clearInterval(this.tenrusl_cleanupTimer);
      this.tenrusl_cleanupTimer = null;
    }
    this.store.clear();
  }
}

// ============================================================
// IP Extraction
// ============================================================

/**
 * Extract client IP from request headers
 */
export function extractIpAddress(headers: Record<string, string | string[] | undefined>): string {
  // Check common proxy headers
  const forwarded = headers['x-forwarded-for'];
  if (forwarded) {
    const ip = Array.isArray(forwarded) ? forwarded[0] : forwarded.split(',')[0];
    return ip.trim();
  }
  
  const realIp = headers['x-real-ip'];
  if (realIp) {
    return Array.isArray(realIp) ? realIp[0] : realIp;
  }
  
  const cfConnectingIp = headers['cf-connecting-ip'];
  if (cfConnectingIp) {
    return Array.isArray(cfConnectingIp) ? cfConnectingIp[0] : cfConnectingIp;
  }
  
  return 'unknown';
}

// ============================================================
// Request ID Generation
// ============================================================

/**
 * Generate unique request ID
 */
export function generateRequestId(): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 8);
  return `${timestamp}-${random}`;
}

// ============================================================
// Security Headers
// ============================================================

/**
 * Get standard security headers
 */
export function getSecurityHeaders(): Record<string, string> {
  return {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'X-XSS-Protection': '1; mode=block',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  };
}

/**
 * Get CORS headers
 */
export function getCorsHeaders(
  origin: string | undefined,
  config: ApiConfig
): Record<string, string> {
  const headers: Record<string, string> = {};
  
  if (!config.cors.enabled) {
    return headers;
  }
  
  // Check if origin is allowed
  if (origin && isOriginAllowed(origin, config)) {
    headers['Access-Control-Allow-Origin'] = origin;
  } else if (config.cors.origins.includes('*')) {
    headers['Access-Control-Allow-Origin'] = '*';
  }
  
  headers['Access-Control-Allow-Methods'] = config.cors.methods.join(', ');
  headers['Access-Control-Allow-Headers'] = config.cors.headers.join(', ');
  headers['Access-Control-Max-Age'] = '3600';
  
  if (config.cors.credentials) {
    headers['Access-Control-Allow-Credentials'] = 'true';
  }
  
  return headers;
}

/**
 * Check if origin is allowed
 */
export function isOriginAllowed(origin: string, config: ApiConfig): boolean {
  if (!config.cors.enabled) {
    return false;
  }

  const allowedOrigins = config.cors.origins || [];

  // Check for wildcard
  if (allowedOrigins.includes('*')) {
    return true;
  }

  // Check for exact match
  if (allowedOrigins.includes(origin)) {
    return true;
  }

  // Check for pattern match (e.g., *.tenrusl.com)
  return allowedOrigins.some((allowed) => {
    if (allowed.startsWith('*.')) {
      const domain = allowed.slice(2);
      return origin.endsWith(domain);
    }
    return false;
  });
}

// Re-export from shared utils (canonical location: utils/etag.ts, utils/cache-control.ts)
export { generateETag, hasMatchingETag } from './utils/etag.ts';
export { getCacheControlHeader } from './utils/cache-control.ts';

// ============================================================
// Suspicious Pattern Detection
// ============================================================

/**
 * Check for suspicious patterns in input
 */
export function hasSuspiciousPatterns(input: string): boolean {
  if (!input || typeof input !== 'string') {
    return false;
  }
  
  const suspiciousPatterns = [
    /<script/i,
    /javascript:/i,
    /on\w+\s*=/i,
    /union\s+select/i,
    /drop\s+table/i,
    /insert\s+into/i,
    /delete\s+from/i,
    /update\s+.*set/i,
    /exec\s*\(/i,
    /eval\s*\(/i,
    /\.\.\/\.\.\//, // Path traversal
    /etc\/passwd/i,
    /proc\/self/i,
  ];
  
  return suspiciousPatterns.some(pattern => pattern.test(input));
}

/**
 * Validate request for suspicious content
 */
export function validateRequestSecurity(
  method: string,
  url: string,
  headers: Record<string, string | string[] | undefined>,
  config: ApiConfig
): { safe: boolean; reason?: string } {
  // Check method
  if (!validateMethod(method, config.allowedMethods)) {
    return { safe: false, reason: 'Method not allowed' };
  }
  
  // Check URL for suspicious patterns
  if (hasSuspiciousPatterns(url)) {
    return { safe: false, reason: 'Suspicious URL pattern detected' };
  }
  
  // Check headers for suspicious content
  for (const [key, value] of Object.entries(headers)) {
    if (typeof value === 'string' && hasSuspiciousPatterns(value)) {
      return { safe: false, reason: `Suspicious header: ${key}` };
    }
  }
  
  return { safe: true };
}

// ============================================================
// Token Generation
// ============================================================

/**
 * Generate random token
 */
export function generateToken(length: number = 32): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  
  return result;
}

/**
 * Generate API key
 */
export function generateApiKey(): string {
  const prefix = 'tr';
  const token = generateToken(32);
  return `${prefix}_${token}`;
}

// ============================================================
// Input Length Validation
// ============================================================

/**
 * Validate input length
 */
export function validateInputLength(
  input: string,
  maxLength: number,
  fieldName: string
): { valid: boolean; error?: string } {
  if (!input) {
    return { valid: true };
  }
  
  if (input.length > maxLength) {
    return {
      valid: false,
      error: `${fieldName} terlalu panjang: ${input.length} karakter (maksimal ${maxLength})`,
    };
  }
  
  return { valid: true };
}

/**
 * Sanitize and validate input
 */
export function sanitizeAndValidate(
  input: string,
  maxLength: number,
  fieldName: string
): { sanitized: string; valid: boolean; error?: string } {
  const sanitized = sanitizeString(input);
  const lengthValidation = validateInputLength(sanitized, maxLength, fieldName);
  
  return {
    sanitized,
    valid: lengthValidation.valid,
    error: lengthValidation.error,
  };
}

// ============================================================
// CORS Preflight Handler
// ============================================================

/**
 * Handle CORS preflight request
 */
export function handlePreflight(
  origin: string | undefined,
  config: ApiConfig
): Record<string, string> {
  const headers: Record<string, string> = {};
  
  if (!config.cors.enabled) {
    return headers;
  }
  
  // Check origin
  if (origin && isOriginAllowed(origin, config)) {
    headers['Access-Control-Allow-Origin'] = origin;
  } else if (config.cors.origins.includes('*')) {
    headers['Access-Control-Allow-Origin'] = '*';
  }
  
  headers['Access-Control-Allow-Methods'] = config.cors.methods.join(', ');
  headers['Access-Control-Allow-Headers'] = config.cors.headers.join(', ');
  headers['Access-Control-Max-Age'] = '86400'; // 24 hours
  
  if (config.cors.credentials) {
    headers['Access-Control-Allow-Credentials'] = 'true';
  }
  
  return headers;
}

// ============================================================
// Security Middleware Helper
// ============================================================

/**
 * Apply security headers to response
 */
export function applySecurityHeaders(
  responseHeaders: Record<string, string>,
  config: ApiConfig
): Record<string, string> {
  // Add security headers
  const securityHeaders = getSecurityHeaders();
  Object.assign(responseHeaders, securityHeaders);
  
  // Add custom headers
  if (config.customHeaders) {
    Object.assign(responseHeaders, config.customHeaders);
  }
  
  // Add CORS headers
  const corsHeaders = getCorsHeaders(responseHeaders['Origin'], config);
  Object.assign(responseHeaders, corsHeaders);
  
  return responseHeaders;
}

/**
 * Validate and sanitize request
 */
export function validateAndSanitizeRequest(
  method: string,
  url: string,
  query: Record<string, string | undefined>,
  config: ApiConfig
): {
  valid: boolean;
  sanitizedQuery: Record<string, string>;
  error?: string;
} {
  // Validate method
  if (!validateMethod(method, config.allowedMethods)) {
    return {
      valid: false,
      sanitizedQuery: {},
      error: 'Method not allowed',
    };
  }
  
  // Sanitize query parameters
  const sanitizedQuery: Record<string, string> = {};
  
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) continue;
    
    // Sanitize key
    const sanitizedKey = sanitizeString(key);
    
    // Sanitize value based on key
    let sanitizedValue: string;
    if (key.endsWith('_id')) {
      sanitizedValue = sanitizeId(value);
    } else if (key === 'q') {
      sanitizedValue = sanitizeSearchQuery(value);
    } else {
      sanitizedValue = sanitizeString(value);
    }
    
    // Validate length
    const lengthValidation = validateInputLength(sanitizedValue, config.maxQueryLength, key);
    if (!lengthValidation.valid) {
      return {
        valid: false,
        sanitizedQuery: {},
        error: lengthValidation.error,
      };
    }
    
    sanitizedQuery[sanitizedKey] = sanitizedValue;
  }
  
  return {
    valid: true,
    sanitizedQuery,
  };
}

// ============================================================
// Content Security Policy (CSP)
// ============================================================

/**
 * CSP directives for API responses
 * Mencegah XSS, data injection, dan code injection
 */
export interface CspDirectives {
  defaultSrc: string[];
  scriptSrc: string[];
  styleSrc: string[];
  imgSrc: string[];
  connectSrc: string[];
  fontSrc: string[];
  objectSrc: string[];
  mediaSrc: string[];
  frameSrc: string[];
  childSrc: string[];
  workerSrc: string[];
  formAction: string[];
  frameAncestors: string[];
  baseUri: string[];
  upgradeInsecureRequests: boolean;
}

/**
 * Default CSP directives untuk API endpoint (sangat ketat)
 */
export const DEFAULT_API_CSP: CspDirectives = {
  defaultSrc: ["'none'"],
  scriptSrc: ["'none'"],
  styleSrc: ["'none'"],
  imgSrc: ["'none'"],
  connectSrc: ["'none'"],
  fontSrc: ["'none'"],
  objectSrc: ["'none'"],
  mediaSrc: ["'none'"],
  frameSrc: ["'none'"],
  childSrc: ["'none'"],
  workerSrc: ["'none'"],
  formAction: ["'none'"],
  frameAncestors: ["'none'"],
  baseUri: ["'none'"],
  upgradeInsecureRequests: true,
};

/**
 * CSP directives untuk halaman dokumentasi (lebih longgar)
 */
export const DOCUMENTATION_CSP: CspDirectives = {
  defaultSrc: ["'self'"],
  scriptSrc: ["'self'"],
  styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
  imgSrc: ["'self'", "data:", "https:"],
  connectSrc: ["'self'"],
  fontSrc: ["'self'", "https://fonts.gstatic.com"],
  objectSrc: ["'none'"],
  mediaSrc: ["'none'"],
  frameSrc: ["'none'"],
  childSrc: ["'none'"],
  workerSrc: ["'none'"],
  formAction: ["'self'"],
  frameAncestors: ["'none'"],
  baseUri: ["'self'"],
  upgradeInsecureRequests: true,
};

/**
 * Convert CSP directives ke header string
 */
export function buildCspHeader(directives: CspDirectives): string {
  const parts: string[] = [];

  const directiveMap: Record<string, string[] | boolean> = {
    'default-src': directives.defaultSrc,
    'script-src': directives.scriptSrc,
    'style-src': directives.styleSrc,
    'img-src': directives.imgSrc,
    'connect-src': directives.connectSrc,
    'font-src': directives.fontSrc,
    'object-src': directives.objectSrc,
    'media-src': directives.mediaSrc,
    'frame-src': directives.frameSrc,
    'child-src': directives.childSrc,
    'worker-src': directives.workerSrc,
    'form-action': directives.formAction,
    'frame-ancestors': directives.frameAncestors,
    'base-uri': directives.baseUri,
    'upgrade-insecure-requests': directives.upgradeInsecureRequests,
  };

  for (const [directive, value] of Object.entries(directiveMap)) {
    if (typeof value === 'boolean') {
      if (value) parts.push(directive);
    } else if (Array.isArray(value) && value.length > 0) {
      parts.push(`${directive} ${value.join(' ')}`);
    }
  }

  return parts.join('; ');
}

// ============================================================
// HTTP Strict Transport Security (HSTS)
// ============================================================

/**
 * Generate HSTS header value
 * @param maxAge -_seconds (default 1 tahun = 31536000)
 * @param includeSubDomains - include subdomains
 * @param preload - eligible for browser preload list
 */
export function getHstsHeader(
  maxAge: number = 31536000,
  includeSubDomains: boolean = true,
  preload: boolean = true
): string {
  let header = `max-age=${maxAge}`;
  if (includeSubDomains) header += '; includeSubDomains';
  if (preload) header += '; preload';
  return header;
}

// ============================================================
// Path Traversal Protection
// ============================================================

/**
 * Path traversal patterns yang berbahaya
 */
const PATH_TRAVERSAL_PATTERNS = [
  /\.\.\//,           // ../
  /\.\.\\/,           // ..\
  /\.\.%2f/i,         // ..%2f (encoded)
  /\.\.%5c/i,         // ..%5c (encoded backslash)
  /\.\.%252f/i,       // double-encoded
  /%2e%2e/i,          // %2e%2e
  /\.\./,             // .. (any context)
  /\.\.\u0000/,       // null byte
  /0x2e0x2e/,         // hex encoded
];

/**
 * Detect path traversal attempts dalam URL atau path
 */
export function detectPathTraversal(input: string): boolean {
  if (!input || typeof input !== 'string') return false;
  return PATH_TRAVERSAL_PATTERNS.some(pattern => pattern.test(input));
}

/**
 * Sanitize file path - prevent directory traversal
 * Hanya mengembalikan basename dari path
 */
export function sanitizeFilePath(path: string): string {
  if (!path || typeof path !== 'string') return '';
  
  // Remove all path traversal sequences
  let sanitized = path;
  while (sanitized.includes('..')) {
    sanitized = sanitized.replace(/\.\./g, '');
  }
  
  // Remove leading slashes and backslashes
  sanitized = sanitized.replace(/^[/\\]+/, '');
  
  // Replace backslashes with forward slashes
  sanitized = sanitized.replace(/\\/g, '/');
  
  // Remove any remaining dangerous characters
  sanitized = sanitized.replace(/[<>:"|?*\x00-\x1f]/g, '');
  
  return sanitized;
}

/**
 * Validate that a path stays within allowed directory
 */
export function isPathWithinDirectory(
  requestedPath: string,
  allowedDir: string
): boolean {
  const normalized = requestedPath.replace(/\\/g, '/');
  const normalizedDir = allowedDir.replace(/\\/g, '/');
  
  // Resolve relative segments
  const resolved = normalizePath(normalized);
  const resolvedDir = normalizePath(normalizedDir);
  
  return resolved.startsWith(resolvedDir);
}

/**
 * Normalize path by resolving . and .. segments
 */
function normalizePath(path: string): string {
  const parts = path.split('/').filter(Boolean);
  const resolved: string[] = [];
  
  for (const part of parts) {
    if (part === '.') continue;
    if (part === '..') {
      resolved.pop();
    } else {
      resolved.push(part);
    }
  }
  
  return '/' + resolved.join('/');
}

// ============================================================
// JSON-Only API Response Enforcement
// ============================================================

/**
 * Cek apakah request mengharapkan JSON response
 * API hanya melayani JSON - reject request yang minta HTML/form/etc
 */
export function expectsJsonResponse(
  acceptHeader: string | undefined,
  contentTypeHeader: string | undefined
): boolean {
  // Jika tidak ada Accept header, anggap JSON (default untuk API)
  if (!acceptHeader) return true;
  
  // Cek Accept header
  if (
    acceptHeader.includes('application/json') ||
    acceptHeader.includes('*/*') ||
    acceptHeader.includes('text/plain')
  ) {
    return true;
  }
  
  // Reject jika Accept explicitly meminta non-JSON
  if (
    acceptHeader.includes('text/html') ||
    acceptHeader.includes('application/xml') ||
    acceptHeader.includes('text/xml')
  ) {
    return false;
  }
  
  return true; // Default: allow
}

/**
 * Validate Content-Type header untuk request body
 */
export function validateContentType(
  contentType: string | undefined,
  allowedTypes: string[] = ['application/json']
): boolean {
  if (!contentType) return true; // GET request tanpa body
  return allowedTypes.some(type => contentType.includes(type));
}

// ============================================================
// Safe Error Responses (No Stack Traces)
// ============================================================

/**
 * Safe error response - tidak expose stack trace atau internal info
 */
export interface SafeErrorOptions {
  code: string;
  message: string;
  hint?: string;
  status?: number;
  requestId?: string;
}

/**
 * Buat safe error response yang tidak membocorkan info internal
 */
export function createSafeErrorResponse(options: SafeErrorOptions): {
  status: number;
  body: string;
  headers: Record<string, string>;
} {
  const status = options.status || 400;
  
  const errorBody = {
    success: false,
    error: {
      code: options.code,
      message: options.message,
      ...(options.hint && { hint: options.hint }),
    },
    ...(options.requestId && {
      meta: {
        requestId: options.requestId,
        timestamp: new Date().toISOString(),
      },
    }),
  };
  
  return {
    status,
    body: JSON.stringify(errorBody),
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      'X-Content-Type-Options': 'nosniff',
    },
  };
}

/**
 * Predefined safe error responses untuk common scenarios
 */
export const SAFE_ERRORS = {
  METHOD_NOT_ALLOWED: (requestId?: string): ReturnType<typeof createSafeErrorResponse> =>
    createSafeErrorResponse({
      code: 'METHOD_NOT_ALLOWED',
      message: 'Metode HTTP tidak diizinkan',
      hint: 'API ini hanya mendukung metode GET. Gunakan GET untuk mengakses data.',
      status: 405,
      requestId,
    }),

  NOT_FOUND: (requestId?: string): ReturnType<typeof createSafeErrorResponse> =>
    createSafeErrorResponse({
      code: 'NOT_FOUND',
      message: 'Endpoint tidak ditemukan',
      hint: 'Periksa URL yang Anda gunakan. Lihat dokumentasi untuk daftar endpoint yang tersedia.',
      status: 404,
      requestId,
    }),

  RATE_LIMITED: (retryAfter: number, requestId?: string): ReturnType<typeof createSafeErrorResponse> =>
    createSafeErrorResponse({
      code: 'RATE_LIMITED',
      message: `Terlalu banyak request. Coba lagi dalam ${retryAfter} detik.`,
      hint: 'Implementasikan exponential backoff dalam aplikasi Anda.',
      status: 429,
      requestId,
    }),

  VALIDATION_ERROR: (message: string, hint?: string, requestId?: string): ReturnType<typeof createSafeErrorResponse> =>
    createSafeErrorResponse({
      code: 'VALIDATION_ERROR',
      message,
      hint,
      status: 400,
      requestId,
    }),

  INTERNAL_ERROR: (requestId?: string): ReturnType<typeof createSafeErrorResponse> =>
    createSafeErrorResponse({
      code: 'INTERNAL_ERROR',
      message: 'Terjadi kesalahan internal server',
      hint: 'Jika masalah berlanjut, buka issue di GitHub repository kami.',
      status: 500,
      requestId,
    }),

  SUSPICIOUS_REQUEST: (requestId?: string): ReturnType<typeof createSafeErrorResponse> =>
    createSafeErrorResponse({
      code: 'VALIDATION_ERROR',
      message: 'Request tidak valid',
      hint: 'Permintaan Anda mengandung pola yang tidak diizinkan.',
      status: 400,
      requestId,
    }),

  UNSUPPORTED_MEDIA_TYPE: (requestId?: string): ReturnType<typeof createSafeErrorResponse> =>
    createSafeErrorResponse({
      code: 'VALIDATION_ERROR',
      message: 'Content-Type tidak didukung',
      hint: 'API ini menerima JSON. Set header Content-Type: application/json.',
      status: 415,
      requestId,
    }),
} as const;

// ============================================================
// Custom TenRusl Response Headers
// ============================================================

/**
 * Custom headers khusus TenRusl API
 */
export interface TenRuslHeaders {
  version: string;
  dataVersion: string;
  cacheStatus: 'HIT' | 'MISS' | 'BYPASS';
  requestId: string;
}

/**
 * Generate custom TenRusl response headers
 */
export function getTenRuslHeaders(config: TenRuslHeaders): Record<string, string> {
  return {
    'X-TenRusl-Version': config.version,
    'X-TenRusl-Data-Version': config.dataVersion,
    'X-TenRusl-Cache': config.cacheStatus,
    'X-TenRusl-Request-Id': config.requestId,
  };
}

// ============================================================
// Bot Protection & Abuse Prevention
// ============================================================

/**
 * Known bot/crawler patterns yang bisa di-block dari API
 */
const BOT_PATTERNS = [
  /googlebot/i,
  /bingbot/i,
  /slurp/i,           // Yahoo
  /duckduckbot/i,
  /baiduspider/i,
  /yandexbot/i,
  /facebot/i,         // Facebook
  /ia_archiver/i,     // Wayback Machine
  /semrushbot/i,
  /ahrefsbot/i,
  /mj12bot/i,
  /dotbot/i,
  /petalbot/i,
  /bytespider/i,      // ByteDance
  /gptbot/i,
  /chatgpt-user/i,
  /ccbot/i,
  /anthropic-ai/i,
  /claudebot/i,
  /cohere-ai/i,
  /amazonbot/i,
];

/**
 * Detect apakah request berasal dari bot/crawler
 */
export function isBotRequest(userAgent: string | undefined): boolean {
  if (!userAgent) return false;
  return BOT_PATTERNS.some(pattern => pattern.test(userAgent));
}

/**
 * Dangerous User-Agent patterns - lebih agresif dari bot detection
 */
const DANGEROUS_UA_PATTERNS = [
  /sqlmap/i,
  /nikto/i,
  /nessus/i,
  /openvas/i,
  /masscan/i,
  /nmap/i,
  /dirbuster/i,
  /gobuster/i,
  /ffuf/i,
  /wfuzz/i,
  /hydra/i,
  /medusa/i,
  /burpsuite/i,
  /owasp/i,
  /acunetix/i,
  /netsparker/i,
  /w3af/i,
  /havij/i,
];

/**
 * Detect potentially malicious security scanner tools
 */
export function isDangerousUserAgent(userAgent: string | undefined): boolean {
  if (!userAgent) return false;
  return DANGEROUS_UA_PATTERNS.some(pattern => pattern.test(userAgent));
}

// ============================================================
// Safe Logging Utility
// ============================================================

/**
 * Log levels
 */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

/**
 * Safe logger - tidak log sensitive data seperti IP, tokens, dll
 */
export class SafeLogger {
  private level: LogLevel;
  private prefix: string;
  
  constructor(level: LogLevel = 'info', prefix: string = '[TenRusl]') {
    this.level = level;
    this.prefix = prefix;
  }
  
  private shouldLog(level: LogLevel): boolean {
    const levels: LogLevel[] = ['debug', 'info', 'warn', 'error'];
    return levels.indexOf(level) >= levels.indexOf(this.level);
  }
  
  private formatMessage(level: LogLevel, message: string, meta?: Record<string, unknown>): string {
    const timestamp = new Date().toISOString();
    const metaStr = meta ? ' ' + JSON.stringify(sanitizeLogMeta(meta)) : '';
    return `${this.prefix} [${timestamp}] [${level.toUpperCase()}] ${message}${metaStr}`;
  }
  
  debug(message: string, meta?: Record<string, unknown>): void {
    if (this.shouldLog('debug')) {
      console.debug(this.formatMessage('debug', message, meta));
    }
  }
  
  info(message: string, meta?: Record<string, unknown>): void {
    if (this.shouldLog('info')) {
      console.info(this.formatMessage('info', message, meta));
    }
  }
  
  warn(message: string, meta?: Record<string, unknown>): void {
    if (this.shouldLog('warn')) {
      console.warn(this.formatMessage('warn', message, meta));
    }
  }
  
  error(message: string, meta?: Record<string, unknown>): void {
    if (this.shouldLog('error')) {
      console.error(this.formatMessage('error', message, meta));
    }
  }
}

/**
 * Sanitize meta object untuk logging - remove sensitive fields
 */
function sanitizeLogMeta(meta: Record<string, unknown>): Record<string, unknown> {
  const sensitiveKeys = ['password', 'token', 'secret', 'apikey', 'api_key', 'authorization', 'cookie'];
  const sanitized: Record<string, unknown> = {};
  
  for (const [key, value] of Object.entries(meta)) {
    const lowerKey = key.toLowerCase();
    if (sensitiveKeys.some(sk => lowerKey.includes(sk))) {
      sanitized[key] = '[REDACTED]';
    } else if (typeof value === 'string' && value.length > 200) {
      sanitized[key] = value.substring(0, 200) + '...[TRUNCATED]';
    } else {
      sanitized[key] = value;
    }
  }
  
  return sanitized;
}

// ============================================================
// Request Size Limits
// ============================================================

/**
 * Maximum sizes untuk berbagai input
 */
export const SIZE_LIMITS = {
  MAX_URL_LENGTH: 2048,
  MAX_QUERY_LENGTH: 100,
  MAX_SEARCH_QUERY_LENGTH: 100,
  MAX_ID_LENGTH: 20,
  MAX_HEADER_SIZE: 8192,
  MAX_ACCEPT_HEADER_LENGTH: 500,
  MAX_USER_AGENT_LENGTH: 500,
} as const;

/**
 * Validate request size limits
 */
export function validateRequestSize(
  url: string,
  headers: Record<string, string | string[] | undefined>
): { valid: boolean; error?: string } {
  // Check URL length
  if (url.length > SIZE_LIMITS.MAX_URL_LENGTH) {
    return { valid: false, error: `URL terlalu panjang: ${url.length} karakter (maksimal ${SIZE_LIMITS.MAX_URL_LENGTH})` };
  }
  
  // Check Accept header length
  const accept = headers['accept'];
  const acceptStr = Array.isArray(accept) ? accept[0] : accept;
  if (acceptStr && acceptStr.length > SIZE_LIMITS.MAX_ACCEPT_HEADER_LENGTH) {
    return { valid: false, error: 'Accept header terlalu panjang' };
  }
  
  // Check User-Agent length
  const ua = headers['user-agent'];
  const uaStr = Array.isArray(ua) ? ua[0] : ua;
  if (uaStr && uaStr.length > SIZE_LIMITS.MAX_USER_AGENT_LENGTH) {
    return { valid: false, error: 'User-Agent terlalu panjang' };
  }
  
  return { valid: true };
}

// ============================================================
// Security Middleware (Comprehensive)
// ============================================================

/**
 * Comprehensive security check untuk setiap request
 * Menggabungkan semua security checks menjadi satu fungsi
 */
export interface SecurityCheckResult {
  safe: boolean;
  statusCode?: number;
  errorResponse?: ReturnType<typeof createSafeErrorResponse>;
  sanitizedUrl?: string;
  requestId: string;
}

/**
 * Jalankan comprehensive security check
 */
export function runSecurityChecks(
  method: string,
  url: string,
  headers: Record<string, string | string[] | undefined>,
  config: ApiConfig
): SecurityCheckResult {
  const requestId = generateRequestId();
  
  // 1. Method validation
  if (!validateMethod(method, config.allowedMethods)) {
    return {
      safe: false,
      statusCode: 405,
      errorResponse: SAFE_ERRORS.METHOD_NOT_ALLOWED(requestId),
      requestId,
    };
  }
  
  // 2. Request size validation
  const sizeValidation = validateRequestSize(url, headers);
  if (!sizeValidation.valid) {
    return {
      safe: false,
      statusCode: 400,
      errorResponse: SAFE_ERRORS.VALIDATION_ERROR(sizeValidation.error!, undefined, requestId),
      requestId,
    };
  }
  
  // 3. Path traversal detection
  if (detectPathTraversal(url)) {
    return {
      safe: false,
      statusCode: 400,
      errorResponse: SAFE_ERRORS.SUSPICIOUS_REQUEST(requestId),
      requestId,
    };
  }
  
  // 4. Suspicious pattern detection
  if (hasSuspiciousPatterns(url)) {
    return {
      safe: false,
      statusCode: 400,
      errorResponse: SAFE_ERRORS.SUSPICIOUS_REQUEST(requestId),
      requestId,
    };
  }
  
  // 5. Dangerous User-Agent detection
  const ua = headers['user-agent'];
  const uaStr = Array.isArray(ua) ? ua[0] : ua;
  if (isDangerousUserAgent(uaStr)) {
    return {
      safe: false,
      statusCode: 403,
      errorResponse: SAFE_ERRORS.SUSPICIOUS_REQUEST(requestId),
      requestId,
    };
  }
  
  // 6. Header-level suspicious patterns
  for (const [key, value] of Object.entries(headers)) {
    if (typeof value === 'string' && hasSuspiciousPatterns(value)) {
      return {
        safe: false,
        statusCode: 400,
        errorResponse: SAFE_ERRORS.SUSPICIOUS_REQUEST(requestId),
        requestId,
      };
    }
  }
  
  // 7. Sanitize URL
  const sanitizedUrl = sanitizeFilePath(url);
  
  return {
    safe: true,
    sanitizedUrl,
    requestId,
  };
}

/**
 * Get complete response headers (security + custom + CORS)
 */
export function getCompleteResponseHeaders(
  origin: string | undefined,
  config: ApiConfig,
  tenRuslHeaders: TenRuslHeaders,
  isApiEndpoint: boolean = true
): Record<string, string> {
  const headers: Record<string, string> = {};
  
  // 1. Security headers
  Object.assign(headers, getSecurityHeaders());
  
  // 2. HSTS (only for HTTPS)
  headers['Strict-Transport-Security'] = getHstsHeader();
  
  // 3. CSP (tighter for API endpoints)
  const csp = isApiEndpoint ? DEFAULT_API_CSP : DOCUMENTATION_CSP;
  headers['Content-Security-Policy'] = buildCspHeader(csp);
  
  // 4. CORS headers
  const corsHeaders = getCorsHeaders(origin, config);
  Object.assign(headers, corsHeaders);
  
  // 5. Custom TenRusl headers
  Object.assign(headers, getTenRuslHeaders(tenRuslHeaders));
  
  // 6. Content-Type for JSON
  if (isApiEndpoint) {
    headers['Content-Type'] = 'application/json; charset=utf-8';
    headers['Cache-Control'] = 'no-store, no-cache, must-revalidate';
  }
  
  // 7. Custom headers from config
  if (config.customHeaders) {
    Object.assign(headers, config.customHeaders);
  }
  
  return headers;
}
