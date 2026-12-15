/** Reviewed, offline, fill-only enrichment. No implicit publication or ID reassignment.
 * Dry run: --reference <stage> --sha256 <manifest digest>
 * Apply: same inputs --apply --approve-plan <plan digest> --maintenance
 * Rollback: --rollback <enrichment stage> --approve-plan <plan digest> --maintenance
 * Stop other readers/writers before apply/rollback. Directory swaps are recoverable,
 * not a cross-platform atomic exchange. Retain the private stage as backup/evidence.
 */
import fs from 'node:fs';
import path from 'node:path';
import { TENRUSL_ROOT, TENRUSL_RAW, TENRUSL_STAGE_ROOT, TENRUSL_LEVELS, tenruslAssert, tenruslEnsureDirectory, tenruslReadRegistry, tenruslNormalizeRaw, tenruslValidateDataset, tenruslSafeFile, tenruslWriteJson, tenruslReadJson, tenruslValueDigest, tenruslParseArgs } from './normalize-ids.mjs';
import { tenruslVerifyReference, tenruslNewAuditStage, tenruslSha256, TENRUSL_REFERENCE_FIELDS } from './fetch-official-reference.mjs';
import { tenruslNormalizeReferenceDataset } from './normalize-official-data.mjs';
import { tenruslSameField } from './compare-official-data.mjs';
import { tenruslIsMain, tenruslRunCli } from './normalize-names.mjs';
const registryDigest = root => tenruslValueDigest(['sources', 'ids', 'migrations'].map(key => tenruslSha256(fs.readFileSync(tenruslSafeFile(root, `registry/${key}.json`)))));
const shardPath = row => row.level === 'provinsi' ? 'provinsi.json' : `${row.level}/${row[TENRUSL_LEVELS[TENRUSL_LEVELS.indexOf(row.level) - 1] + '_id']}.json`;
const fields = ['kode_bps', 'kode_pos', 'rukun_warga'];
export function tenruslPlanEnrichment(data, registry, reference, baseDigest) {
  const manifest = reference.manifest, sourceId = `official-${reference.manifestSha256}`, patches = [], conflicts = [], normalized = tenruslNormalizeReferenceDataset(reference);
  tenruslAssert(manifest.schemaVersion === 2 && ['bps', 'postal', 'local'].includes(manifest.scheme), 'enrichment requires reviewed domain manifest v2');
  for (const level of TENRUSL_LEVELS) {
    const lookup = new Map(data[level].map(row => [row.kode_kemendagri, row])), bps = new Map(data[level].filter(row => row.kode_bps !== null).map(row => [row.kode_bps, row.id]));
    const candidates = new Map();
    for (const row of normalized[level]) if (row.kode_bps != null) candidates.set(row.kode_bps, (candidates.get(row.kode_bps) ?? 0) + 1);
    for (const ref of normalized[level]) {
      const row = lookup.get(ref.kode_kemendagri);
      if (!row || row.id !== ref.id) { conflicts.push({ level, code: ref.kode_kemendagri, reason: 'no_unique_canonical_match' }); continue; }
      if (ref.level !== row.level || ['jenis', 'provinsi_id', 'kabupaten_id', 'kecamatan_id', 'kelurahan_id'].some(key => Object.hasOwn(ref, key) && ref[key] !== row[key])) { conflicts.push({ id: row.id, level, code: ref.kode_kemendagri, reason: 'identity_or_hierarchy_conflict' }); continue; }
      for (const field of TENRUSL_REFERENCE_FIELDS[manifest.scheme].filter(key => fields.includes(key))) {
        if (!Object.hasOwn(ref, field) || !Object.hasOwn(row, field)) continue;
        const value = ref[field], na = ref.not_applicable?.includes(field) === true;
        if (value === null && !na) continue;
        const prior = registry.sources.field_coverage?.[row.id]?.[field];
        if (prior && prior.status === 'not_applicable' && !na || row[field] !== null && !tenruslSameField(field, row[field], value)) {
          conflicts.push({ id: row.id, field, reason: 'existing_value_or_coverage_conflict' }); continue;
        }
        if (field === 'kode_bps' && value !== null && ((bps.has(value) && bps.get(value) !== row.id) || candidates.get(value) > 1)) {
          conflicts.push({ id: row.id, field, reason: 'non_unique_bps_code' }); continue;
        }
        if (prior) continue; // Do not replace an existing attestation implicitly.
        const after = row[field] === null ? value : row[field];
        patches.push({ id: row.id, level, shard: shardPath(row), field, before: row[field], after, proof: { status: na ? 'not_applicable' : 'verified', source_id: sourceId, value_sha256: tenruslValueDigest(after) } });
      }
    }
  }
  return { schemaVersion: 2, baseDigest, manifestSha256: reference.manifestSha256, sourceId, patches, conflicts };
}
function buildCandidate(stage, data, registry, reference, plan) {
  const candidate = path.join(stage, 'candidate'); fs.mkdirSync(candidate);
  const map = new Map(TENRUSL_LEVELS.flatMap(level => data[level].map(row => [row.id, row])));
  const changed = new Set();
  registry.sources.field_coverage ??= {};
  const m = reference.manifest;
  if (!registry.sources.sources.some(source => source.id === plan.sourceId)) registry.sources.sources.push({ id: plan.sourceId, scope: m.scope, source: m.sourceUrl, authority: m.authority, scheme: m.scheme, sha256: reference.manifestSha256, evidence_sha256: m.evidence.sha256, effective_date: m.effectiveDate, license: m.license, review: m.review, review_status: 'human_attested_integrity_verified' });
  for (const patch of plan.patches) {
    const row = map.get(patch.id); tenruslAssert(row && tenruslSameField(patch.field, row[patch.field], patch.before), 'stale patch');
    tenruslAssert(fields.includes(patch.field), 'protected field');
    row[patch.field] = patch.after;
    if (patch.field === 'kode_bps') registry.ids.entries[patch.id].kode_bps = patch.after;
    (registry.sources.field_coverage[patch.id] ??= {})[patch.field] = patch.proof; if (!tenruslSameField(patch.field, patch.before, patch.after)) changed.add(patch.shard);
  }
  tenruslValidateDataset(data);
  const groups = new Map(); for (const level of TENRUSL_LEVELS) for (const row of data[level]) { const key = shardPath(row); if (changed.has(key)) { if (!groups.has(key)) groups.set(key, []); groups.get(key).push(row); } }
  for (const key of Object.keys(registry.sources.canonical_files)) {
    const target = tenruslSafeFile(candidate, key, true);
    if (changed.has(key)) { tenruslWriteJson(candidate, key, groups.get(key)); registry.sources.canonical_files[key] = tenruslSha256(fs.readFileSync(target)); }
    else fs.copyFileSync(tenruslSafeFile(TENRUSL_RAW, key), target, fs.constants.COPYFILE_EXCL);
  }
  for (const [key, value] of Object.entries(registry)) tenruslWriteJson(candidate, `registry/${key}.json`, value);
  tenruslNormalizeRaw(undefined, false, candidate);
  return candidate;
}
function withLock(work) {
  tenruslEnsureDirectory(TENRUSL_STAGE_ROOT, true); const lock = path.join(TENRUSL_STAGE_ROOT, 'canonical-enrichment.lock');
  fs.mkdirSync(lock); try { return work(); } finally { fs.rmdirSync(lock); }
}
function swap(current, next, backup) {
  tenruslAssert(!fs.existsSync(backup), 'backup already exists');
  fs.renameSync(current, backup);
  try { fs.renameSync(next, current); } catch (error) { fs.renameSync(backup, current); throw error; }
}
export async function tenruslEnrichCanonical(args) {
  if (args.rollback) {
    tenruslAssert(args.maintenance && !args.apply && !args.reference && !args.sha256 && args['approve-plan'], 'rollback requires maintenance and approved plan');
    return withLock(() => {
      const stage = path.resolve(TENRUSL_ROOT, args.rollback); tenruslAssert(path.dirname(stage) === TENRUSL_STAGE_ROOT && /^enrichment-[A-Za-z0-9]+$/.test(path.basename(stage)), 'invalid rollback stage'); tenruslEnsureDirectory(stage);
      const tx = tenruslReadJson(stage, 'transaction.json'), plan = tenruslReadJson(stage, 'plan.json');
      tenruslAssert(tx.planDigest === args['approve-plan'] && tenruslValueDigest(plan) === tx.planDigest, 'rollback approval mismatch');
      const backup = path.join(stage, 'backup'); tenruslNormalizeRaw(undefined, false, backup); tenruslNormalizeRaw();
      tenruslAssert(registryDigest(TENRUSL_RAW) === tx.candidateDigest && registryDigest(backup) === plan.baseDigest, 'rollback snapshot mismatch');
      swap(TENRUSL_RAW, backup, path.join(stage, 'rolled-back')); return { status: 'rolled_back', stage };
    });
  }
  tenruslAssert(args.reference && args.sha256, 'reference and SHA-256 required');
  tenruslAssert(args.apply ? args.maintenance && /^[a-f0-9]{64}$/.test(args['approve-plan'] ?? '') : !args.maintenance && !args['approve-plan'], 'apply requires --maintenance and --approve-plan; dry run is default');
  const reference = await tenruslVerifyReference(args.reference, args.sha256);
  const run = () => {
    const data = tenruslNormalizeRaw(), registry = tenruslReadRegistry(), baseDigest = registryDigest(TENRUSL_RAW), plan = tenruslPlanEnrichment(data, registry, reference, baseDigest), planDigest = tenruslValueDigest(plan);
    const stage = tenruslNewAuditStage('enrichment'); tenruslWriteJson(stage, 'plan.json', plan, true);
    const result = { stage, planDigest, patches: plan.patches.length, conflicts: plan.conflicts.length, status: 'dry_run' };
    if (!args.apply) return result;
    tenruslAssert(planDigest === args['approve-plan'], 'approved plan differs from current snapshot');
    tenruslAssert(plan.conflicts.length === 0, 'unresolved conflicts; inspect dry-run plan before applying');
    tenruslAssert(plan.patches.length > 0, 'no eligible changes');
    const candidate = buildCandidate(stage, data, registry, reference, plan), candidateDigest = registryDigest(candidate);
    tenruslNormalizeRaw(); tenruslAssert(registryDigest(TENRUSL_RAW) === baseDigest, 'canonical snapshot changed');
    tenruslWriteJson(stage, 'transaction.json', { planDigest, candidateDigest, status: 'prepared', recovery: 'backup contains original data after first rename; stop readers/writers before recovery' }, true);
    swap(TENRUSL_RAW, candidate, path.join(stage, 'backup'));
    return { ...result, status: 'applied', candidateDigest, backup: path.join(stage, 'backup') };
  };
  return args.apply ? withLock(run) : run();
}
if (tenruslIsMain(import.meta.url)) tenruslRunCli(async () => console.log(JSON.stringify(await tenruslEnrichCanonical(tenruslParseArgs(['reference', 'sha256', 'approve-plan', 'rollback'], ['apply', 'maintenance'])), null, 2)));
