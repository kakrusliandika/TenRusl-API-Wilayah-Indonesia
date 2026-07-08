/**
 * TenRusl API - Shared ETag Utilities
 * 
 * Canonical ETag generation and matching.
 * Used by cache, response, and security modules.
 * 
 * @module utils/etag
 */

/**
 * Generate weak ETag from data using fast DJB2 hash
 */
export function generateETag(data: unknown): string {
  const content = JSON.stringify(data);
  let hash = 0;

  for (let i = 0; i < content.length; i++) {
    const char = content.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }

  const hashHex = Math.abs(hash).toString(16).padStart(8, '0');
  return `W/"${hashHex}"`;
}

/**
 * Check if request ETag matches response ETag
 */
export function hasMatchingETag(requestETag: string | undefined, responseETag: string): boolean {
  if (!requestETag) return false;

  const cleanRequest = requestETag.replace(/^W\//, '');
  const cleanResponse = responseETag.replace(/^W\//, '');

  return cleanRequest === cleanResponse;
}