/** TenRusl — data contract and staging-only raw normalization. Node 24+. */
import * as tenruslFs from 'node:fs';
import * as tenruslPath from 'node:path';
import { fileURLToPath as tenruslFileURLToPath } from 'node:url';
import { randomUUID as tenruslRandomUUID, createHash } from 'node:crypto';
import { isDeepStrictEqual as tenruslEqual } from 'node:util';
import { TENRUSL_ID_VALIDATION_RULES, tenruslIsCanonicalEntity, tenruslValidateCanonicalRelation } from '../src/core/validator.ts';
import { tenruslCreateConfig } from '../src/core/config.ts';
import { tenruslIsMain, tenruslRunCli } from './normalize-names.mjs';

export const TENRUSL_ROOT = tenruslPath.resolve(tenruslPath.dirname(tenruslFileURLToPath(import.meta.url)), '..');
import { TENRUSL_LEVELS, TENRUSL_CANONICAL_FIELDS } from '../src/core/types.ts';
export { TENRUSL_LEVELS };
export const TENRUSL_RAW = tenruslPath.join(TENRUSL_ROOT, 'data');
export const TENRUSL_NORMALIZED = tenruslPath.join(TENRUSL_RAW, 'normalized');
export const TENRUSL_STAGE_ROOT = tenruslPath.join(TENRUSL_ROOT, '.staging');
export const TENRUSL_RELEASE_ROOT = tenruslPath.join(TENRUSL_ROOT, 'public', 'data');
export const TENRUSL_CSV_FIELDS = Object.freeze([...new Set(Object.values(TENRUSL_CANONICAL_FIELDS).flat())]);
export function tenruslAssert(tenruslCondition, tenruslMessage) {
  if (!tenruslCondition) throw new Error(`TenRusl: ${tenruslMessage}`);
}
export function tenruslParseArgs(tenruslValueKeys = [], tenruslFlagKeys = [], tenruslArgv = process.argv.slice(2)) {
  const tenruslResult = Object.create(null);
  for (let tenruslIndex = 0; tenruslIndex < tenruslArgv.length; tenruslIndex++) {
    const tenruslArg = tenruslArgv[tenruslIndex];
    tenruslAssert(tenruslArg.startsWith('--'), 'unexpected positional argument');
    const tenruslKey = tenruslArg.slice(2);
    tenruslAssert(!Object.hasOwn(tenruslResult, tenruslKey), `duplicate option --${tenruslKey}`);
    if (tenruslFlagKeys.includes(tenruslKey)) tenruslResult[tenruslKey] = true;
    else {
      tenruslAssert(tenruslValueKeys.includes(tenruslKey), `unknown option --${tenruslKey}`);
      const tenruslValue = tenruslArgv[++tenruslIndex];
      tenruslAssert(typeof tenruslValue === 'string' && tenruslValue !== '' && !tenruslValue.startsWith('--'), `missing value --${tenruslKey}`);
      tenruslResult[tenruslKey] = tenruslValue;
    }
  }
  return tenruslResult;
}
export function tenruslVersion(tenruslOverride) {
  const tenruslVersion = tenruslCreateConfig(tenruslOverride === undefined ? {} : { dataVersion: tenruslOverride },
    process.env.TENRUSL_DATA_VERSION === undefined ? {} : { TENRUSL_DATA_VERSION: process.env.TENRUSL_DATA_VERSION }).dataVersion;
  tenruslAssert(/^v[0-9]+\.[0-9]+\.[0-9]+(?:-[A-Za-z0-9]+(?:[.-][A-Za-z0-9]+)*)?$/.test(tenruslVersion) && tenruslVersion.length <= 80, 'invalid data version');
  return tenruslVersion;
}
// All stage/release directories are real directories, not symlinks or junctions.
export function tenruslEnsureDirectory(tenruslDir, tenruslCreate = false) {
  const tenruslAbsolute = tenruslPath.resolve(tenruslDir);
  const tenruslRelative = tenruslPath.relative(TENRUSL_ROOT, tenruslAbsolute);
  tenruslAssert(tenruslRelative !== '..' && !tenruslRelative.startsWith(`..${tenruslPath.sep}`) && !tenruslPath.isAbsolute(tenruslRelative), 'directory outside project');
  let tenruslCurrent = TENRUSL_ROOT;
  for (const tenruslPart of tenruslRelative.split(tenruslPath.sep).filter(Boolean)) {
    tenruslCurrent = tenruslPath.join(tenruslCurrent, tenruslPart);
    if (tenruslCreate) {
      try { tenruslFs.mkdirSync(tenruslCurrent); } catch (tenruslError) { if (tenruslError.code !== 'EEXIST') throw tenruslError; }
    }
    const tenruslStat = tenruslFs.lstatSync(tenruslCurrent);
    tenruslAssert(tenruslStat.isDirectory() && !tenruslStat.isSymbolicLink(), 'unsafe directory');
  }
  return tenruslAbsolute;
}
export function tenruslSafeFile(tenruslBase, tenruslRelative, tenruslCreate = false) {
  tenruslAssert(typeof tenruslRelative === 'string' && /^[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*(?:\/[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*)*$/.test(tenruslRelative), 'unsafe relative file path');
  const tenruslFile = tenruslPath.join(tenruslBase, ...tenruslRelative.split('/'));
  tenruslEnsureDirectory(tenruslPath.dirname(tenruslFile), tenruslCreate);
  const tenruslStat = tenruslFs.lstatSync(tenruslFile, { throwIfNoEntry: false });
  if (tenruslStat) tenruslAssert(tenruslStat.isFile() && !tenruslStat.isSymbolicLink() && tenruslStat.nlink === 1, 'unsafe file');
  else tenruslAssert(tenruslCreate, `missing file ${tenruslRelative}`);
  return tenruslFile;
}
export function tenruslReadText(tenruslBase, tenruslRelative) {
  return tenruslFs.readFileSync(tenruslSafeFile(tenruslBase, tenruslRelative), 'utf8');
}
export function tenruslReadJson(tenruslBase, tenruslRelative) {
  return JSON.parse(tenruslReadText(tenruslBase, tenruslRelative));
}
export function tenruslJson(tenruslValue, tenruslPretty = false) {
  return JSON.stringify(tenruslValue, null, tenruslPretty ? 2 : undefined) + '\n';
}
export function tenruslWriteText(tenruslBase, tenruslRelative, tenruslContent, tenruslReplace = false) {
  const tenruslFile = tenruslSafeFile(tenruslBase, tenruslRelative, true);
  if (!tenruslReplace) { tenruslFs.writeFileSync(tenruslFile, tenruslContent, { encoding: 'utf8', flag: 'wx' }); return; }
  if (tenruslFs.existsSync(tenruslFile) && tenruslFs.readFileSync(tenruslFile, 'utf8') === tenruslContent) return;
  const tenruslTemp = `${tenruslFile}.${tenruslRandomUUID()}.tmp`;
  try { tenruslFs.writeFileSync(tenruslTemp, tenruslContent, { encoding: 'utf8', flag: 'wx' }); tenruslFs.renameSync(tenruslTemp, tenruslFile); }
  finally { if (tenruslFs.existsSync(tenruslTemp)) tenruslFs.unlinkSync(tenruslTemp); }
}
export function tenruslWriteJson(tenruslBase, tenruslRelative, tenruslValue, tenruslPretty = false, tenruslReplace = false) {
  tenruslWriteText(tenruslBase, tenruslRelative, tenruslJson(tenruslValue, tenruslPretty), tenruslReplace);
}
export function tenruslCreateStage(tenruslDataVersion, tenruslLayout = 'parent-index', tenruslLegacyPapuaPrefix = false) {
  tenruslAssert(tenruslLayout === 'parent-index' && !tenruslLegacyPapuaPrefix, 'invalid layout');
  tenruslEnsureDirectory(TENRUSL_STAGE_ROOT, true);
  const tenruslRoot = tenruslFs.mkdtempSync(tenruslPath.join(TENRUSL_STAGE_ROOT, 'data-'));
  tenruslWriteJson(tenruslRoot, 'stage.json', { version: tenruslVersion(tenruslDataVersion), layout: tenruslLayout, legacyPapuaPrefix: tenruslLegacyPapuaPrefix });
  return tenruslOpenStage(tenruslRoot);
}
export function tenruslOpenStage(tenruslInput) {
  tenruslAssert(typeof tenruslInput === 'string' && tenruslInput.length > 0, '--stage is required');
  const tenruslRoot = tenruslPath.resolve(TENRUSL_ROOT, tenruslInput);
  tenruslAssert(tenruslPath.dirname(tenruslRoot) === TENRUSL_STAGE_ROOT && /^data-[A-Za-z0-9]+$/.test(tenruslPath.basename(tenruslRoot)), 'invalid staging directory');
  tenruslEnsureDirectory(tenruslRoot);
  const tenruslContract = tenruslReadJson(tenruslRoot, 'stage.json');
  tenruslAssert(tenruslContract && tenruslContract.layout === 'parent-index' && tenruslContract.legacyPapuaPrefix === false, 'invalid staging contract');
  return { root: tenruslRoot, normalized: tenruslPath.join(tenruslRoot, 'normalized'), release: tenruslPath.join(tenruslRoot, 'release'), version: tenruslVersion(tenruslContract.version), layout: tenruslContract.layout, legacyPapuaPrefix: tenruslContract.legacyPapuaPrefix };
}
export function tenruslReadDataset(tenruslDir) {
  return Object.fromEntries(TENRUSL_LEVELS.map(tenruslLevel => [tenruslLevel, tenruslReadJson(tenruslDir, `${tenruslLevel}.json`)]));
}
export function tenruslIdLength(tenruslLevel) { return TENRUSL_ID_VALIDATION_RULES[tenruslLevel].minLength; }
export function tenruslValueDigest(value) { return createHash('sha256').update(JSON.stringify(value)).digest('hex'); }
export function tenruslStats(data) {
  const counts = Object.fromEntries(TENRUSL_LEVELS.map(level => [level, data[level].length]));
  return { ...counts, total: Object.values(counts).reduce((a, b) => a + b, 0) };
}
export function tenruslValidateDataset(data) {
  tenruslAssert(data && Object.keys(data).length === TENRUSL_LEVELS.length, 'invalid dataset');
  const maps = Object.create(null);
  for (const [i, level] of TENRUSL_LEVELS.entries()) {
    const rows = data[level], ids = new Map(), official = new Set(), bps = new Set(), covered = new Set();
    tenruslAssert(Array.isArray(rows) && rows.length > 0, `empty ${level}`);
    maps[level] = ids;
    for (const row of rows) {
      tenruslAssert(tenruslIsCanonicalEntity(row) && row.level === level, `invalid canonical record ${row?.id}`);
      tenruslAssert(!ids.has(row.id) && !official.has(row.kode_kemendagri) && (row.kode_bps === null || !bps.has(row.kode_bps)), `duplicate identity/code ${row.id}`);
      ids.set(row.id, row); official.add(row.kode_kemendagri); if (row.kode_bps !== null) bps.add(row.kode_bps);
      if (i) { const parentLevel = TENRUSL_LEVELS[i - 1], parentId = row[`${parentLevel}_id`]; tenruslAssert(tenruslValidateCanonicalRelation(row, maps[parentLevel].get(parentId)), `invalid parent ${row.id}`); covered.add(parentId); }
    }
    if (i) tenruslAssert(covered.size === maps[TENRUSL_LEVELS[i - 1]].size, `missing child group ${level}`);
  }
  return maps;
}
export function tenruslReadRegistry(root = TENRUSL_RAW) {
  const registry = Object.fromEntries(['sources', 'ids', 'migrations'].map(key => [key, tenruslReadJson(root, `registry/${key}.json`)]));
  for (const value of Object.values(registry)) tenruslAssert(value.schema_version === 2, 'invalid registry version');
  return registry;
}
export function tenruslNormalizeRaw(raw, legacy = false, root = TENRUSL_RAW) {
  tenruslAssert(!legacy, 'legacy bypass removed');
  if (raw !== undefined) { tenruslValidateDataset(raw); return raw; }
  const registry = tenruslReadRegistry(root), data = {}, files = new Set();
  const roots = new Set(['provinsi.json', 'kabupaten', 'kecamatan', 'kelurahan', 'registry']);
  const rootNames = tenruslFs.readdirSync(tenruslEnsureDirectory(root));
  tenruslAssert(rootNames.length === roots.size && rootNames.every(name => roots.has(name)), 'foreign or missing canonical root entry');
  const registryNames = tenruslFs.readdirSync(tenruslEnsureDirectory(tenruslPath.join(root, 'registry')));
  tenruslAssert(registryNames.length === 3 && registryNames.every(name => ['sources.json', 'ids.json', 'migrations.json'].includes(name)), 'foreign registry file');
  function read(relative) {
    const file = tenruslSafeFile(root, relative), bytes = tenruslFs.readFileSync(file);
    tenruslAssert(bytes.length > 0 && bytes.length <= 1024 * 1024, `canonical shard size ${relative}`);
    tenruslAssert(createHash('sha256').update(bytes).digest('hex') === registry.sources.canonical_files[relative], `source digest mismatch ${relative}`);
    files.add(relative); return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  }
  for (const [i, level] of TENRUSL_LEVELS.entries()) {
    if (!i) { data[level] = read('provinsi.json'); continue; }
    const parentLevel = TENRUSL_LEVELS[i - 1], parents = data[parentLevel];
    const expected = new Set(parents.map(row => `${row.id}.json`));
    const actual = tenruslFs.readdirSync(tenruslEnsureDirectory(tenruslPath.join(root, level)));
    tenruslAssert(actual.length === expected.size && actual.every(name => expected.has(name)), `missing/foreign shard ${level}`);
    data[level] = parents.flatMap(parent => { const rows = read(`${level}/${parent.id}.json`); tenruslAssert(Array.isArray(rows) && rows.length && rows.every(row => row[`${parentLevel}_id`] === parent.id), `incorrect shard ${parent.id}`); return rows; });
  }
  const maps = tenruslValidateDataset(data);
  tenruslAssert(files.size === Object.keys(registry.sources.canonical_files).length, 'source inventory mismatch');
  let count = 0;
  for (const level of TENRUSL_LEVELS) for (const row of maps[level].values()) {
    const entry = registry.ids.entries[row.id]; count++;
    tenruslAssert(entry?.level === level && entry.kode_kemendagri === row.kode_kemendagri && entry.kode_bps === row.kode_bps && entry.status === 'active_in_snapshot', `registry mismatch ${row.id}`);
  }
  tenruslAssert(Object.keys(registry.ids.entries).length === count, 'registry inventory mismatch');
  const sourceIds = new Set(registry.sources.sources.map(source => source.id));
  tenruslAssert(sourceIds.size === registry.sources.sources.length, 'duplicate source ID');
  const coverage = registry.sources.field_coverage ?? {};
  const attestedSources = new Set(registry.sources.sources.filter(source => source.review_status === 'human_attested_integrity_verified' && /^official-[a-f0-9]{64}$/.test(source.id) && source.id === `official-${source.sha256}` && /^[a-f0-9]{64}$/.test(source.evidence_sha256 ?? '')).map(source => source.id));
  tenruslAssert(coverage && typeof coverage === 'object' && !Array.isArray(coverage), 'invalid coverage registry');
  for (const [id, fields] of Object.entries(coverage)) {
    const entry = registry.ids.entries[id], row = entry && maps[entry.level]?.get(id);
    tenruslAssert(row && fields && typeof fields === 'object' && !Array.isArray(fields), `invalid coverage identity ${id}`);
    for (const [field, proof] of Object.entries(fields)) {
      tenruslAssert(['kode_bps', 'kode_pos', 'rukun_warga'].includes(field) && Object.hasOwn(row, field) && proof && Object.keys(proof).length === 3 && attestedSources.has(proof.source_id) && ['verified', 'not_applicable'].includes(proof.status) && ((proof.status === 'not_applicable') === (row[field] === null)) && proof.value_sha256 === tenruslValueDigest(row[field]), `invalid coverage proof ${id}:${field}`);
    }
  }
  for (const row of data.kelurahan) for (const rw of row.rukun_warga ?? []) {
    tenruslAssert(sourceIds.has(rw.source_id) && (rw.rukun_tetangga ?? []).every(rt => sourceIds.has(rt.source_id)), `unknown local-unit provenance ${row.id}`);
  }
  for (const event of registry.migrations.events) {
    const identity = registry.ids.entries[event.id], row = identity && maps[identity.level]?.get(event.id);
    tenruslAssert(row && sourceIds.has(event.source_id) && Object.entries(event.after).every(([key, value]) => tenruslEqual(row[key], value)), `migration evidence mismatch ${event.id}`);
  }
  for (const level of TENRUSL_LEVELS) data[level].sort((a, b) => a.id.localeCompare(b.id, 'en'));
  return data;
}
export function tenruslWriteNormalized(stage, data) { const target = tenruslOpenStage(stage.root); tenruslValidateDataset(data); for (const level of TENRUSL_LEVELS) tenruslWriteJson(target.normalized, `${level}.json`, data[level], false, true); }
export function tenruslCompareRaw(data, canonical = tenruslNormalizeRaw()) { tenruslValidateDataset(data); tenruslAssert(tenruslEqual(data, canonical), 'canonical snapshot mismatch'); }
export function tenruslValidateNormalizedInput(args = {}) { const data = tenruslNormalizeRaw(); if (args.stage) tenruslCompareRaw(tenruslReadDataset(tenruslOpenStage(args.stage).normalized), data); return tenruslStats(data); }
if (tenruslIsMain(import.meta.url)) tenruslRunCli(() => { console.log('TenRusl PASS:', tenruslValidateNormalizedInput(tenruslParseArgs(['stage']))); });
