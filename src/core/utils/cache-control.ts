/**
 * TenRusl API - Shared Cache-Control Utilities
 * 
 * Canonical cache-control header generation.
 * Used by response and security modules.
 * 
 * @module utils/cache-control
 */

/**
 * Build Cache-Control header value
 */
export function getCacheControlHeader(
  ttl: number,
  isPublic: boolean = true
): string {
  const visibility = isPublic ? 'public' : 'private';
  return `${visibility}, max-age=${ttl}, s-maxage=${ttl}`;
}