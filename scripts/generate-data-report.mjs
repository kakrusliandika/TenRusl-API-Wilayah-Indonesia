/** Coverage is observed from canonical values and registry attestations, never inferred from a filled field. */
import { TENRUSL_LEVELS, tenruslNormalizeRaw, tenruslReadRegistry, tenruslStats, tenruslParseArgs, tenruslWriteJson, tenruslVersion } from './normalize-ids.mjs';
import { tenruslNewAuditStage } from './fetch-official-reference.mjs';
import { tenruslCompareOfficialData } from './compare-official-data.mjs';
import { tenruslIsMain, tenruslRunCli } from './normalize-names.mjs';
import { tenruslResolveOfficialReview } from './generate-json-manifest.mjs';
const fields = ['kode_kemendagri', 'kode_bps', 'kode_pos', 'rukun_warga', 'rukun_tetangga', 'luas_wilayah_m2', 'dasar_hukum', 'tahun_berdiri', 'tahun_resmi', 'logo', 'ibu_kota'];
const tally = () => ({ total: 0, null: 0, empty_array: 0, filled: 0, invalid: 0, verified: 0, unverified: 0, not_available: 0, not_applicable: 0 });
function observed(row, key, registry, review) {
  if (key === 'kode_kemendagri') return { value: row[key], status: review ? 'verified' : 'unverified' };
  const coverage = registry.sources.field_coverage?.[row.id] ?? {};
  if (key === 'rukun_tetangga') {
    const rw = row.rukun_warga, proof = coverage.rukun_warga;
    if (proof?.status === 'not_applicable') return { value: null, status: 'not_applicable' };
    if (rw === null || rw.some(item => item.rukun_tetangga === null)) return { value: null, status: 'not_available' };
    return { value: rw.flatMap(item => item.rukun_tetangga), status: proof?.status === 'verified' ? 'verified' : 'unverified' };
  }
  const value = row[key], proof = coverage[key]; return { value, status: proof?.status ?? (value === null ? 'not_available' : 'unverified') };
}
export async function tenruslGenerateDataReport(args = {}) {
  const data = tenruslNormalizeRaw(), registry = tenruslReadRegistry(), version = tenruslVersion(args.version), review = tenruslResolveOfficialReview(version, data, registry), unknown = {}, coverage = {}, byProvince = {}, byKind = {}, bySource = {}, missing = [];
  for (const level of TENRUSL_LEVELS) {
    unknown[level] = {}; coverage[level] = {};
    for (const row of data[level]) {
      for (const [key, value] of Object.entries(row)) if (value === null) unknown[level][key] = (unknown[level][key] ?? 0) + 1;
      const province = byProvince[row.provinsi_id] ??= {}; const perLevel = province[level] ??= {};
      const kind = byKind[row.level + ':' + (row.jenis ?? row.level)] ??= {};
      for (const key of fields) {
        if (!Object.hasOwn(row, key) && !(key === 'rukun_tetangga' && level === 'kelurahan')) continue;
        const { value, status } = observed(row, key, registry, review);
        const shape = value === null ? 'null' : Array.isArray(value) && value.length === 0 ? 'empty_array' : 'filled';
        for (const target of [coverage[level], perLevel, kind]) { const item = target[key] ??= tally(); item.total++; item[shape]++; item[status]++; }
        const proof = key === 'kode_kemendagri' && review ? { source_id: review.source_id } : registry.sources.field_coverage?.[row.id]?.[key === 'rukun_tetangga' ? 'rukun_warga' : key];
        if (proof) { const source = bySource[proof.source_id] ??= {}; const item = source[key] ??= tally(); item.total++; item[shape]++; item[status]++; }
        if (['kode_kemendagri', 'kode_bps', 'kode_pos', 'rukun_warga', 'rukun_tetangga'].includes(key) && status !== 'verified' && status !== 'not_applicable') missing.push({ id: row.id, level, provinsi_id: row.provinsi_id, kode_kemendagri: row.kode_kemendagri, field: key, status, shape });
      }
    }
  }
  const comparison = args.reference ? await tenruslCompareOfficialData(args) : null;
  const report = { structural: 'PASS', version, official_verification: review ? 'approved' : 'pending', ...(review ? { official_review: review } : {}), verification_basis: 'Registry attestations are human-reviewed integrity evidence, not independent government authentication. Invalid canonical data aborts this report.', stats: tenruslStats(data), unknown, coverage, byProvince, byKind, bySource, sources: registry.sources.sources, baseline_note: registry.sources.baseline_note, comparison, missing_records: missing.length };
  const stage = tenruslNewAuditStage('report'); tenruslWriteJson(stage, 'report.json', report, true); tenruslWriteJson(stage, 'missing-records.json', missing); return { stage, ...report };
}
if (tenruslIsMain(import.meta.url)) tenruslRunCli(async () => console.log(JSON.stringify(await tenruslGenerateDataReport(tenruslParseArgs(['reference', 'sha256', 'version'])), null, 2)));
