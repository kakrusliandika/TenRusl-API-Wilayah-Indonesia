/** TenRusl — offline, pinned official-reference intake. No mock or implicit network fallback.
 * Usage: node scripts/fetch-official-reference.mjs --manifest data/reference/manifest.json
 *   --sha256 <trusted manifest SHA-256> --approve-provenance
 * Manifest example (values must be supplied from actual reviewed evidence):
 * {schemaVersion:1,classification:'official',authority:'Kemendagri',scheme:'kemendagri',
 *  scope:'national',format:'official-code-v2'|'canonical-v2',releaseId:'...',releaseDate:'YYYY-MM-DD',
 *  sourceUrl:'https://...kemendagri.go.id/...',review:{reviewer:'...',date:'YYYY-MM-DD'},
 *  evidence:{file:'evidence.pdf',sha256:'...',url:'https://...kemendagri.go.id/...'},
 *  files:{provinsi:{file:'provinsi.json',sha256:'...'},kabupaten:...,kecamatan:...,kelurahan:...}}
 * Approval is a human attestation, not cryptographic proof of government authorship.
 */
import * as tenruslFs from 'node:fs';
import * as tenruslFsp from 'node:fs/promises';
import * as tenruslPath from 'node:path';
import { createHash as tenruslCreateHash } from 'node:crypto';
import { TENRUSL_ROOT, TENRUSL_STAGE_ROOT, TENRUSL_LEVELS, tenruslAssert, tenruslEnsureDirectory, tenruslSafeFile, tenruslParseArgs, tenruslWriteJson } from './normalize-ids.mjs';
import { tenruslIsMain, tenruslRunCli } from './normalize-names.mjs';

