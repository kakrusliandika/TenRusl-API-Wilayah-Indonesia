/** Compare observed fields only; absence from a partial reference is not a deletion. */
import { TENRUSL_LEVELS, tenruslNormalizeRaw, tenruslParseArgs, tenruslWriteJson, tenruslReadRegistry, tenruslStats, tenruslVersion, tenruslJson, tenruslAssert } from './normalize-ids.mjs';
import { tenruslIsMain, tenruslRunCli } from './normalize-names.mjs';
import { tenruslVerifyReference, tenruslNewAuditStage, tenruslReferenceInScope, TENRUSL_REFERENCE_FIELDS, tenruslSha256 } from './fetch-official-reference.mjs';
import { tenruslNormalizeReferenceDataset } from './normalize-official-data.mjs';
import { isDeepStrictEqual } from 'node:util';
import { tenruslCanonicalInventoryDigest, tenruslAdministrativeParity } from './generate-json-manifest.mjs';
export { tenruslAdministrativeParity } from './generate-json-manifest.mjs';
export async function tenruslReadCanonicalForAudit() { return tenruslNormalizeRaw(); }
const ALL_FIELDS = ['nama', 'jenis', 'kode_bps', 'luas_wilayah_m2', 'ibu_kota', 'tahun_berdiri', 'tahun_resmi', 'dasar_hukum', 'kode_pos', 'rukun_warga'];
function localShape(rows) { return Array.isArray(rows) ? rows.map(({ source_id: _, rukun_tetangga, ...row }) => ({ ...row, rukun_tetangga: Array.isArray(rukun_tetangga) ? rukun_tetangga.map(({ source_id: __, ...rt }) => rt).sort((a, b) => a.id.localeCompare(b.id)) : rukun_tetangga })).sort((a, b) => a.id.localeCompare(b.id)) : rows; }
export function tenruslSameField(key, a, b) {
  if (key === 'kode_pos' && Array.isArray(a) && Array.isArray(b)) return isDeepStrictEqual([...a].sort(), [...b].sort());
  if (key === 'rukun_warga') return isDeepStrictEqual(localShape(a), localShape(b));
  return isDeepStrictEqual(a, b);
}
export function tenruslDiffDatasets(canonical, official, manifest) {
  const result = {}, fields = manifest?.schemaVersion === 2 ? TENRUSL_REFERENCE_FIELDS[manifest.scheme] : ALL_FIELDS;
  for (const level of TENRUSL_LEVELS) {
    const included = !manifest || Object.hasOwn(manifest.files, level);
    const scoped = canonical[level].filter(row => !manifest || tenruslReferenceInScope(manifest, row.kode_kemendagri));
    const a = new Map(scoped.map(r => [r.kode_kemendagri, r])), b = new Map(official[level].map(r => [r.kode_kemendagri, r]));
    if (a.size !== scoped.length || b.size !== official[level].length) throw Error(`duplicate administrative code in ${level}`);
    const coverage = Object.fromEntries(fields.map(key => [key, { compared: 0, unavailable: 0, not_applicable: 0 }]));
    const extraInCanonical = included ? [...a.keys()].filter(code => !b.has(code)) : [], missingInCanonical = [...b.keys()].filter(code => !a.has(code)), different = [];
    for (const [code, row] of b) {
      const old = a.get(code); if (!old) continue; const changed = [], fieldDiffs = [];
      for (const key of fields) {
        if (!Object.hasOwn(old, key)) { coverage[key].unavailable++; continue; }
        const na = row.not_applicable?.includes(key) === true;
        if (!Object.hasOwn(row, key) || row[key] == null && !na) { coverage[key].unavailable++; continue; }
        if (na) coverage[key].not_applicable++;
        coverage[key].compared++;
        if (!tenruslSameField(key, row[key], old[key])) { changed.push(key); fieldDiffs.push({ field: key, canonical: old[key], reference: row[key] }); }
      }
      if (changed.length) different.push({ code, id: old.id, fields: changed, field_diffs: fieldDiffs });
    }
    // Preserve existing consumer keys (missing=missing in reference; extra=extra in reference).
    result[level] = { missing: extraInCanonical, extra: missingInCanonical, different, missing_in_canonical: missingInCanonical, extra_in_canonical: extraInCanonical, unavailable_reference: included ? extraInCanonical.length : a.size, scope_included: included, canonical_only_records: extraInCanonical.map(code => ({ code, id: a.get(code).id, nama: a.get(code).nama })), reference_only_records: missingInCanonical.map(code => ({ code, nama: b.get(code).nama ?? null })), canonical_count: a.size, reference_count: b.size, coverage };
  }
  return result;
}
export function tenruslComparisonMatches(comparison) { return TENRUSL_LEVELS.every(level => ['missing', 'extra', 'different'].every(key => Array.isArray(comparison?.[level]?.[key]) && comparison[level][key].length === 0)); }
export async function tenruslCompareOfficialData(args = {}) {
  const source = await tenruslVerifyReference(args.reference, args.sha256), inventory = tenruslCanonicalInventoryDigest(tenruslReadRegistry()), canonical = tenruslNormalizeRaw(), comparison = tenruslDiffDatasets(canonical, tenruslNormalizeReferenceDataset(source), source.manifest), stage = tenruslNewAuditStage('comparison');
  tenruslAssert(tenruslCanonicalInventoryDigest(tenruslReadRegistry()) === inventory, 'canonical inventory changed during comparison');
  const report = { status: 'comparison_only', canonical_inventory_sha256: inventory, manifestSha256: source.manifestSha256, reference_provenance: { authority: source.manifest.authority, source_url: source.manifest.sourceUrl, release_id: source.manifest.releaseId, release_date: source.manifest.releaseDate, effective_date: source.manifest.effectiveDate ?? null, evidence_sha256: source.manifest.evidence.sha256 }, interpretation: "Code differences require review of migration/pemekaran; never infer deletion from absence in a partial source.", domain: source.manifest.scheme, scope: source.manifest.scope, coverage_certified: false, observed_match: tenruslComparisonMatches(comparison), national_administrative_parity: tenruslAdministrativeParity(comparison, source.manifest), comparison };
  tenruslWriteJson(stage, 'comparison.json', report, true);
  if (args['review-version']) {
    const version = tenruslVersion(args['review-version']);
    if (/^v1\.0\.1-canonical\.[1-5]$/.test(version) || !report.national_administrative_parity) throw Error('Review candidate requires a new version and complete national administrative parity');
    const m = source.manifest, sourceId = `official-${source.manifestSha256}`;
    // Candidate is not approval. A reviewer must independently inspect and record the review.
    const proposal = { status: 'candidate_not_approved', comparison: report, review: { schema_version: 1, scope: 'national_administrative_identity', version, canonical_inventory_sha256: inventory, source_id: sourceId, evidence_sha256: m.evidence.sha256, comparison_sha256: tenruslSha256(tenruslJson(report, true)), reviewer: null, reviewed_at: null, stats: tenruslStats(canonical) }, source: { id: sourceId, scope: m.scope, source: m.sourceUrl, authority: m.authority, scheme: m.scheme, sha256: source.manifestSha256, evidence_sha256: m.evidence.sha256, effective_date: m.effectiveDate, license: m.license, review: m.review, review_status: 'human_attested_integrity_verified' } };
    tenruslWriteJson(stage, 'review-candidate.json', proposal, true);
  }
  return { stage, ...report };
}
if (tenruslIsMain(import.meta.url)) tenruslRunCli(async () => {
  const args = tenruslParseArgs(['reference', 'sha256', 'review-version'], ['require-match']); const report = await tenruslCompareOfficialData(args); console.log(JSON.stringify(report, null, 2));
  if (args['require-match'] && (!report.observed_match || (report.domain === 'kemendagri' && typeof report.scope === 'object' && !report.national_administrative_parity) || !(report.scope === 'national' || report.scope?.kind === 'national') || Object.values(report.comparison).some(level => !level.scope_included))) throw Error('Reference differs or is partial; inspect comparison report');
});
