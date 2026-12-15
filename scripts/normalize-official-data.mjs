/** TenRusl — approved reference normalization, isolated from canonical data. */
import * as tenruslFs from 'node:fs';
import * as tenruslPath from 'node:path';
import { isDeepStrictEqual as tenruslEqual } from 'node:util';
import { TENRUSL_LEVELS, tenruslReadRegistry, tenruslAssert, tenruslWriteJson, tenruslParseArgs, tenruslEnsureDirectory, tenruslStats } from './normalize-ids.mjs';
import { tenruslIsMain, tenruslRunCli } from './normalize-names.mjs';
import { tenruslVerifyReference, tenruslReadBounded, tenruslDecodeJson, tenruslSha256, tenruslReferenceInScope, TENRUSL_REFERENCE_FIELDS } from './fetch-official-reference.mjs';

import { TENRUSL_JENIS_BY_LEVEL } from '../src/core/types.ts';
import { tenruslValidateKemendagriCode, tenruslValidateBpsCode, tenruslValidatePostalCodes, tenruslValidateRukunWarga, tenruslValidateLocalNumber } from '../src/core/validator.ts';
function exact(value, keys) { return value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key)); }
function normalizeLocal(value, id, sourceId) {
  if (value === null) return null;
  tenruslAssert(Array.isArray(value) && value.length <= 10000, 'invalid local collection');
  // Validate unmatched reference rows without assigning them a canonical identity.
  const validationParent = id ?? '6201100120013001';
  const rows = value.map(rw => {
    tenruslAssert(exact(rw, ['nomor', 'jenis', 'nama', 'rukun_tetangga']) && tenruslValidateLocalNumber(rw.nomor), 'invalid reference RW');
    const rwId = `${validationParent}:rw:${rw.nomor}`;
    tenruslAssert(rw.rukun_tetangga === null || Array.isArray(rw.rukun_tetangga) && rw.rukun_tetangga.length <= 10000, 'invalid reference RT collection');
    const rt = rw.rukun_tetangga === null ? null : rw.rukun_tetangga.map(row => {
      tenruslAssert(exact(row, ['nomor', 'jenis', 'nama']) && tenruslValidateLocalNumber(row.nomor), 'invalid reference RT');
      return { ...row, id: `${rwId}:rt:${row.nomor}`, rw_id: rwId, source_id: sourceId };
    });
    return { ...rw, id: rwId, kelurahan_id: validationParent, source_id: sourceId, rukun_tetangga: rt };
  });
  tenruslAssert(tenruslValidateRukunWarga(rows, validationParent), 'invalid or duplicate local units'); return id ? rows : value;
}
export function tenruslNormalizeReferenceDataset(tenruslReference) {
  const registry = tenruslReadRegistry();
  const lookup = new Map(Object.entries(registry.ids.entries).map(([id, row]) => [`${row.level}:${row.kode_kemendagri}`, id]));
  const result = {}, manifest = tenruslReference.manifest, legacy = manifest.schemaVersion === 1;
  const sourceId = `official-${tenruslReference.manifestSha256}`;
  for (const level of TENRUSL_LEVELS) {
    const seen = new Set(); result[level] = tenruslReference.data[level].map(row => {
      const code = row?.kode_kemendagri;
      tenruslAssert(tenruslValidateKemendagriCode(code, level) && !seen.has(code) && tenruslReferenceInScope(manifest, code), `invalid or out-of-scope reference ${level}`); seen.add(code);
      const id = lookup.get(`${level}:${code}`) ?? null;
      if (legacy) {
        tenruslAssert(tenruslValidateBpsCode(row.kode_bps ?? null, level) && typeof row.nama === 'string' && row.nama.trim(), `invalid legacy reference ${level}`);
        return { ...row, level, id };
      }
      const fields = TENRUSL_REFERENCE_FIELDS[manifest.scheme];
      tenruslAssert(Object.keys(row).every(key => ['kode_kemendagri', 'not_applicable', ...fields].includes(key)), `unknown reference field ${level}:${code}`);
      const out = { kode_kemendagri: code, level, id };
      const na = row.not_applicable ?? [];
      tenruslAssert(Array.isArray(na) && new Set(na).size === na.length && na.every(key => fields.includes(key) && ['kode_bps', 'kode_pos', 'rukun_warga'].includes(key) && Object.hasOwn(row, key) && row[key] === null), 'invalid not_applicable declaration');
      for (const key of fields) {
        if (!Object.hasOwn(row, key)) continue;
        const value = row[key];
        if (key === 'kode_bps') tenruslAssert(tenruslValidateBpsCode(value, level), 'invalid BPS code');
        if (key === 'kode_pos') tenruslAssert(level === 'kelurahan' && tenruslValidatePostalCodes(value), 'invalid postal codes');
        if (key === 'nama') tenruslAssert(typeof value === 'string' && value.length <= 512 && value.trim() === value && value.length > 0 && !/[\p{Cc}\p{Cf}]/u.test(value), 'invalid reference name');
        if (key === 'jenis') tenruslAssert(level !== 'provinsi' && TENRUSL_JENIS_BY_LEVEL[level]?.includes(value), 'invalid reference kind');
        out[key] = key === 'rukun_warga' ? normalizeLocal(value, id, sourceId) : key === 'kode_pos' && Array.isArray(value) ? [...value].sort() : value;
      }
      tenruslAssert(fields.some(key => Object.hasOwn(out, key)), 'empty observed reference row');
      if (na.length) out.not_applicable = na;
      return out;
    }).sort((a, b) => a.kode_kemendagri.localeCompare(b.kode_kemendagri));
  }
  // Partial official sources need not repeat ancestors; national legacy hierarchy must.
  if (legacy || (manifest.scheme === 'kemendagri' && manifest.scope.kind === 'national' && Object.keys(manifest.files).length === 4)) for (let i = 1; i < TENRUSL_LEVELS.length; i++) {
    const parents = new Set(result[TENRUSL_LEVELS[i - 1]].map(row => row.kode_kemendagri));
    for (const row of result[TENRUSL_LEVELS[i]]) tenruslAssert(parents.has(row.kode_kemendagri.slice(0, row.kode_kemendagri.lastIndexOf('.'))), `orphan reference ${row.kode_kemendagri}`);
  }
  return result;
}
export async function tenruslNormalizeOfficialData(tenruslStage, tenruslDigest) {
  const tenruslReference = await tenruslVerifyReference(tenruslStage, tenruslDigest);
  const tenruslData = tenruslNormalizeReferenceDataset(tenruslReference);
  const tenruslOutput = tenruslPath.join(tenruslReference.stage, 'normalized');
  tenruslAssert(!tenruslFs.existsSync(tenruslOutput), 'normalized reference already exists; use a fresh intake');
  const tenruslTemp = tenruslFs.mkdtempSync(tenruslPath.join(tenruslReference.stage, 'normalize-'));
  try {
    for (const tenruslLevel of TENRUSL_LEVELS) tenruslWriteJson(tenruslTemp, `${tenruslLevel}.json`, tenruslData[tenruslLevel], true);
    tenruslWriteJson(tenruslTemp, 'normalization.json', { schemaVersion: 2, manifestSha256: tenruslDigest, counts: tenruslStats(tenruslData), status: 'staged-not-approved-for-publication' }, true);
    tenruslFs.renameSync(tenruslTemp, tenruslOutput);
    return { stage: tenruslReference.stage, normalized: tenruslOutput, counts: tenruslStats(tenruslData) };
  } finally { if (tenruslFs.existsSync(tenruslTemp)) tenruslFs.rmSync(tenruslTemp, { recursive: true, force: true }); }
}
export async function tenruslLoadNormalizedReference(tenruslStage, tenruslDigest) {
  const tenruslReference = await tenruslVerifyReference(tenruslStage, tenruslDigest);
  const tenruslExpected = tenruslNormalizeReferenceDataset(tenruslReference);
  const tenruslDir = tenruslEnsureDirectory(tenruslPath.join(tenruslReference.stage, 'normalized'));
  const tenruslFiles = Object.create(null);
  for (const tenruslLevel of TENRUSL_LEVELS) {
    const tenruslBytes = await tenruslReadBounded(tenruslDir, `${tenruslLevel}.json`);
    tenruslAssert(tenruslEqual(tenruslDecodeJson(tenruslBytes), tenruslExpected[tenruslLevel]), `normalized reference tampered: ${tenruslLevel}`);
    tenruslFiles[tenruslLevel] = tenruslSha256(tenruslBytes);
  }
  return { ...tenruslReference, data: tenruslExpected, normalizedHashes: { ...tenruslFiles } };
}
if (tenruslIsMain(import.meta.url)) tenruslRunCli(async () => {
  const tenruslArgs = tenruslParseArgs(['reference', 'sha256']);
  console.log(JSON.stringify(await tenruslNormalizeOfficialData(tenruslArgs.reference, tenruslArgs.sha256), null, 2));
});