export const TENRUSL_MAX_SOURCE_BYTES = 64 * 1024 * 1024;
const TENRUSL_TIMEOUT_MS = 15_000;
const TENRUSL_MANIFEST_BYTES = 128 * 1024;
export function tenruslSha256(tenruslBytes) { return tenruslCreateHash('sha256').update(tenruslBytes).digest('hex'); }
export function tenruslCheckDigest(tenruslDigest) {
  tenruslAssert(typeof tenruslDigest === 'string' && /^[a-f0-9]{64}$/.test(tenruslDigest), 'expected lowercase SHA-256');
}
export function tenruslDecodeJson(tenruslBytes) {
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(tenruslBytes));
}
export async function tenruslReadBounded(tenruslBase, tenruslFile, tenruslLimit = TENRUSL_MAX_SOURCE_BYTES) {
  const tenruslPathname = tenruslSafeFile(tenruslBase, tenruslFile);
  const tenruslHandle = await tenruslFsp.open(tenruslPathname, 'r');
  const tenruslSignal = AbortSignal.timeout(TENRUSL_TIMEOUT_MS);
  try {
    const tenruslStat = await tenruslHandle.stat();
    tenruslAssert(tenruslStat.isFile() && tenruslStat.nlink === 1 && tenruslStat.size > 0 && tenruslStat.size <= tenruslLimit, `invalid size/type: ${tenruslFile}`);
    const tenruslBuffer = Buffer.allocUnsafe(tenruslStat.size);
    let tenruslOffset = 0;
    while (tenruslOffset < tenruslBuffer.length) {
      tenruslSignal.throwIfAborted();
      const { bytesRead: tenruslRead } = await tenruslHandle.read(tenruslBuffer, tenruslOffset, Math.min(1024 * 1024, tenruslBuffer.length - tenruslOffset), tenruslOffset);
      tenruslAssert(tenruslRead > 0, `truncated file: ${tenruslFile}`);
      tenruslOffset += tenruslRead;
    }
    tenruslSignal.throwIfAborted();
    const tenruslAfter = await tenruslHandle.stat();
    tenruslAssert(tenruslAfter.size === tenruslStat.size && tenruslAfter.mtimeMs === tenruslStat.mtimeMs, `source changed: ${tenruslFile}`);
    return tenruslBuffer;
  } finally { await tenruslHandle.close(); }
}
export function tenruslNewAuditStage(tenruslKind) {
  tenruslAssert(['reference', 'historical', 'comparison', 'report', 'enrichment'].includes(tenruslKind), 'invalid audit stage kind');
  tenruslEnsureDirectory(TENRUSL_STAGE_ROOT, true);
  return tenruslFs.mkdtempSync(tenruslPath.join(TENRUSL_STAGE_ROOT, `${tenruslKind}-`));
}
export function tenruslOpenReferenceStage(tenruslInput) {
  tenruslAssert(typeof tenruslInput === 'string' && tenruslInput.length > 0, '--reference required');
  const tenruslStage = tenruslPath.resolve(TENRUSL_ROOT, tenruslInput);
  tenruslAssert(tenruslPath.dirname(tenruslStage) === TENRUSL_STAGE_ROOT && /^reference-[A-Za-z0-9]+$/.test(tenruslPath.basename(tenruslStage)), 'invalid reference stage');
  return tenruslEnsureDirectory(tenruslStage);
}
function tenruslText(tenruslValue) { return typeof tenruslValue === 'string' && tenruslValue.trim() === tenruslValue && tenruslValue.length > 0 && tenruslValue.length <= 512 && !/[\p{Cc}\p{Cf}\ufffd]/u.test(tenruslValue); }
function tenruslDate(tenruslValue) {
  return typeof tenruslValue === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(tenruslValue) && Number.isFinite(Date.parse(tenruslValue)) && new Date(tenruslValue).toISOString().slice(0, 10) === tenruslValue && tenruslValue <= new Date().toISOString().slice(0, 10);
}
const DOMAIN_HOSTS = Object.freeze({ kemendagri: ['kemendagri.go.id', 'peraturan.bpk.go.id'], bps: ['bps.go.id', 'data.go.id'], postal: ['posindonesia.co.id', 'data.go.id'], local: ['go.id'] });
export const TENRUSL_REFERENCE_FIELDS = Object.freeze({ kemendagri: ['nama', 'jenis'], bps: ['kode_bps'], postal: ['kode_pos'], local: ['rukun_warga'] });
export function tenruslReferenceInScope(manifest, code) {
  return manifest.scope === 'national' || manifest.scope?.kind === 'national' || manifest.scope?.codes?.some(prefix => code === prefix || code.startsWith(prefix + '.')) === true;
}
function tenruslOfficialUrl(tenruslValue, scheme = 'kemendagri') {
  tenruslAssert(typeof tenruslValue === 'string' && tenruslValue.length <= 2048, 'invalid official URL');
  const tenruslUrl = new URL(tenruslValue);
  tenruslAssert(tenruslUrl.protocol === 'https:' && !tenruslUrl.username && !tenruslUrl.password && !tenruslUrl.port && DOMAIN_HOSTS[scheme]?.some(host => tenruslUrl.hostname === host || tenruslUrl.hostname.endsWith('.' + host)), 'official HTTPS provenance host required');
}
function tenruslValidateManifest(tenruslManifest) {
  const legacy = tenruslManifest?.schemaVersion === 1;
  tenruslAssert(tenruslManifest?.classification === 'official' && (legacy || tenruslManifest.schemaVersion === 2), 'unsupported or non-official manifest');
  const scheme = tenruslManifest.scheme;
  if (legacy) {
    tenruslAssert(tenruslManifest.authority === 'Kemendagri' && scheme === 'kemendagri' && tenruslManifest.scope === 'national' && ['official-code-v2', 'canonical-v2'].includes(tenruslManifest.format), 'invalid legacy manifest');
  } else {
    tenruslAssert(Object.hasOwn(TENRUSL_REFERENCE_FIELDS, scheme) && tenruslManifest.format === 'official-fields-v2' && tenruslText(tenruslManifest.authority) && tenruslText(tenruslManifest.license) && tenruslDate(tenruslManifest.effectiveDate), 'invalid domain/effective date/license');
    const scope = tenruslManifest.scope;
    tenruslAssert(scope && ['national', 'regional'].includes(scope.kind) && Array.isArray(scope.codes) && scope.codes.length <= 10000 && new Set(scope.codes).size === scope.codes.length && (scope.kind === 'national' ? scope.codes.length === 0 : scope.codes.length > 0) && scope.codes.every(code => typeof code === 'string' && /^\d{2}(?:\.\d{2}){0,2}(?:\.\d{4})?$/.test(code) && (!/\.\d{4}$/.test(code) || code.split('.').length === 4)), 'invalid reference scope');
    tenruslAssert(scheme !== 'local' || scope.kind === 'regional', 'local evidence must be region scoped');
  }
  tenruslAssert(tenruslText(tenruslManifest.releaseId) && tenruslDate(tenruslManifest.releaseDate) && tenruslText(tenruslManifest.review?.reviewer) && tenruslDate(tenruslManifest.review?.date) && tenruslManifest.review.date >= tenruslManifest.releaseDate && (legacy || tenruslManifest.review.date >= tenruslManifest.effectiveDate), 'invalid publication/review metadata');
  tenruslOfficialUrl(tenruslManifest.sourceUrl, scheme);
  tenruslOfficialUrl(tenruslManifest.evidence?.url, scheme);
  const levels = Object.keys(tenruslManifest.files ?? {});
  tenruslAssert(levels.length > 0 && levels.every(level => TENRUSL_LEVELS.includes(level)) && (!legacy || levels.length === 4) && (!['postal', 'local'].includes(scheme) || levels.length === 1 && levels[0] === 'kelurahan'), 'invalid reference level inventory');
  const tenruslNames = new Set();
  for (const tenruslEntry of [...levels.map(tenruslLevel => tenruslManifest.files[tenruslLevel]), tenruslManifest.evidence]) {
    tenruslCheckDigest(tenruslEntry?.sha256);
    tenruslAssert(typeof tenruslEntry.file === 'string' && !tenruslNames.has(tenruslEntry.file.toLowerCase()), 'missing or duplicate source file');
    tenruslNames.add(tenruslEntry.file.toLowerCase());
  }
  return tenruslManifest;
}
async function tenruslReadPinned(tenruslDir, tenruslName, tenruslDigest, tenruslLimit) {
  tenruslCheckDigest(tenruslDigest);
  const tenruslBytes = await tenruslReadBounded(tenruslDir, tenruslName, tenruslLimit);
  tenruslAssert(tenruslSha256(tenruslBytes) === tenruslDigest, `checksum mismatch: ${tenruslName}`);
  return tenruslBytes;
}
export async function tenruslVerifyReference(tenruslInput, tenruslDigest) {
  const tenruslStage = tenruslOpenReferenceStage(tenruslInput);
  const tenruslManifest = tenruslValidateManifest(tenruslDecodeJson(await tenruslReadPinned(tenruslStage, 'manifest.json', tenruslDigest, TENRUSL_MANIFEST_BYTES)));
  const tenruslStatus = tenruslDecodeJson(await tenruslReadBounded(tenruslStage, 'provenance.json', TENRUSL_MANIFEST_BYTES));
  tenruslAssert(tenruslStatus.status === 'review-attested-integrity-verified' && tenruslStatus.manifestSha256 === tenruslDigest, 'reference not approved or incomplete');
  await tenruslReadPinned(tenruslStage, 'evidence.bin', tenruslManifest.evidence.sha256);
  const tenruslData = Object.create(null);
  for (const tenruslLevel of TENRUSL_LEVELS) {
    if (!Object.hasOwn(tenruslManifest.files, tenruslLevel)) { tenruslData[tenruslLevel] = []; continue; }
    tenruslData[tenruslLevel] = tenruslDecodeJson(await tenruslReadPinned(tenruslStage, `source/${tenruslLevel}.json`, tenruslManifest.files[tenruslLevel].sha256));
    tenruslAssert(Array.isArray(tenruslData[tenruslLevel]) && tenruslData[tenruslLevel].length > 0, `invalid source level: ${tenruslLevel}`);
  }
  return { stage: tenruslStage, manifest: tenruslManifest, manifestSha256: tenruslDigest, data: { ...tenruslData } };
}
export async function tenruslFetchOfficialReference(tenruslArgs) {
  if (!tenruslArgs.manifest) {
    tenruslAssert(!tenruslArgs.sha256 && !tenruslArgs['approve-provenance'], '--manifest required with approval');
    const tenruslStage = tenruslNewAuditStage('reference');
    tenruslWriteJson(tenruslStage, 'provenance.json', { status: 'unverified', reason: 'No reviewed official input supplied; no network or mock fallback.' }, true);
    return { stage: tenruslStage, status: 'unverified' };
  }
  tenruslAssert(tenruslArgs['approve-provenance'] === true, '--approve-provenance requires prior human review of source and evidence');
  const tenruslSource = tenruslPath.resolve(TENRUSL_ROOT, tenruslArgs.manifest);
  const tenruslDir = tenruslEnsureDirectory(tenruslPath.dirname(tenruslSource));
  const tenruslBytes = await tenruslReadPinned(tenruslDir, tenruslPath.basename(tenruslSource), tenruslArgs.sha256, TENRUSL_MANIFEST_BYTES);
  const tenruslManifest = tenruslValidateManifest(tenruslDecodeJson(tenruslBytes));
  const tenruslStage = tenruslNewAuditStage('reference');
  try {
    tenruslFs.writeFileSync(tenruslSafeFile(tenruslStage, 'manifest.json', true), tenruslBytes, { flag: 'wx' });
    const tenruslEvidence = await tenruslReadPinned(tenruslDir, tenruslManifest.evidence.file, tenruslManifest.evidence.sha256);
    tenruslFs.writeFileSync(tenruslSafeFile(tenruslStage, 'evidence.bin', true), tenruslEvidence, { flag: 'wx' });
    for (const tenruslLevel of TENRUSL_LEVELS) {
      if (!Object.hasOwn(tenruslManifest.files, tenruslLevel)) continue;
      const tenruslEntry = tenruslManifest.files[tenruslLevel];
      const tenruslPayload = await tenruslReadPinned(tenruslDir, tenruslEntry.file, tenruslEntry.sha256);
      const tenruslRows = tenruslDecodeJson(tenruslPayload);
      tenruslAssert(Array.isArray(tenruslRows) && tenruslRows.length > 0, `invalid source level: ${tenruslLevel}`);
      tenruslFs.writeFileSync(tenruslSafeFile(tenruslStage, `source/${tenruslLevel}.json`, true), tenruslPayload, { flag: 'wx' });
    }
    tenruslWriteJson(tenruslStage, 'provenance.json', { status: 'review-attested-integrity-verified', manifestSha256: tenruslArgs.sha256, importedAt: new Date().toISOString(), authenticity: 'human-attested-not-independently-authenticated' }, true);
    await tenruslVerifyReference(tenruslStage, tenruslArgs.sha256);
    return { stage: tenruslStage, status: 'review-attested-integrity-verified', manifestSha256: tenruslArgs.sha256 };
  } catch (tenruslError) { tenruslFs.rmSync(tenruslStage, { recursive: true, force: true }); throw tenruslError; }
}
if (tenruslIsMain(import.meta.url)) tenruslRunCli(async () => {
  const tenruslResult = await tenruslFetchOfficialReference(tenruslParseArgs(['manifest', 'sha256'], ['approve-provenance']));
  console.log(JSON.stringify(tenruslResult, null, 2));
  if (tenruslResult.status === 'unverified') process.exitCode = 1;
});
