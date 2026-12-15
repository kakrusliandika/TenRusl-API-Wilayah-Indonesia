/** Weak validators for GET/HEAD (RFC 9110 §§8.8, 13.1.2). */
// Legacy synchronous helper: non-cryptographic, not suitable for integrity checks.
export function tenruslGenerateETag(tenruslData: unknown): string {
  const tenruslText = JSON.stringify(tenruslData) ?? 'undefined';
  let tenruslHash = 0xcbf29ce484222325n;
  for (const tenruslByte of new TextEncoder().encode(tenruslText)) {
    tenruslHash = BigInt.asUintN(64, (tenruslHash ^ BigInt(tenruslByte)) * 0x100000001b3n);
  }
  return `W/"${tenruslHash.toString(16).padStart(16, '0')}"`;
}
/** Prefer SHA-256 of the actual serialized representation and its variant. */
export async function tenruslRepresentationETag(tenruslBody: string, tenruslLanguage = '', tenruslMediaType = ''): Promise<string> {
  const tenruslInput = new TextEncoder().encode(JSON.stringify([tenruslLanguage, tenruslMediaType, tenruslBody]));
  const tenruslDigest = await crypto.subtle.digest('SHA-256', tenruslInput);
  const tenruslHex = Array.from(new Uint8Array(tenruslDigest), tenruslByte => tenruslByte.toString(16).padStart(2, '0')).join('');
  return `W/"${tenruslHex}"`;
}
export function tenruslHasMatchingETag(tenruslRequest: string | undefined, tenruslResponse: string): boolean {
  if (!tenruslRequest || tenruslRequest.length > 16384 || !/^(?:W\/)?"[\x21\x23-\x7e\x80-\xff]*"$/.test(tenruslResponse)) return false;
  if (tenruslRequest.trim() === '*') return true;
  const tenruslTags = /[\t ]*(?:W\/)?"[\x21\x23-\x7e\x80-\xff]*"[\t ]*(?:,|$)/gy;
  let tenruslPosition = 0;
  let tenruslMatch = false;
  while (tenruslPosition < tenruslRequest.length) {
    tenruslTags.lastIndex = tenruslPosition;
    const tenruslPart = tenruslTags.exec(tenruslRequest);
    if (!tenruslPart) return false;
    if (tenruslPart[0].replace(/,$/, '').trim().replace(/^W\//, '') === tenruslResponse.replace(/^W\//, '')) tenruslMatch = true;
    tenruslPosition = tenruslTags.lastIndex;
  }
  return tenruslMatch;
}
export { tenruslGenerateETag as generateETag, tenruslHasMatchingETag as hasMatchingETag };
