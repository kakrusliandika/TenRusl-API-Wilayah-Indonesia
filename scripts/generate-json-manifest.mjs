/** TenRusl — exact inventory, excluding manifest and checksum to avoid cycles. */
import { createHash } from 'node:crypto';
import { TENRUSL_META_BYTES } from '../src/core/data-reader.ts';
import { tenruslIsOfficialReview } from '../src/core/types.ts';
import * as tenruslFs from 'node:fs';
import * as tenruslPath from 'node:path';
import { TENRUSL_ROOT, TENRUSL_LEVELS, tenruslJson, tenruslReadText, tenruslAssert, tenruslEnsureDirectory, tenruslSafeFile, tenruslReadDataset, tenruslOpenStage, tenruslParseArgs, tenruslStats, tenruslReadRegistry, tenruslWriteJson } from './normalize-ids.mjs';
import { tenruslIsMain, tenruslRunCli } from './normalize-names.mjs';
export const TENRUSL_CONTROL_FILES = Object.freeze(['manifest.json', 'checksum.json']);
export const TENRUSL_RUNTIME_MAX_BYTES = 500 * 1024;
export function tenruslInventory(tenruslBase) {
  tenruslEnsureDirectory(tenruslBase);
  const tenruslFiles = [];
  function tenruslWalk(tenruslRelative = '') {
    const tenruslDir = tenruslPath.join(tenruslBase, ...tenruslRelative.split('/').filter(Boolean));
    const tenruslEntries = tenruslFs.readdirSync(tenruslDir, { withFileTypes: true });
    tenruslAssert(tenruslRelative === '' || tenruslEntries.length > 0, `empty directory ${tenruslRelative}`);
    for (const tenruslEntry of tenruslEntries) {
      tenruslAssert(/^[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*$/.test(tenruslEntry.name), 'unsafe inventory path');
      const tenruslName = tenruslRelative ? `${tenruslRelative}/${tenruslEntry.name}` : tenruslEntry.name;
      tenruslAssert(!tenruslEntry.isSymbolicLink(), `symlink ${tenruslName}`);
      if (tenruslEntry.isDirectory()) tenruslWalk(tenruslName);
      else {
        const tenruslFile = tenruslSafeFile(tenruslBase, tenruslName);
        const tenruslSize = tenruslFs.statSync(tenruslFile).size;
        tenruslAssert(tenruslSize > 0, `empty payload ${tenruslName}`);
        tenruslFiles.push({ path: tenruslName, bytes: tenruslSize });
      }
    }
  }
  tenruslWalk();
  return tenruslFiles.sort((tenruslA, tenruslB) => tenruslA.path < tenruslB.path ? -1 : tenruslA.path > tenruslB.path ? 1 : 0);
}
export function tenruslIsIndex(tenruslPathname) { return /^(?:provinsi|kabupaten|kecamatan|kelurahan)\/(?:[0-9]+\/)*index\.json$/.test(tenruslPathname); }
/** The digest covers the same ordered canonical inventory used by existing releases. */
export function tenruslCanonicalInventoryDigest(registry) {
  return createHash('sha256').update(JSON.stringify(registry.sources.canonical_files)).digest('hex');
}
/** Exact national code/name/kind coverage, not merely equality of observed fields.
 * Used by both comparison and the release gate. A missing field cannot pass as a match.
 */
export function tenruslAdministrativeParity(comparison, manifest, stats) {
  if (manifest?.schemaVersion !== 2 || manifest.scheme !== 'kemendagri' || manifest.scope?.kind !== 'national' || !Array.isArray(manifest.scope.codes) || manifest.scope.codes.length !== 0) return false;
  return TENRUSL_LEVELS.every(level => {
    const row = comparison?.[level], count = row?.canonical_count;
    return row?.scope_included === true && Number.isSafeInteger(count) && count > 0 && (!stats || count === stats[level]) && row.reference_count === count
      && ['missing', 'extra', 'different'].every(key => Array.isArray(row[key]) && row[key].length === 0)
      && row.coverage?.nama?.compared === count && row.coverage.nama.unavailable === 0 && row.coverage.nama.not_applicable === 0
      && (level === 'provinsi' || row.coverage?.jenis?.compared === count && row.coverage.jenis.unavailable === 0 && row.coverage.jenis.not_applicable === 0);
  });
}
/** Registry entries are explicit human attestations, never inferred from coverage or a checksum pin.
 * The comparison tool can produce a review candidate, but never writes release_reviews.
 */
export function tenruslResolveOfficialReview(version, data, registry = tenruslReadRegistry()) {
  const records = registry.sources.release_reviews;
  if (records === undefined) return null;
  tenruslAssert(records && typeof records === 'object' && !Array.isArray(records), 'invalid release review registry');
  if (!version || !Object.hasOwn(records, version)) return null;
  const entry = records[version], stats = tenruslStats(data);
  tenruslAssert(entry && typeof entry === 'object' && !Array.isArray(entry) && Object.keys(entry).length === 2 && Object.hasOwn(entry, 'review') && Object.hasOwn(entry, 'comparison'), 'missing official review comparison evidence');
  const { review, comparison } = entry;
  tenruslAssert(tenruslIsOfficialReview(review, version, stats), 'invalid or stale official review');
  tenruslAssert(review.canonical_inventory_sha256 === tenruslCanonicalInventoryDigest(registry), 'official review inventory mismatch');
  const source = registry.sources.sources.find(item => item.id === review.source_id);
  tenruslAssert(source && source.review_status === 'human_attested_integrity_verified' && source.scheme === 'kemendagri' && source.sha256 === review.source_id.slice(9) && source.evidence_sha256 === review.evidence_sha256 && source.scope?.kind === 'national' && Array.isArray(source.scope.codes) && source.scope.codes.length === 0 && typeof source.effective_date === 'string' && source.effective_date <= review.reviewed_at && typeof source.review?.date === 'string' && source.review.date <= review.reviewed_at, 'official review source mismatch');
  tenruslAssert(comparison && comparison.status === 'comparison_only' && comparison.domain === 'kemendagri' && comparison.national_administrative_parity === true && comparison.observed_match === true && comparison.coverage_certified === false && comparison.manifestSha256 === source.sha256 && comparison.canonical_inventory_sha256 === review.canonical_inventory_sha256 && comparison.reference_provenance?.evidence_sha256 === source.evidence_sha256 && comparison.reference_provenance?.effective_date === source.effective_date && comparison.reference_provenance?.source_url === source.source && comparison.reference_provenance?.authority === source.authority && tenruslAdministrativeParity(comparison.comparison, { schemaVersion: 2, scheme: comparison.domain, scope: comparison.scope }, stats), 'invalid official comparison evidence');
  tenruslAssert(createHash('sha256').update(tenruslJson(comparison, true)).digest('hex') === review.comparison_sha256, 'official comparison digest mismatch');
  return review;
}
/** Versioned, bounded lookup extension. Field attestations remain independent of administrative review. */
export function* tenruslLookupPayloads(data, registry = tenruslReadRegistry(), version) {
  const review = tenruslResolveOfficialReview(version, data, registry);
  const groups = new Map();
  const add = (key, row) => { if (!groups.has(key)) groups.set(key, []); groups.get(key).push(row); };
  const coverage = {};
  const proofs = registry.sources.field_coverage ?? {};
  const tally = () => ({ total: 0, filled: 0, null: 0, empty_array: 0, verified: 0, unverified: 0, not_available: 0, not_applicable: 0 });
  const count = (target, value, status) => { target.total++; target[value === null ? 'null' : Array.isArray(value) && !value.length ? 'empty_array' : 'filled']++; target[status]++; };
  for (const level of TENRUSL_LEVELS) {
    const fields = coverage[level] = { kode_kemendagri: tally(), kode_bps: tally(), ...(level === 'kelurahan' ? { kode_pos: tally(), rukun_warga: tally(), rukun_tetangga: tally() } : {}) };
    for (const row of data[level]) {
      const proof = proofs[row.id] ?? {};
      const code = row.kode_kemendagri;
      const bucket = code.replaceAll('.', '').slice(0, 4);
      add(`lookup/official/${bucket}.json`, { code, id: row.id, level });
      count(fields.kode_kemendagri, code, review ? 'verified' : 'unverified');
      count(fields.kode_bps, row.kode_bps, proof.kode_bps?.status ?? (row.kode_bps === null ? 'not_available' : 'unverified'));
      if (level !== 'kelurahan') continue;
      for (const key of ['kode_pos', 'rukun_warga']) count(fields[key], row[key], proof[key]?.status ?? (row[key] === null ? 'not_available' : 'unverified'));
      const rw = row.rukun_warga;
      const rt = rw === null || rw.some(unit => unit.rukun_tetangga === null) ? null : rw.flatMap(unit => unit.rukun_tetangga);
      const rtStatus = proof.rukun_warga?.status === 'not_applicable' ? 'not_applicable' : rt === null ? 'not_available' : proof.rukun_warga?.status === 'verified' ? 'verified' : 'unverified';
      count(fields.rukun_tetangga, rt, rtStatus);
      if (proof.kode_pos?.status === 'verified') for (const postal of row.kode_pos ?? []) add(`lookup/postal/${postal.slice(0, 3)}.json`, { code: postal, id: row.id, source_id: proof.kode_pos.source_id });
      if (proof.rukun_warga) add(`lookup/local/${row.kecamatan_id}.json`, { id: row.id, status: proof.rukun_warga.status, source_id: proof.rukun_warga.source_id });
    }
  }
  for (const [key, rows] of [...groups].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)) {
    const text = tenruslJson(rows); tenruslAssert(Buffer.byteLength(text) <= TENRUSL_RUNTIME_MAX_BYTES, `lookup shard exceeds budget: ${key}`); yield [key, text];
  }
  const report = { lookup_version: 1, official_verification: 'pending', basis: 'canonical snapshot and reviewed field attestations; national official parity not established', stats: tenruslStats(data), coverage, canonical_inventory_sha256: tenruslCanonicalInventoryDigest(registry), sources: registry.sources.sources.map(s => ({ id: s.id, scope: s.scope ?? null, effective_date: s.effective_date ?? null, review_status: s.review_status ?? 'unverified' })) };
  if (review) { report.official_verification = 'approved'; report.basis = 'Human-reviewed national administrative identity parity; enrichment fields retain their individual attestations; not independent government authentication'; report.official_review = review; }
  yield ['lookup/coverage.json', tenruslJson(report)];
  // JSON is a valid YAML 1.2 representation. One authored OpenAPI source, one release artifact.
  const spec = JSON.parse(tenruslReadText(TENRUSL_ROOT, 'docs/openapi.yaml'));
  tenruslAssert(spec.openapi === '3.1.0' && spec.paths && typeof spec.paths === 'object', 'invalid OpenAPI source');
  // Project the approved contract only for the new approved release. Old OpenAPI bytes remain immutable.
  if (review) {
    const schemas = spec.components.schemas;
    schemas.Quality.properties.official_verification = { const: 'approved' };
    schemas.Quality.properties.official_review = { type: 'object', description: 'Version-bound human review of national administrative identity, not all enrichment fields' };
    schemas.Quality.required.push('official_review');
    schemas.OfficialLookup.properties.status = { const: 'verified' };
    schemas.DataMeta.properties.official_verification = { const: 'approved' };
    schemas.DataMeta.properties.official_review = schemas.Quality.properties.official_review;
    schemas.DataMeta.required.push('official_verification', 'official_review');
  }
  yield ['lookup/openapi.json', tenruslJson(spec)];
}
export function tenruslBuildMeta(tenruslVersion, tenruslLayout, tenruslData, tenruslInventoryEntries, tenruslEpoch, tenruslLegacyPapuaPrefix = false) {
  const tenruslIndexes = tenruslInventoryEntries.filter(tenruslEntry => tenruslIsIndex(tenruslEntry.path));
  const tenruslRuntime = tenruslInventoryEntries.filter(tenruslEntry => /^(?:provinsi|kabupaten|kecamatan|kelurahan)\//.test(tenruslEntry.path));
  tenruslAssert(tenruslRuntime.every(tenruslEntry => tenruslEntry.bytes <= TENRUSL_RUNTIME_MAX_BYTES), 'runtime shard exceeds size limit');
  const tenruslMeta = { version: tenruslVersion, layout: tenruslLayout, schema_version: 2, source_policy: 'strict', provenance: tenruslReadRegistry().sources.sources, official_verification: 'pending', search_shards: tenruslInventoryEntries.filter(e => e.path.startsWith('search/') && e.path !== 'search/catalog.json'), search_catalog: tenruslInventoryEntries.find(e => e.path === 'search/catalog.json'), distribution: tenruslInventoryEntries.filter(e => e.path.startsWith('download/') || e.path === 'tree.json').map(e => ({ ...e, storage: 'distribution-origin' })), stats: tenruslStats(tenruslData), runtime: { index_files: tenruslIndexes.length, detail_files: tenruslRuntime.length - tenruslIndexes.length, bytes: tenruslRuntime.reduce((tenruslSum, tenruslEntry) => tenruslSum + tenruslEntry.bytes, 0) } };
  const review = tenruslResolveOfficialReview(tenruslVersion, tenruslData);
  if (review) { tenruslAssert(tenruslInventoryEntries.some(e => e.path === 'lookup/coverage.json'), 'official review requires lookup artifacts'); tenruslMeta.official_verification = 'approved'; tenruslMeta.official_review = review; }
  if (tenruslInventoryEntries.some(e => e.path === 'lookup/coverage.json')) {
    const lookup = tenruslInventoryEntries.filter(e => e.path.startsWith('lookup/'));
    tenruslAssert(lookup.every(e => e.bytes <= TENRUSL_RUNTIME_MAX_BYTES), 'lookup artifact exceeds size limit');
    tenruslMeta.provenance = tenruslReadRegistry().sources.sources.map(s => ({ id: s.id, scope: s.scope ?? null, effective_date: s.effective_date ?? null, review_status: s.review_status ?? 'unverified' }));
    tenruslMeta.lookup_version = 1; tenruslMeta.lookup = { coverage: 'lookup/coverage.json', openapi: 'lookup/openapi.json', files: lookup.length };
  }
  // Optional reproducible build timestamp, never use the current clock as a hidden input.
  if (tenruslEpoch !== undefined) {
    tenruslAssert(typeof tenruslEpoch === 'string' && /^[0-9]{1,12}$/.test(tenruslEpoch), 'invalid SOURCE_DATE_EPOCH');
    tenruslMeta.generated_at = new Date(Number(tenruslEpoch) * 1000).toISOString();
  }
  tenruslAssert(Buffer.byteLength(tenruslJson(tenruslMeta, true)) <= TENRUSL_META_BYTES, 'metadata exceeds bounded runtime budget');
  return tenruslMeta;
}
export function tenruslBuildManifest(tenruslMeta, tenruslInventoryEntries) {
  const tenruslEntries = tenruslInventoryEntries.filter(tenruslEntry => !TENRUSL_CONTROL_FILES.includes(tenruslEntry.path));
  return { version: tenruslMeta.version, layout: tenruslMeta.layout, schema_version: 2, source_policy: tenruslMeta.source_policy, ...(tenruslMeta.official_review ? { official_verification: tenruslMeta.official_verification, official_review: tenruslMeta.official_review } : {}), ...(tenruslMeta.lookup_version === 1 ? { lookup_version: 1, lookup: tenruslMeta.lookup } : {}), provenance: tenruslMeta.provenance, search_shards: tenruslMeta.search_shards, search_catalog: tenruslMeta.search_catalog, distribution: tenruslMeta.distribution, stats: tenruslMeta.stats, files: tenruslEntries.map(tenruslEntry => tenruslEntry.path), file_count: tenruslEntries.length, total_bytes: tenruslEntries.reduce((tenruslSum, tenruslEntry) => tenruslSum + tenruslEntry.bytes, 0), entries: tenruslEntries.map(e => ({ ...e, storage: e.path.startsWith('download/') || e.path === 'tree.json' ? 'distribution-origin' : 'runtime' })) };
}
export function tenruslGenerateManifest(tenruslStage, tenruslData = tenruslReadDataset(tenruslStage.normalized)) {
  const tenruslTarget = tenruslOpenStage(tenruslStage.root);
  const tenruslBefore = tenruslInventory(tenruslTarget.release);
  tenruslAssert(!tenruslBefore.some(tenruslEntry => ['meta.json', ...TENRUSL_CONTROL_FILES].includes(tenruslEntry.path)), 'manifest already exists or stage contains stale control files');
  const tenruslMeta = tenruslBuildMeta(tenruslTarget.version, tenruslTarget.layout, tenruslData, tenruslBefore, process.env.SOURCE_DATE_EPOCH, tenruslTarget.legacyPapuaPrefix);
  tenruslWriteJson(tenruslTarget.release, 'meta.json', tenruslMeta, true);
  tenruslWriteJson(tenruslTarget.release, 'manifest.json', tenruslBuildManifest(tenruslMeta, tenruslInventory(tenruslTarget.release)), true);
  return tenruslMeta;
}
if (tenruslIsMain(import.meta.url)) tenruslRunCli(() => {
  tenruslGenerateManifest(tenruslOpenStage(tenruslParseArgs(['stage']).stage)); console.log('TenRusl PASS: manifest generated');
});
