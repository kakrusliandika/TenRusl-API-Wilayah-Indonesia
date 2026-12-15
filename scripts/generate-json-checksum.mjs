/** TenRusl — SHA-256 over manifest payload plus the manifest itself, never checksum itself. */
import * as tenruslFs from 'node:fs';
import { createHash as tenruslCreateHash } from 'node:crypto';
import { isDeepStrictEqual as tenruslEqual } from 'node:util';
import { tenruslAssert, tenruslOpenStage, tenruslParseArgs, tenruslReadJson, tenruslSafeFile, tenruslWriteJson } from './normalize-ids.mjs';
import { TENRUSL_CONTROL_FILES, tenruslInventory, tenruslBuildManifest } from './generate-json-manifest.mjs';
import { tenruslIsMain, tenruslRunCli } from './normalize-names.mjs';
export function tenruslHashFile(tenruslBase, tenruslRelative, tenruslBuffer = Buffer.allocUnsafe(128 * 1024)) {
  const tenruslFd = tenruslFs.openSync(tenruslSafeFile(tenruslBase, tenruslRelative), 'r');
  try {
    const tenruslHash = tenruslCreateHash('sha256');
    let tenruslCount;
    while ((tenruslCount = tenruslFs.readSync(tenruslFd, tenruslBuffer, 0, tenruslBuffer.length, null)) > 0) tenruslHash.update(tenruslBuffer.subarray(0, tenruslCount));
    return tenruslHash.digest('hex');
  } finally { tenruslFs.closeSync(tenruslFd); }
}
/** Trust anchor: hash exact on-disk catalog bytes, never a reserialized object.
 * The returned digest is a candidate identifier, NOT an approval. Store the
 * approved value outside the writable release, e.g. deployment environment. */
export function tenruslChecksumDigest(tenruslBase) {
  return tenruslHashFile(tenruslBase, 'checksum.json');
}
export function tenruslReadChecksumCatalog(tenruslBase, tenruslPin) {
  if (tenruslPin !== undefined) tenruslAssert(typeof tenruslPin === 'string' && /^[a-f0-9]{64}$/.test(tenruslPin), 'TENRUSL_RELEASE_CHECKSUM_SHA256 must be an approved lowercase SHA-256');
  const file = tenruslSafeFile(tenruslBase, 'checksum.json');
  const stat = tenruslFs.statSync(file);
  tenruslAssert(stat.size > 0 && stat.size <= 16 * 1024 * 1024, 'invalid checksum catalog size');
  const bytes = tenruslFs.readFileSync(file);
  tenruslAssert(bytes.length === stat.size, 'checksum catalog size changed');
  const digest = tenruslCreateHash('sha256').update(bytes).digest('hex');
  if (tenruslPin !== undefined) tenruslAssert(digest === tenruslPin, 'checksum catalog trust anchor mismatch');
  const checksums = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  tenruslAssert(checksums && typeof checksums === 'object' && !Array.isArray(checksums) && Object.values(checksums).every(value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)), 'invalid checksum catalog');
  return { digest, checksums };
}
export function tenruslAssertChecksumPin(tenruslBase, tenruslPin) {
  tenruslAssert(tenruslPin !== undefined, 'approved checksum pin required');
  return tenruslReadChecksumCatalog(tenruslBase, tenruslPin).digest;
}
export function tenruslBuildChecksums(tenruslBase, tenruslEntries = tenruslInventory(tenruslBase)) {
  const tenruslManifest = tenruslReadJson(tenruslBase, 'manifest.json');
  const tenruslMeta = tenruslReadJson(tenruslBase, 'meta.json');
  tenruslAssert(tenruslMeta.schema_version === 2 && tenruslMeta.layout === 'parent-index', 'unsupported release contract');
  tenruslAssert(tenruslEqual(tenruslManifest, tenruslBuildManifest(tenruslMeta, tenruslEntries)), 'manifest coverage or size mismatch');
  const tenruslChecksums = Object.create(null);
  const tenruslBuffer = Buffer.allocUnsafe(128 * 1024);
  // File list is compared to disk before any path from it is opened.
  for (const tenruslFile of [...tenruslEntries.filter(tenruslEntry => !TENRUSL_CONTROL_FILES.includes(tenruslEntry.path)).map(tenruslEntry => tenruslEntry.path), 'manifest.json'].sort()) {
    tenruslChecksums[tenruslFile] = tenruslHashFile(tenruslBase, tenruslFile, tenruslBuffer);
  }
  return { ...tenruslChecksums };
}
export function tenruslGenerateChecksums(tenruslStage) {
  const tenruslTarget = tenruslOpenStage(tenruslStage.root);
  tenruslWriteJson(tenruslTarget.release, 'checksum.json', tenruslBuildChecksums(tenruslTarget.release), true);
  return tenruslChecksumDigest(tenruslTarget.release);
}
if (tenruslIsMain(import.meta.url)) tenruslRunCli(() => {
  const digest = tenruslGenerateChecksums(tenruslOpenStage(tenruslParseArgs(['stage']).stage));
  console.log(`TenRusl PASS: SHA-256 generated; candidate checksum SHA-256=${digest} (not approval)`);
});
