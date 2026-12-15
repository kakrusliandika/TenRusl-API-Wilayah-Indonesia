/** Canonical HTTP cache policy; cache TTLs are seconds. */
export type TenRuslCacheKind = 'data' | 'metadata' | 'download' | 'search' | 'health' | 'error' | 'private';
export interface TenRuslCachePolicy {
  kind: TenRuslCacheKind;
  enabled?: boolean;
  bypass?: boolean;
  clientTtl?: number;
  edgeTtl?: number;
  immutable?: boolean;
}
function tenruslTtl(tenruslValue: number): number {
  if (!Number.isSafeInteger(tenruslValue) || tenruslValue < 0 || tenruslValue > 31536000) throw new RangeError('Invalid cache TTL');
  return tenruslValue;
}
export function tenruslCacheControl(tenruslPolicy: TenRuslCachePolicy): string {
  if (tenruslPolicy.enabled === false || tenruslPolicy.bypass || ['health', 'error'].includes(tenruslPolicy.kind)) return 'no-store';
  const tenruslClient = tenruslTtl(tenruslPolicy.clientTtl ?? 0);
  const tenruslEdge = tenruslTtl(tenruslPolicy.edgeTtl ?? tenruslClient);
  if (tenruslPolicy.kind === 'private') return `private, max-age=${tenruslClient}, must-revalidate`;
  const tenruslImmutable = tenruslPolicy.immutable && tenruslClient > 0 && ['data', 'download'].includes(tenruslPolicy.kind);
  return `public, max-age=${tenruslClient}, s-maxage=${tenruslEdge}${tenruslImmutable ? ', immutable' : ', must-revalidate'}`;
}
/** Compatibility signature. */
export function tenruslGetCacheControlHeader(tenruslSeconds: number, tenruslPublic = true): string {
  return tenruslCacheControl({ kind: tenruslPublic ? 'data' : 'private', clientTtl: tenruslSeconds });
}
export { tenruslGetCacheControlHeader as getCacheControlHeader };
