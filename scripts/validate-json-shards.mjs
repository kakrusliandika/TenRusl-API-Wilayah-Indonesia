/** TenRusl — fail-closed release gate: raw parity, canonical payload, inventory and SHA-256. */
import * as tenruslPath from 'node:path';
import { existsSync } from 'node:fs';
import { isDeepStrictEqual as tenruslEqual } from 'node:util';
import { TENRUSL_RELEASE_ROOT, tenruslAssert, tenruslCompareRaw, tenruslNormalizeRaw, tenruslOpenStage, tenruslParseArgs, tenruslReadDataset, tenruslReadJson, tenruslReadText, tenruslVersion } from './normalize-ids.mjs';
import { tenruslPayloads, TENRUSL_LEGACY_RELEASE, tenruslResolveReleasePin } from './generate-json-shards.mjs';
import { tenruslTreeText } from './generate-json-tree.mjs';
import { TENRUSL_CONTROL_FILES, tenruslInventory, tenruslBuildMeta, tenruslBuildManifest, tenruslLookupPayloads } from './generate-json-manifest.mjs';
import { tenruslBuildChecksums, tenruslChecksumDigest, tenruslReadChecksumCatalog } from './generate-json-checksum.mjs';
import { tenruslIsMain, tenruslRunCli } from './normalize-names.mjs';
export function tenruslValidateRelease(tenruslBase, tenruslDataVersion, tenruslData, tenruslLayout, tenruslStagePolicy, tenruslExpectedPin) {
  tenruslAssert(tenruslExpectedPin === undefined || (typeof tenruslExpectedPin === 'string' && /^[a-f0-9]{64}$/.test(tenruslExpectedPin)), 'invalid checksum pin');
  // Pin check precedes expensive parsing. Internal candidate builds may omit it;
  // deployment callers must provide a separately approved pin.
  const { digest: tenruslDigest, checksums: tenruslCatalog } = tenruslReadChecksumCatalog(tenruslBase, tenruslExpectedPin);
  tenruslData ??= tenruslReadDataset(tenruslPath.join(tenruslBase, 'download'));
  const tenruslMeta = tenruslReadJson(tenruslBase, 'meta.json');
  tenruslAssert(tenruslMeta?.version === tenruslVersion(tenruslDataVersion) && tenruslMeta.layout === 'parent-index' && tenruslMeta.schema_version === 2 && (!tenruslLayout || tenruslLayout === tenruslMeta.layout), 'release version or layout mismatch');
  tenruslAssert(tenruslMeta.source_policy === 'strict', 'unknown source policy');
  const tenruslLegacyPapuaPrefix = false;
  tenruslAssert(tenruslStagePolicy === undefined || tenruslStagePolicy === tenruslLegacyPapuaPrefix, 'source policy mismatch');
  tenruslCompareRaw(tenruslData, tenruslNormalizeRaw(undefined, tenruslLegacyPapuaPrefix), true);
  const tenruslEntries = tenruslInventory(tenruslBase);
  const tenruslExpected = new Set(['meta.json', 'manifest.json', 'checksum.json', 'tree.json']);
  for (const [tenruslFile, tenruslText] of tenruslPayloads(tenruslData, tenruslMeta.layout)) {
    tenruslAssert(!tenruslExpected.has(tenruslFile), `duplicate expected path ${tenruslFile}`);
    tenruslExpected.add(tenruslFile);
    tenruslAssert(tenruslReadText(tenruslBase, tenruslFile) === tenruslText, `payload mismatch ${tenruslFile}`);
  }
  if (tenruslDataVersion !== TENRUSL_LEGACY_RELEASE) for (const [file, text] of tenruslLookupPayloads(tenruslData, undefined, tenruslDataVersion)) {
    tenruslAssert(!tenruslExpected.has(file), `duplicate lookup path ${file}`); tenruslExpected.add(file);
    tenruslAssert(tenruslReadText(tenruslBase, file) === text, `lookup payload mismatch ${file}`);
  }
  tenruslAssert(tenruslReadText(tenruslBase, 'tree.json') === tenruslTreeText(tenruslData), 'tree content mismatch');
  tenruslAssert(tenruslEntries.length === tenruslExpected.size && tenruslEntries.every(tenruslEntry => tenruslExpected.has(tenruslEntry.path)), 'unexpected or missing release file');
  let tenruslEpoch;
  if (Object.hasOwn(tenruslMeta, 'generated_at')) {
    tenruslAssert(typeof tenruslMeta.generated_at === 'string' && Number.isFinite(Date.parse(tenruslMeta.generated_at)), 'invalid generated_at');
    tenruslEpoch = String(Date.parse(tenruslMeta.generated_at) / 1000);
  }
  const tenruslExpectedMeta = tenruslBuildMeta(tenruslMeta.version, tenruslMeta.layout, tenruslData, tenruslEntries.filter(tenruslEntry => !['meta.json', ...TENRUSL_CONTROL_FILES].includes(tenruslEntry.path)), tenruslEpoch, tenruslLegacyPapuaPrefix);
  tenruslAssert(tenruslEqual(tenruslMeta, tenruslExpectedMeta), 'metadata mismatch');
  tenruslAssert(tenruslEqual(tenruslReadJson(tenruslBase, 'manifest.json'), tenruslBuildManifest(tenruslExpectedMeta, tenruslEntries)), 'manifest mismatch');
  tenruslAssert(tenruslEqual(tenruslCatalog, tenruslBuildChecksums(tenruslBase, tenruslEntries)), 'checksum mismatch');
  tenruslAssert(tenruslChecksumDigest(tenruslBase) === tenruslDigest, 'checksum catalog changed during validation');
  return { checksum_sha256: tenruslDigest, official_verification: tenruslMeta.official_verification, trust_anchor: tenruslExpectedPin === undefined ? 'candidate_only' : 'matched', approval_status: tenruslExpectedPin === undefined ? 'not_approved' : 'external_pin_matched_not_independently_attested', version: tenruslMeta.version, layout: tenruslMeta.layout, source_policy: tenruslMeta.source_policy, stats: tenruslMeta.stats, indexes: tenruslMeta.runtime.index_files, details: tenruslMeta.runtime.detail_files, files: tenruslEntries.length };
}
if (tenruslIsMain(import.meta.url)) tenruslRunCli(() => {
  const tenruslArgs = tenruslParseArgs(['stage', 'version', 'sha256']);
  tenruslAssert(!(tenruslArgs.stage && tenruslArgs.version), '--stage and --version are mutually exclusive');
  const tenruslStage = tenruslArgs.stage ? tenruslOpenStage(tenruslArgs.stage) : null;
  const tenruslDataVersion = tenruslStage?.version ?? tenruslVersion(tenruslArgs.version);
  const tenruslBase = tenruslStage?.release ?? tenruslPath.join(TENRUSL_RELEASE_ROOT, tenruslDataVersion);
  const tenruslPin = tenruslResolveReleasePin(tenruslArgs);
  tenruslAssert(!['production', 'edge'].includes(process.env.NODE_ENV ?? '') || tenruslPin !== undefined, 'external checksum pin required in production/edge');
  tenruslAssert(existsSync(tenruslBase), `snapshot ${tenruslDataVersion} missing; prepare the current local candidate with npm run data:prepare-candidate, or restore the exact historical/pinned artifact`);
  console.log(`TenRusl PASS: ${JSON.stringify(tenruslValidateRelease(tenruslBase, tenruslDataVersion, tenruslStage ? tenruslReadDataset(tenruslStage.normalized) : undefined, tenruslStage?.layout, tenruslStage?.legacyPapuaPrefix, tenruslPin))}`);
});
