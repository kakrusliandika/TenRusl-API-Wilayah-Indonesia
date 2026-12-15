/** TenRusl — bounded file inventory and release budgets. No writes or deployment.
 * Provider limits: https://developers.cloudflare.com/workers/platform/limits/
 * https://vercel.com/docs/functions/limitations (conservative standard tier budget).
 * https://docs.netlify.com/build/edge-functions/limits/ (compressed bundle, not source).
 */
import { TENRUSL_DATA_VERSION } from '../src/core/config.ts';
import { TENRUSL_META_BYTES } from '../src/core/data-reader.ts';
import * as tenruslFs from 'node:fs';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import * as tenruslPath from 'node:path';
import { fileURLToPath as tenruslFileURLToPath, pathToFileURL as tenruslPathToFileURL } from 'node:url';
export const TENRUSL_GATE_ROOT = tenruslPath.resolve(tenruslPath.dirname(tenruslFileURLToPath(import.meta.url)), '..');
const TENRUSL_KIB = 1024;
const TENRUSL_MIB = 1024 * TENRUSL_KIB;
export const TENRUSL_BUDGETS = Object.freeze({
  index: 500 * TENRUSL_KIB, metadata: TENRUSL_META_BYTES, manifest: 8 * TENRUSL_MIB,
  checksum: 8 * TENRUSL_MIB, distribution: 128 * TENRUSL_MIB, html: 200 * TENRUSL_KIB,
  static: 1 * TENRUSL_MIB, source: 128 * TENRUSL_KIB, compiled: 512 * TENRUSL_KIB,
  runtimeTotal: 48 * TENRUSL_MIB, runtimeDownloads: 128 * TENRUSL_MIB,
  fullRelease: 256 * TENRUSL_MIB, compiledTotal: 8 * TENRUSL_MIB,
  cloudflareAsset: 25 * TENRUSL_MIB, cloudflareCount: 20000,
  cloudflareProjectTotal: 128 * TENRUSL_MIB, vercelFunction: 250_000_000,
  netlifyCompressed: 20_000_000, frontendTotal: 2 * TENRUSL_MIB, frontendEntryGzip: 50 * TENRUSL_KIB,
});
export { TENRUSL_FRONTEND_FILES as TENRUSL_STATIC_FILES } from '../src/core/frontend-inventory.ts';
import { TENRUSL_FRONTEND_FILES as TENRUSL_STATIC_FILES } from '../src/core/frontend-inventory.ts';
export const TENRUSL_DOWNLOAD_FILES = Object.freeze(['download/all.min.json', 'download/all.csv', 'download/all.ndjson']);
export const TENRUSL_INDEX_PATTERN = /^(?:provinsi\/index|kabupaten\/\d{4}\/index|kecamatan\/\d{4}\/\d{8}\/index|kelurahan\/\d{4}\/\d{8}\/\d{12}\/index)\.json$/;
const TENRUSL_DISTRIBUTION_PATTERN = /^(?:tree\.json|download\/(?:all\.min\.json|all\.csv|all\.ndjson|provinsi\.json|kabupaten\.json|kecamatan\.json|kelurahan\.json))$/;
export function tenruslGateAssert(tenruslCondition, tenruslMessage) { if (!tenruslCondition) throw new Error(tenruslMessage); }
export function tenruslGateMain(tenruslUrl) { return Boolean(process.argv[1]) && tenruslPathToFileURL(tenruslPath.resolve(process.argv[1])).href === tenruslUrl; }
export function tenruslGateArgs(tenruslValues = [], tenruslFlags = [], tenruslArgv = process.argv.slice(2)) {
  const tenruslResult = Object.create(null);
  for (let tenruslIndex = 0; tenruslIndex < tenruslArgv.length; tenruslIndex++) {
    const tenruslArg = tenruslArgv[tenruslIndex];
    tenruslGateAssert(tenruslArg.startsWith('--'), 'unexpected argument');
    const tenruslKey = tenruslArg.slice(2);
    tenruslGateAssert(!Object.hasOwn(tenruslResult, tenruslKey), 'duplicate option');
    if (tenruslFlags.includes(tenruslKey)) tenruslResult[tenruslKey] = true;
    else {
      tenruslGateAssert(tenruslValues.includes(tenruslKey), 'unknown option');
      const tenruslValue = tenruslArgv[++tenruslIndex];
      tenruslGateAssert(tenruslValue && !tenruslValue.startsWith('--'), 'missing option value');
      tenruslResult[tenruslKey] = tenruslValue;
    }
  }
  return tenruslResult;
}
export function tenruslGatePath(tenruslRoot, tenruslRelative, tenruslMissing = false) {
  tenruslGateAssert(typeof tenruslRelative === 'string' && !tenruslRelative.includes('\\') && !tenruslRelative.includes(':') && !/[\x00-\x1f\x7f]/.test(tenruslRelative) && tenruslRelative.split('/').every(tenruslPart => tenruslPart && tenruslPart !== '.' && tenruslPart !== '..'), 'unsafe relative path');
  let tenruslCurrent = tenruslPath.resolve(tenruslRoot);
  const tenruslParts = tenruslRelative.split('/');
  for (const [tenruslIndex, tenruslPart] of tenruslParts.entries()) {
    tenruslCurrent = tenruslPath.join(tenruslCurrent, tenruslPart);
    const tenruslStat = tenruslFs.lstatSync(tenruslCurrent, { throwIfNoEntry: false });
    if (!tenruslStat && tenruslMissing) return null;
    tenruslGateAssert(tenruslStat && !tenruslStat.isSymbolicLink(), `missing or unsafe path: ${tenruslRelative}`);
    tenruslGateAssert(tenruslIndex === tenruslParts.length - 1 || tenruslStat.isDirectory(), `non-directory ancestor: ${tenruslRelative}`);
  }
  return tenruslCurrent;
}
export function tenruslGateInventory(tenruslBase, tenruslSkip = () => false) {
  const tenruslFiles = [];
  const tenruslRootStat = tenruslFs.lstatSync(tenruslBase);
  tenruslGateAssert(tenruslRootStat.isDirectory() && !tenruslRootStat.isSymbolicLink(), 'unsafe inventory root');
  function tenruslWalk(tenruslDirectory, tenruslPrefix = '') {
    for (const tenruslEntry of tenruslFs.readdirSync(tenruslDirectory, { withFileTypes: true })) {
      const tenruslRelative = tenruslPrefix + tenruslEntry.name;
      tenruslGateAssert(!/[\\:\x00-\x1f\x7f]/.test(tenruslEntry.name), 'unsafe inventory name');
      if (tenruslSkip(tenruslRelative, tenruslEntry)) continue;
      const tenruslAbsolute = tenruslPath.join(tenruslDirectory, tenruslEntry.name);
      const tenruslStat = tenruslFs.lstatSync(tenruslAbsolute);
      tenruslGateAssert(!tenruslStat.isSymbolicLink(), `symlink in inventory: ${tenruslRelative}`);
      if (tenruslStat.isDirectory()) tenruslWalk(tenruslAbsolute, tenruslRelative + '/');
      else {
        tenruslGateAssert(tenruslStat.isFile() && tenruslStat.nlink === 1, `non-regular or hardlinked file: ${tenruslRelative}`);
        tenruslFiles.push({ path: tenruslRelative, bytes: tenruslStat.size });
        tenruslGateAssert(tenruslFiles.length <= 250000, 'inventory file count exceeds audit budget');
      }
    }
  }
  tenruslWalk(tenruslBase);
  return tenruslFiles.sort((tenruslA, tenruslB) => tenruslA.path < tenruslB.path ? -1 : tenruslA.path > tenruslB.path ? 1 : 0);
}
export function tenruslGateRead(tenruslRoot, tenruslRelative, tenruslLimit = 8 * TENRUSL_MIB) {
  const tenruslFile = tenruslGatePath(tenruslRoot, tenruslRelative);
  const tenruslStat = tenruslFs.lstatSync(tenruslFile);
  tenruslGateAssert(tenruslStat.isFile() && tenruslStat.nlink === 1 && tenruslStat.size <= tenruslLimit, `unsafe or oversized input: ${tenruslRelative}`);
  return new TextDecoder('utf-8', { fatal: true }).decode(tenruslFs.readFileSync(tenruslFile));
}
export function tenruslGateJson(tenruslRoot, tenruslRelative, tenruslLimit) { return JSON.parse(tenruslGateRead(tenruslRoot, tenruslRelative, tenruslLimit)); }
export function tenruslGateResult(tenruslName, tenruslStatus, tenruslDetail, tenruslExtra = {}) { return { name: tenruslName, status: tenruslStatus, detail: tenruslDetail, ...tenruslExtra }; }
export function tenruslGatePrint(tenruslResults) {
  for (const tenruslResult of tenruslResults) console.log(`TenRusl ${tenruslResult.status}: ${tenruslResult.name} — ${tenruslResult.detail}`);
  const tenruslSummary = Object.fromEntries(['PASS', 'FAIL', 'BLOCKED'].map(tenruslStatus => [tenruslStatus, tenruslResults.filter(tenruslItem => tenruslItem.status === tenruslStatus).length]));
  console.log('TenRusl summary: ' + JSON.stringify(tenruslSummary));
  return tenruslSummary.FAIL ? 1 : tenruslSummary.BLOCKED ? 2 : 0;
}
export function tenruslGateVersion(tenruslRoot = TENRUSL_GATE_ROOT, tenruslOverride) {
  const tenruslValue = tenruslOverride ?? process.env.TENRUSL_DATA_VERSION ?? TENRUSL_DATA_VERSION;
  tenruslGateAssert(/^v\d+\.\d+\.\d+(?:-[A-Za-z0-9]+(?:[.-][A-Za-z0-9]+)*)?$/.test(tenruslValue) && tenruslValue.length <= 80, 'invalid data version');
  return tenruslValue;
}
export function tenruslCheckFilesize(tenruslRoot = TENRUSL_GATE_ROOT, tenruslOptions = {}) {
  const tenruslResults = [];
  const tenruslVersion = tenruslGateVersion(tenruslRoot, tenruslOptions.version);
  const tenruslRecord = (tenruslName, tenruslWork) => {
    try { const tenruslDetail = tenruslWork(); tenruslResults.push(tenruslGateResult(tenruslName, 'PASS', tenruslDetail)); }
    catch (tenruslError) { tenruslResults.push(tenruslGateResult(tenruslName, 'FAIL', tenruslError instanceof Error ? tenruslError.message : 'inventory error')); }
  };
  const tenruslSum = tenruslEntries => tenruslEntries.reduce((tenruslTotal, tenruslItem) => tenruslTotal + tenruslItem.bytes, 0);
  const tenruslSize = (tenruslEntry, tenruslLimit) => tenruslGateAssert(tenruslEntry.bytes > 0 && tenruslEntry.bytes <= tenruslLimit, `${tenruslEntry.path}: ${tenruslEntry.bytes} bytes outside 1..${tenruslLimit}`);
  for (const tenruslDirectory of ['src', 'adapters', 'scripts', 'tests', 'frontend']) tenruslRecord(`source budget ${tenruslDirectory}`, () => {
    const tenruslEntries = tenruslGateInventory(tenruslGatePath(tenruslRoot, tenruslDirectory)).filter(tenruslItem => tenruslItem.path !== 'core/frontend-inventory.ts' && (tenruslDirectory === 'frontend' ? /\.(?:js|css|svg|json|html|md)$/.test(tenruslItem.path) : /\.(?:[cm]?[jt]s|tsx|py)$/.test(tenruslItem.path)));
    tenruslGateAssert(tenruslEntries.length > 0, 'no source files');
    for (const tenruslEntry of tenruslEntries) tenruslSize(tenruslEntry, TENRUSL_BUDGETS.source);
    return `${tenruslEntries.length} source files`;
  });
  const tenruslReleasePath = `public/data/${tenruslVersion}`;
  if (!tenruslGatePath(tenruslRoot, tenruslReleasePath, true)) tenruslResults.push(tenruslGateResult('dataset budgets', 'BLOCKED', 'release not built'));
  else tenruslRecord('dataset budgets and regression', () => {
    const tenruslRelease = tenruslGatePath(tenruslRoot, tenruslReleasePath);
    const tenruslEntries = tenruslGateInventory(tenruslRelease);
    const tenruslMeta = tenruslGateJson(tenruslRelease, 'meta.json', TENRUSL_BUDGETS.metadata);
    tenruslGateAssert(tenruslMeta.version === tenruslVersion && tenruslMeta.layout === 'parent-index' && tenruslMeta.schema_version === 2, 'invalid release metadata');
    const tenruslIndexes = [], tenruslDetails = [], tenruslDownloads = [];
    const tenruslRequired = new Set(['meta.json', 'manifest.json', 'checksum.json', 'tree.json', 'search/catalog.json', ...TENRUSL_DOWNLOAD_FILES, 'download/provinsi.json', 'download/kabupaten.json', 'download/kecamatan.json', 'download/kelurahan.json']);
    const lookupFiles = tenruslEntries.filter(e => e.path.startsWith('lookup/'));
    tenruslGateAssert(tenruslMeta.lookup_version === 1 ? tenruslMeta.lookup?.files === lookupFiles.length : lookupFiles.length === 0, 'lookup inventory mismatch');
    if (tenruslMeta.lookup_version === 1) { tenruslRequired.add('lookup/coverage.json'); tenruslRequired.add('lookup/openapi.json'); }
    for (const tenruslEntry of tenruslEntries) {
      tenruslRequired.delete(tenruslEntry.path);
      if (TENRUSL_INDEX_PATTERN.test(tenruslEntry.path)) { tenruslIndexes.push(tenruslEntry); tenruslSize(tenruslEntry, TENRUSL_BUDGETS.index); }
      else if (tenruslEntry.path === 'search/catalog.json') tenruslSize(tenruslEntry, 2 * TENRUSL_MIB);
      else if (/^search\/\d{4}\/(?:provinsi|kabupaten|kecamatan|kelurahan)-\d+\.json$/.test(tenruslEntry.path)) tenruslSize(tenruslEntry, TENRUSL_BUDGETS.index);
      else if (tenruslMeta.lookup_version === 1 && /^lookup\/(?:coverage|openapi|official\/(?:[0-9]{2}|[0-9]{4})|postal\/[0-9]{3}|local\/[0-9]{12})\.json$/.test(tenruslEntry.path)) tenruslSize(tenruslEntry, TENRUSL_BUDGETS.index);
      else if (tenruslEntry.path === 'meta.json') tenruslSize(tenruslEntry, TENRUSL_BUDGETS.metadata);
      else if (tenruslEntry.path === 'manifest.json') tenruslSize(tenruslEntry, TENRUSL_BUDGETS.manifest);
      else if (tenruslEntry.path === 'checksum.json') tenruslSize(tenruslEntry, TENRUSL_BUDGETS.checksum);
      else if (TENRUSL_DISTRIBUTION_PATTERN.test(tenruslEntry.path)) { tenruslSize(tenruslEntry, TENRUSL_BUDGETS.distribution); if (TENRUSL_DOWNLOAD_FILES.includes(tenruslEntry.path)) tenruslDownloads.push(tenruslEntry); }
      else throw new Error(`foreign release file: ${tenruslEntry.path}`);
    }
    tenruslGateAssert(!tenruslRequired.size, 'missing distribution/control payload');
    const tenruslExpected = 1 + tenruslMeta.stats.provinsi + tenruslMeta.stats.kabupaten + tenruslMeta.stats.kecamatan;
    tenruslGateAssert(Number.isSafeInteger(tenruslExpected) && tenruslIndexes.length === tenruslExpected && tenruslMeta.runtime.index_files === tenruslExpected, 'index count regression');
    tenruslGateAssert(tenruslDetails.length === tenruslMeta.runtime.detail_files && (tenruslMeta.layout !== 'parent-index' || tenruslDetails.length === 0), 'detail count regression');
    const tenruslRuntimeBytes = tenruslSum([...tenruslIndexes, ...tenruslDetails]);
    tenruslGateAssert(tenruslRuntimeBytes === tenruslMeta.runtime.bytes && tenruslRuntimeBytes <= TENRUSL_BUDGETS.runtimeTotal, 'runtime aggregate budget or metadata mismatch');
    tenruslGateAssert(tenruslSum(tenruslDownloads) <= TENRUSL_BUDGETS.runtimeDownloads, 'runtime download aggregate exceeds budget');
    tenruslGateAssert(tenruslSum(tenruslEntries) <= TENRUSL_BUDGETS.fullRelease, 'full distribution exceeds budget');
    const runtimeAssets = tenruslEntries.filter(e => !e.path.startsWith('download/') && e.path !== 'tree.json');
    tenruslGateAssert(runtimeAssets.length <= TENRUSL_BUDGETS.cloudflareCount && runtimeAssets.every(e => e.bytes <= TENRUSL_BUDGETS.cloudflareAsset) && tenruslSum(runtimeAssets) <= TENRUSL_BUDGETS.cloudflareProjectTotal, 'projected edge asset budget exceeded');
    return `${tenruslIndexes.length} indexes, ${tenruslDetails.length} details, ${tenruslRuntimeBytes} runtime bytes, ${tenruslSum(tenruslEntries)} distribution bytes`;
  });
  tenruslRecord('public allowlist and frontend budget', () => {
    const tenruslEntries = tenruslGateInventory(tenruslGatePath(tenruslRoot, 'public'), (tenruslRelative, tenruslEntry) => tenruslRelative === 'data' && tenruslEntry.isDirectory());
    tenruslGateAssert(tenruslEntries.length === TENRUSL_STATIC_FILES.length && TENRUSL_STATIC_FILES.every(tenruslName => tenruslEntries.some(tenruslItem => tenruslItem.path === tenruslName)), 'public static inventory differs from allowlist');
    for (const tenruslEntry of tenruslEntries) tenruslSize(tenruslEntry, tenruslEntry.path.endsWith('.html') ? TENRUSL_BUDGETS.html : TENRUSL_BUDGETS.static);
    const publicRoot = tenruslGatePath(tenruslRoot, 'public');
    tenruslGateAssert(tenruslSum(tenruslEntries) <= TENRUSL_BUDGETS.frontendTotal, 'aggregate frontend budget');
    const manifest = tenruslGateJson(publicRoot, 'assets/frontend-manifest.json');
    const expected = TENRUSL_STATIC_FILES.filter(key => key !== 'assets/frontend-manifest.json').sort();
    tenruslGateAssert(Array.isArray(manifest.files) && manifest.files.length === expected.length && manifest.files.map(x => x.path).sort().every((key, i) => key === expected[i]), 'frontend manifest inventory mismatch');
    const compressed = new Map(); for (const item of manifest.files) { const bytes = tenruslFs.readFileSync(tenruslGatePath(publicRoot, item.path)); tenruslGateAssert(bytes.length === item.bytes && createHash('sha256').update(bytes).digest('hex') === item.sha256, 'frontend manifest checksum mismatch'); compressed.set(item.path, gzipSync(bytes).length); }
    const shared = ['assets/css/app.css', 'assets/js/theme-init.js', 'assets/js/app.js', 'assets/js/catalog.js', 'assets/js/api-client.js'];
    let max = 0; for (const html of expected.filter(k => k.endsWith('.html'))) { const entry = [html, ...shared, ...(html === 'playground/index.html' ? ['assets/js/playground.js'] : html === 'downloads/index.html' ? ['assets/js/excel.js'] : [])].reduce((n, key) => n + compressed.get(key), 0); tenruslGateAssert(Number.isFinite(entry) && entry <= TENRUSL_BUDGETS.frontendEntryGzip, 'frontend gzip budget exceeded'); max = Math.max(max, entry); }
    return `${tenruslEntries.length} static files, ${tenruslSum(tenruslEntries)} bytes, max entry gzip ${max} bytes`;
  });
  for (const [tenruslLabel, tenruslArtifact, tenruslMax, tenruslCount, tenruslPerFile] of [
    ['compiled output', 'dist', TENRUSL_BUDGETS.compiledTotal, 1000, TENRUSL_BUDGETS.compiled],
    ['Cloudflare assets', '.staging/worker-public', TENRUSL_BUDGETS.cloudflareProjectTotal, TENRUSL_BUDGETS.cloudflareCount, TENRUSL_BUDGETS.cloudflareAsset],
    ['Cloudflare Pages assets', '.staging/pages-public', TENRUSL_BUDGETS.cloudflareProjectTotal, TENRUSL_BUDGETS.cloudflareCount, TENRUSL_BUDGETS.cloudflareAsset],
    ['Vercel function', '.vercel/output/functions/tenrusl-api.func', TENRUSL_BUDGETS.vercelFunction, 1000, TENRUSL_BUDGETS.compiled],
    ['Netlify static', '.staging/netlify-public', TENRUSL_BUDGETS.frontendTotal, TENRUSL_STATIC_FILES.length + 1, TENRUSL_BUDGETS.static],
  ]) {
    if (!tenruslGatePath(tenruslRoot, tenruslArtifact, true)) { tenruslResults.push(tenruslGateResult(tenruslLabel, 'BLOCKED', 'artifact not built')); continue; }
    tenruslRecord(tenruslLabel, () => {
      const tenruslEntries = tenruslGateInventory(tenruslGatePath(tenruslRoot, tenruslArtifact));
      // Pages control files are not uploaded as static assets. Bundle measured separately.
      const tenruslAssets = tenruslLabel === 'Cloudflare Pages assets' ? tenruslEntries.filter(tenruslItem => !['_worker.js', '_routes.json'].includes(tenruslItem.path)) : tenruslEntries;
      tenruslGateAssert(tenruslAssets.length > 0 && tenruslAssets.length <= tenruslCount && tenruslSum(tenruslAssets) <= tenruslMax, 'artifact aggregate size/count exceeded');
      for (const tenruslEntry of tenruslAssets) tenruslSize(tenruslEntry, tenruslPerFile);
      return `${tenruslAssets.length} files, ${tenruslSum(tenruslAssets)} bytes`;
    });
  }
  return tenruslResults;
}
if (tenruslGateMain(import.meta.url)) {
  try { const tenruslOptions = tenruslGateArgs(['version']); process.exitCode = tenruslGatePrint(tenruslCheckFilesize(TENRUSL_GATE_ROOT, tenruslOptions)); }
  catch { console.error('TenRusl FAIL: file-size audit could not complete'); process.exitCode = 1; }
}
