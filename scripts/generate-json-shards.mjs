/** TenRusl — deterministic JSON-first release builder. Never overwrite a published version. */
import * as tenruslFs from 'node:fs';
import * as tenruslPath from 'node:path';
import { TENRUSL_LEVELS, TENRUSL_CSV_FIELDS, TENRUSL_RELEASE_ROOT, TENRUSL_STAGE_ROOT, tenruslAssert, tenruslVersion, tenruslParseArgs, tenruslNormalizeRaw, tenruslCreateStage, tenruslOpenStage, tenruslWriteNormalized, tenruslReadDataset, tenruslCompareRaw, tenruslValidateDataset, tenruslJson, tenruslWriteText, tenruslEnsureDirectory } from './normalize-ids.mjs';
import { tenruslIsMain, tenruslRunCli } from './normalize-names.mjs';
import { tenruslBuildSearchSignature } from '../src/core/data-reader.ts';
import { tenruslGenerateTree } from './generate-json-tree.mjs';
import { tenruslGenerateManifest, tenruslLookupPayloads } from './generate-json-manifest.mjs';
import { tenruslGenerateChecksums, tenruslChecksumDigest } from './generate-json-checksum.mjs';
function tenruslCsvCell(tenruslValue) {
  const tenruslText = tenruslValue == null ? '' : typeof tenruslValue === 'object' ? JSON.stringify(tenruslValue) : String(tenruslValue);
  // Prevent formula injection without silently modifying source data.
  tenruslAssert(!/^[\s\uFEFF]*[=+\-@]/u.test(tenruslText), 'unsafe CSV formula prefix; review source data');
  return /[",\r\n]/.test(tenruslText) ? `"${tenruslText.replace(/"/g, '""')}"` : tenruslText;
}
export function tenruslCsvText(tenruslData) {
  return [TENRUSL_CSV_FIELDS.join(','), ...TENRUSL_LEVELS.flatMap(tenruslLevel => tenruslData[tenruslLevel].map(tenruslRow => TENRUSL_CSV_FIELDS.map(tenruslField => tenruslCsvCell(tenruslRow[tenruslField])).join(',')))].join('\n') + '\n';
}
export function tenruslNdjsonText(tenruslData) {
  return TENRUSL_LEVELS.flatMap(tenruslLevel => tenruslData[tenruslLevel].map(tenruslRow => JSON.stringify(tenruslRow))).join('\n') + '\n';
}
/** Single layout definition used by generator and validator; index is canonical. */
export function* tenruslPayloads(tenruslData, tenruslLayout) {
  tenruslAssert(tenruslLayout === 'parent-index', 'unknown shard layout');
  tenruslValidateDataset(tenruslData);
  for (const [tenruslIndex, tenruslLevel] of TENRUSL_LEVELS.entries()) {
    const tenruslGroups = new Map();
    if (tenruslIndex === 0) tenruslGroups.set(tenruslLevel, []);
    else for (const tenruslParent of tenruslData[TENRUSL_LEVELS[tenruslIndex - 1]]) {
      const tenruslParentPath = [...TENRUSL_LEVELS.slice(0, tenruslIndex - 1).map(tenruslAncestor => tenruslParent[`${tenruslAncestor}_id`]), tenruslParent.id].join('/');
      tenruslGroups.set(`${tenruslLevel}/${tenruslParentPath}`, []);
    }
    for (const tenruslRow of tenruslData[tenruslLevel]) {
      const tenruslDir = [tenruslLevel, ...TENRUSL_LEVELS.slice(0, tenruslIndex).map(tenruslAncestor => tenruslRow[`${tenruslAncestor}_id`])].join('/');
      tenruslGroups.get(tenruslDir).push(tenruslRow);
    }
    for (const [tenruslDir, tenruslRows] of tenruslGroups) {
      yield [`${tenruslDir}/index.json`, tenruslJson(tenruslRows)];
    }
    yield [`download/${tenruslLevel}.json`, tenruslJson(tenruslData[tenruslLevel])];
  }
  // Partition full canonical records and build a conservative per-shard candidate filter.
  const searchCatalog = [];
  const addSearch = (path, rows) => { searchCatalog.push({ path, rows: rows.length, signature: tenruslBuildSearchSignature(rows) }); return [path, tenruslJson(rows)]; };
  for (const level of TENRUSL_LEVELS) {
    const groups = new Map();
    for (const row of tenruslData[level]) { if (!groups.has(row.provinsi_id)) groups.set(row.provinsi_id, []); groups.get(row.provinsi_id).push(row); }
    for (const [province, rows] of groups) {
      let batch = [], size = 3, part = 0;
      for (const row of rows) {
        const n = Buffer.byteLength(JSON.stringify(row)) + 1; tenruslAssert(n < 500 * 1024, 'oversize search record');
        if (size + n > 500 * 1024 && batch.length) { yield addSearch(`search/${province}/${level}-${part++}.json`, batch); batch = []; size = 3; }
        batch.push(row); size += n;
      }
      if (batch.length) yield addSearch(`search/${province}/${level}-${part}.json`, batch);
    }
  }
  yield ['search/catalog.json', tenruslJson({ schema_version: 2, filter: 'trigram-fnv1a-32768', entries: searchCatalog })];
  yield ['download/all.min.json', tenruslJson(tenruslData)];
  yield ['download/all.ndjson', tenruslNdjsonText(tenruslData)];
  yield ['download/all.csv', tenruslCsvText(tenruslData)];
}
export const TENRUSL_LEGACY_RELEASE = 'v1.0.1-canonical.1';
export function tenruslGenerateShards(tenruslStage, tenruslData = tenruslReadDataset(tenruslStage.normalized)) {
  const tenruslTarget = tenruslOpenStage(tenruslStage.root);
  tenruslCompareRaw(tenruslData, tenruslNormalizeRaw(undefined, tenruslTarget.legacyPapuaPrefix), true);
  for (const [tenruslFile, tenruslText] of tenruslPayloads(tenruslData, tenruslTarget.layout)) tenruslWriteText(tenruslTarget.release, tenruslFile, tenruslText);
  if (tenruslTarget.version !== TENRUSL_LEGACY_RELEASE) for (const [file, text] of tenruslLookupPayloads(tenruslData, undefined, tenruslTarget.version)) tenruslWriteText(tenruslTarget.release, file, text);
}
/** One publication transaction. Existing versions are never overwritten or deleted. */
export function tenruslResolveReleasePin(args = {}, useEnvironment = true) {
  const envPin = useEnvironment ? (process.env.TENRUSL_RELEASE_CHECKSUM_SHA256 || undefined) : undefined;
  const pin = args.sha256 ?? envPin;
  tenruslAssert(args.sha256 === undefined || envPin === undefined || args.sha256 === envPin, 'conflicting checksum pins');
  tenruslAssert(pin === undefined || (typeof pin === 'string' && /^[a-f0-9]{64}$/.test(pin)), 'invalid checksum pin');
  return pin;
}
function tenruslApproval(args = {}) {
  const pin = tenruslResolveReleasePin(args);
  tenruslAssert(!(pin && args['allow-local-checksum']), 'local opt-in and external pin are mutually exclusive');
  tenruslAssert(pin || args['allow-local-checksum'], 'approved checksum required; use --allow-local-checksum only for local testing');
  tenruslAssert(!(args['allow-local-checksum'] && ['production', 'edge'].includes(process.env.NODE_ENV ?? '')), 'local publication forbidden in production');
  return pin;
}
export async function tenruslPublishStage(stage, compatibilityVerified = false, args = {}) {
  tenruslAssert(compatibilityVerified, 'parent-index publication requires --compatibility-verified');
  const pin = tenruslApproval(args), target = tenruslOpenStage(stage.root);
  tenruslEnsureDirectory(TENRUSL_RELEASE_ROOT, true);
  const dest = tenruslPath.join(TENRUSL_RELEASE_ROOT, target.version), lock = tenruslPath.join(TENRUSL_STAGE_ROOT, `publish-${target.version}.lock`);
  let fd;
  try { fd = tenruslFs.openSync(lock, 'wx'); } catch (error) { if (error.code === 'EEXIST') throw Error('publication lock exists'); throw error; }
  try {
    const { tenruslValidateRelease } = await import('./validate-json-shards.mjs');
    tenruslAssert(!tenruslFs.lstatSync(dest, { throwIfNoEntry: false }), `immutable version ${target.version} already exists; select a new version`);
    const report = tenruslValidateRelease(target.release, target.version, tenruslReadDataset(target.normalized), target.layout, target.legacyPapuaPrefix, pin);
    tenruslAssert(report.official_verification !== 'approved' || pin !== undefined, 'reviewed release requires an independent checksum pin; local opt-in forbidden');
    tenruslAssert(tenruslChecksumDigest(target.release) === report.checksum_sha256, 'candidate changed before promotion');
    tenruslAssert(!tenruslFs.lstatSync(dest, { throwIfNoEntry: false }), 'release collision');
    tenruslFs.renameSync(target.release, dest);
    // Commit already completed. Do not roll back an immutable release on cleanup failure.
    try { tenruslFs.rmSync(target.root, { recursive: true, force: true }); } catch { console.warn('Published; manual cleanup of owned stage required'); }
    return dest;
  } finally { tenruslFs.closeSync(fd); tenruslFs.unlinkSync(lock); }
}
export async function tenruslBuildRelease(args = {}) {
  const version = tenruslVersion(args.version), layout = 'parent-index', stageOnly = Boolean(args['stage-only']);
  if (!stageOnly) {
    tenruslAssert(args['compatibility-verified'], 'parent-index publication requires --compatibility-verified'); tenruslApproval(args);
    tenruslEnsureDirectory(TENRUSL_RELEASE_ROOT, true);
    tenruslAssert(!tenruslFs.lstatSync(tenruslPath.join(TENRUSL_RELEASE_ROOT, version), { throwIfNoEntry: false }), `immutable version ${version} already exists; select a new version`);
  }
  const data = tenruslNormalizeRaw(), stage = tenruslCreateStage(version, layout, false);
  try {
    tenruslWriteNormalized(stage, data); tenruslGenerateShards(stage, data); tenruslGenerateTree(stage, data); tenruslGenerateManifest(stage, data); tenruslGenerateChecksums(stage);
    if (stageOnly) { const { tenruslValidateRelease } = await import('./validate-json-shards.mjs'); const report = tenruslValidateRelease(stage.release, version, data, layout, false, tenruslResolveReleasePin(args)); console.log(`TenRusl PASS: validated stage ${stage.root} checksum_sha256=${report.checksum_sha256} (candidate, not approval)`); return stage; }
    const published = await tenruslPublishStage(stage, true, args); console.log(`TenRusl PUBLISHED: ${published} checksum_sha256=${tenruslChecksumDigest(published)} trust=${args['allow-local-checksum'] ? 'candidate_only' : 'external_pin_matched'}`); return { ...stage, published };
  } catch (error) { tenruslFs.rmSync(stage.root, { recursive: true, force: true }); throw error; }
}
if (tenruslIsMain(import.meta.url)) tenruslRunCli(async () => {
  const tenruslArgs = tenruslParseArgs(['stage', 'version', 'sha256'], ['build', 'stage-only', 'parent-index-only', 'compatibility-verified', 'publish', 'allow-local-checksum']);
  if (tenruslArgs.stage) {
    tenruslAssert(!tenruslArgs.build && !tenruslArgs.version && !tenruslArgs['stage-only'] && !tenruslArgs['parent-index-only'], '--stage cannot change build options');
    const tenruslStage = tenruslOpenStage(tenruslArgs.stage);
    if (tenruslArgs.publish) console.log(`TenRusl PASS: published ${await tenruslPublishStage(tenruslStage, Boolean(tenruslArgs['compatibility-verified']), tenruslArgs)}`);
    else { tenruslAssert(!tenruslArgs['compatibility-verified'], '--compatibility-verified requires publication'); tenruslGenerateShards(tenruslStage); console.log('TenRusl PASS: shards generated'); }
  } else {
    tenruslAssert(tenruslArgs.build && !tenruslArgs.publish, 'use --build [--stage-only] or --stage <path> [--publish]');
    await tenruslBuildRelease(tenruslArgs);
  }
});
