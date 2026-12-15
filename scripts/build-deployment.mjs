/** Shared deployment packaging. Release creation/publication is deliberately a separate gate. */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { crc32, deflateRawSync, inflateRawSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { TENRUSL_ROOT, tenruslAssert, tenruslEnsureDirectory, tenruslSafeFile, tenruslVersion, tenruslNormalizeRaw, tenruslReadRegistry } from './normalize-ids.mjs';
import { tenruslBuildRelease } from './generate-json-shards.mjs';
import { tenruslHashFile, tenruslAssertChecksumPin, tenruslReadChecksumCatalog } from './generate-json-checksum.mjs';
import { tenruslValidateRelease } from './validate-json-shards.mjs';
import { tenruslInventory } from './generate-json-manifest.mjs';
import { tenruslBuildFrontendCsp, tenruslGetSecurityHeaders } from '../src/core/security.ts';
// The deployment CLI is called directly by providers, before npm lifecycle hooks.
// Generate first, then resolve modules that import the generated inventory.
const isCli = Boolean(process.argv[1]) && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;
if (isCli) {
  tenruslAssert(process.argv.length === 3 && ['worker', 'pages', 'vercel', 'netlify', 'origin', 'source'].includes(process.argv[2]), 'Usage: node scripts/build-deployment.mjs <worker|pages|vercel|netlify|origin|source>');
  execFileSync(process.execPath, ['scripts/build-frontend.mjs'], { cwd: TENRUSL_ROOT, stdio: 'inherit' });
}
const { tenruslCheckSecrets } = await import('./check-secrets.mjs');
const { tenruslGatePath, tenruslGateInventory } = await import('./check-filesize.mjs');
const { tenruslRemoteAssets } = await import('../adapters/cloudflare-worker/index.ts');
const { TENRUSL_FRONTEND_FILES: staticFiles, TENRUSL_FRONTEND_ROUTES, TENRUSL_FRONTEND_SOURCES } = await import('../src/core/frontend-inventory.ts');
const MAX_ASSETS = 20000, MAX_ASSET_BYTES = 25 * 1024 * 1024;
const readJson = (base, key) => JSON.parse(fs.readFileSync(tenruslSafeFile(base, key), 'utf8'));
const writeJson = (file, value) => fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n');
function copy(base, key, dest) { const file = path.join(dest, key); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.copyFileSync(tenruslSafeFile(base, key), file); }
function validateOrigin(value) { tenruslRemoteAssets(value); return new URL(value).origin; }
/** Verify exact bytes of sampled runtime objects, control files and all distributions.
 * Runtime JSON reads also validate SHA-256 using the release checksum catalog. */
export async function tenruslVerifyOrigin(origin, version, release, keys, fetcher = fetch, approvedChecksums) {
  const remote = tenruslRemoteAssets(origin, fetcher);
  for (const key of new Set(keys)) {
    const file = tenruslSafeFile(release, key), expected = fs.statSync(file).size;
    const response = await remote(`data/${version}/${key}`, 'GET', AbortSignal.timeout(120000));
    if (response.status !== 200 || response.redirected || !response.body || /text\/html|application\/xhtml/i.test(response.headers.get('content-type') ?? '')) { await response.body?.cancel(); throw Error(`Origin object unavailable: ${key}`); }
    const reader = response.body.getReader(), digest = createHash('sha256'); let bytes = 0;
    try { for (; ;) { const { done, value } = await reader.read(); if (done) break; bytes += value.byteLength; tenruslAssert(bytes <= expected, `Origin object oversized: ${key}`); digest.update(value); } }
    finally { await reader.cancel().catch(() => { }); reader.releaseLock(); }
    const local = approvedChecksums ? approvedChecksums[key] : tenruslHashFile(release, key);
    tenruslAssert(bytes === expected && digest.digest('hex') === local, `Origin parity failed: ${key}`);
  }
}
// Source archive is deny-by-default and independent of npm library prepack.
// Exact reviewed non-data inventory; canonical paths come from validated registry.
export const SOURCE_FILES = Object.freeze([
  ".dockerignore",
  ".env.example",
  ".github/workflows/ci.yml",
  ".gitignore",
  "CHANGELOG.md",
  "Dockerfile",
  "LICENSE",
  "README.md",
  "SECURITY.md",
  "adapters/bun/index.ts",
  "adapters/cloudflare-pages/index.ts",
  "adapters/cloudflare-worker/index.ts",
  "adapters/deno/index.ts",
  "adapters/flyio/README.md",
  "adapters/koyeb/README.md",
  "adapters/netlify/index.ts",
  "adapters/node/index.ts",
  "adapters/railway/README.md",
  "adapters/render/README.md",
  "adapters/static-cdn/README.md",
  "adapters/vercel/index.ts",
  "adapters/vps-nginx/README.md",
  "config/nginx.conf.example",
  "deno.json",
  "docker-compose.yml",
  "docs/API-REFERENCE.md",
  "docs/DATABASE.md",
  "docs/DATA-QUALITY.md",
  "docs/DEPLOYMENT.md",
  "docs/ARCHITECTURE.md",
  "docs/DEVELOPMENT.md",
  "docs/SETUP.md",
  "docs/openapi.yaml",
  "fly.toml",
  "netlify.toml",
  "package-lock.json",
  "package.json",
  "railway.json",
  "render.yaml",
  "scripts/build-deployment.mjs",
  "scripts/check-filesize.mjs",
  "scripts/check-secrets.mjs",
  "scripts/compare-official-data.mjs",
  "scripts/fetch-official-reference.mjs",
  "scripts/enrich-canonical-data.mjs",
  "scripts/publish-release-safe.mjs",
  "scripts/publish-release-safe.selftest.mjs",
  "scripts/generate-data-report.mjs",
  "scripts/generate-json-checksum.mjs",
  "scripts/generate-json-manifest.mjs",
  "scripts/generate-json-shards.mjs",
  "scripts/generate-json-tree.mjs",
  "scripts/format-source.mjs",
  "scripts/normalize-ids.mjs",
  "scripts/normalize-names.mjs",
  "scripts/normalize-official-data.mjs",
  "scripts/quality-gate.mjs",
  "scripts/verify-native.mjs",
  "scripts/validate-code-format.mjs",
  "scripts/validate-deployment.mts",
  "scripts/validate-id-consistency.mjs",
  "scripts/validate-json-shards.mjs",
  "scripts/validate-region-relations.mjs",
  "src/core/cache.ts",
  "src/core/config.ts",
  "src/core/data-reader.ts",
  "src/core/errors.ts",
  "src/core/geo-language.ts",
  "src/core/i18n.ts",
  "src/core/platform.ts",
  "src/core/response.ts",
  "src/core/router.ts",
  "src/core/search.ts",
  "src/core/security.ts",
  "src/core/types.ts",
  "src/core/utils/cache-control.ts",
  "src/core/utils/etag.ts",
  "src/core/validator.ts",
  "tests/browser/frontend.test.ts",
  "tests/browser/frontend.py",
  "tests/helpers/http.ts",
  "tests/performance/api-load.mjs",
  "tests/integration/api.test.ts",
  "tests/integration/cache.test.ts",
  "tests/integration/data.test.ts",
  "tests/integration/headers.test.ts",
  "tests/integration/shards.test.ts",
  "tests/unit/config.test.ts",
  "tests/unit/i18n.test.ts",
  "tests/unit/frontend.test.ts",
  "tests/unit/excel.test.mjs",
  "tests/unit/minimal.test.ts",
  "tests/unit/response.test.ts",
  "tests/unit/router.test.ts",
  "tests/unit/search.test.ts",
  "tests/unit/security.test.ts",
  "tests/unit/validator.test.ts",
  "tsconfig.json",
  "vercel.json",
  "vitest.config.ts",
  "wrangler.jsonc",
]);
const MAX_SOURCE_FILE_BYTES = 64 * 1024 * 1024, MAX_SOURCE_BYTES = 256 * 1024 * 1024;
function sourceInventory() {
  execFileSync(process.execPath, ['scripts/build-frontend.mjs', '--check'], { stdio: 'inherit' });
  tenruslNormalizeRaw(); // validates canonical path set, record identities and source digests
  const registry = tenruslReadRegistry();
  const data = Object.keys(registry.sources.canonical_files);
  tenruslAssert(data.every(key => /^(?:provinsi\.json|kabupaten\/\d{4}\.json|kecamatan\/\d{8}\.json|kelurahan\/\d{12}\.json)$/.test(key)), 'unsafe canonical path');
  const files = [...new Set([...SOURCE_FILES, ...TENRUSL_FRONTEND_SOURCES]), ...data.map(key => 'data/' + key), ...['ids', 'sources', 'migrations'].map(key => 'data/registry/' + key + '.json')].sort();
  tenruslAssert(files.length < 65535 && new Set(files.map(key => key.toLowerCase())).size === files.length, 'duplicate or oversized source inventory');
  return files;
}
// Deterministic ZIP32: UTF-8 paths, fixed DOS timestamp (1980-01-01),
// regular files only, no extra fields, no platform shell or runtime dependency.
function zipHeaders(name, bytes, compressed, offset) {
  const crc = crc32(bytes), local = Buffer.alloc(30), central = Buffer.alloc(46);
  local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x800, 6); local.writeUInt16LE(8, 8); local.writeUInt16LE(33, 12);
  local.writeUInt32LE(crc, 14); local.writeUInt32LE(compressed.length, 18); local.writeUInt32LE(bytes.length, 22); local.writeUInt16LE(name.length, 26);
  central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6); central.writeUInt16LE(0x800, 8); central.writeUInt16LE(8, 10); central.writeUInt16LE(33, 14);
  central.writeUInt32LE(crc, 16); central.writeUInt32LE(compressed.length, 20); central.writeUInt32LE(bytes.length, 24); central.writeUInt16LE(name.length, 28); central.writeUInt32LE(offset, 42);
  return { local, central };
}
function zipEnd(count, size, offset) {
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(count, 8); end.writeUInt16LE(count, 10); end.writeUInt32LE(size, 12); end.writeUInt32LE(offset, 16); return end;
}
function createSourceZip(files, root) {
  const chunks = [], directory = []; let offset = 0, total = 0;
  for (const key of files) {
    const file = tenruslGatePath(root, key), stat = fs.lstatSync(file);
    tenruslAssert(stat.isFile() && stat.nlink === 1 && stat.size <= MAX_SOURCE_FILE_BYTES, `unsafe source file: ${key}`);
    const bytes = fs.readFileSync(file), name = Buffer.from(key, 'utf8'); total += bytes.length;
    tenruslAssert(total <= MAX_SOURCE_BYTES, 'source archive byte budget exceeded');
    const compressed = deflateRawSync(bytes, { level: 9 }), { local, central } = zipHeaders(name, bytes, compressed, offset);
    chunks.push(local, name, compressed); directory.push(central, name); offset += local.length + name.length + compressed.length;
  }
  const central = Buffer.concat(directory); return Buffer.concat([...chunks, central, zipEnd(files.length, central.length, offset)]);
}
// Re-open the actual written ZIP. Verify every local header, payload CRC/size,
// central-directory entry and EOCD against the allowlist; extract only known paths.
function verifySourceZip(zip, files, root, extracted) {
  let offset = 0, total = 0; const directory = [];
  for (const key of files) {
    const name = Buffer.from(key, 'utf8'), header = zip.subarray(offset, offset + 30);
    tenruslAssert(header.length === 30 && header.readUInt32LE(0) === 0x04034b50, `invalid ZIP header: ${key}`);
    const size = header.readUInt32LE(18), length = header.readUInt32LE(22), start = offset + 30 + name.length;
    total += length;
    tenruslAssert(length <= MAX_SOURCE_FILE_BYTES && total <= MAX_SOURCE_BYTES && size > 0 && start + size <= zip.length && zip.subarray(offset + 30, start).equals(name), `invalid ZIP entry: ${key}`);
    const compressed = zip.subarray(start, start + size), bytes = inflateRawSync(compressed, { maxOutputLength: Math.max(1, length) });
    const { local, central } = zipHeaders(name, bytes, compressed, offset);
    tenruslAssert(header.equals(local) && bytes.equals(fs.readFileSync(tenruslGatePath(root, key))), `ZIP payload mismatch: ${key}`);
    directory.push(central, name); const target = path.join(extracted, key); fs.mkdirSync(path.dirname(target), { recursive: true }); fs.writeFileSync(target, bytes, { flag: 'wx' }); offset = start + size;
  }
  const central = Buffer.concat(directory);
  tenruslAssert(zip.subarray(offset).equals(Buffer.concat([central, zipEnd(files.length, central.length, offset)])), 'ZIP central inventory mismatch');
  const actual = tenruslGateInventory(extracted).map(entry => entry.path).sort();
  tenruslAssert(actual.length === files.length && actual.every((key, i) => key === files[i]), 'extracted source inventory mismatch');
  const scan = tenruslCheckSecrets(extracted, { strict: true, sourceOnly: true });
  tenruslAssert(scan.length > 0 && scan.every(result => result.status === 'PASS'), 'source archive secret gate failed: ' + scan.filter(result => result.status !== 'PASS').map(result => result.detail).join('; '));
}
export function tenruslPackageSource() {
  process.chdir(TENRUSL_ROOT);
  const files = sourceInventory(), stage = tenruslEnsureDirectory('.staging', true), temp = fs.mkdtempSync(path.join(stage, 'source-'));
  try {
    const extracted = path.join(temp, 'extracted'); fs.mkdirSync(extracted);
    const archive = path.join(temp, 'source.zip'); fs.writeFileSync(archive, createSourceZip(files, TENRUSL_ROOT), { flag: 'wx' });
    const zip = fs.readFileSync(archive); verifySourceZip(zip, files, TENRUSL_ROOT, extracted);
    // Validate the extracted canonical files with the extracted scripts as well.
    execFileSync(process.execPath, ['scripts/validate-id-consistency.mjs'], { cwd: extracted, stdio: 'inherit' });
    const outputDir = tenruslEnsureDirectory('.staging/source-release', true), digest = createHash('sha256').update(zip).digest('hex');
    const output = path.join(outputDir, `TenRusl-Source-${digest.slice(0, 16)}.zip`);
    // Content-addressed output: never replace a different archive or follow a symlink.
    try { fs.copyFileSync(archive, output, fs.constants.COPYFILE_EXCL); } catch (error) { if (error.code !== 'EEXIST') throw error; const stat = fs.lstatSync(output); tenruslAssert(stat.isFile() && !stat.isSymbolicLink() && stat.nlink === 1 && fs.readFileSync(output).equals(zip), 'source archive output collision'); }
    console.log(`TenRusl PASS: source archive ${files.length} files; SHA-256=${digest} -> ${output}`); return output;
  } finally { fs.rmSync(temp, { recursive: true, force: true }); }
}

function publish(temp, dest) {
  tenruslAssert(!fs.lstatSync(dest, { throwIfNoEntry: false })?.isSymbolicLink(), `Unsafe destination ${dest}`);
  const old = dest + '.previous';
  tenruslAssert(!fs.lstatSync(old, { throwIfNoEntry: false }), `Previous packaging recovery required: ${old}`);
  const hadOld = fs.existsSync(dest); if (hadOld) fs.renameSync(dest, old);
  try { fs.renameSync(temp, dest); } catch (error) { if (hadOld) fs.renameSync(old, dest); throw error; }
  if (hadOld) fs.rmSync(old, { recursive: true, force: true });
}
export async function tenruslBuildDeployment(platform, { env = process.env, fetcher = fetch } = {}) {
  tenruslAssert(['worker', 'pages', 'vercel', 'netlify', 'origin'].includes(platform), 'Use worker | pages | vercel | netlify | origin');
  process.chdir(TENRUSL_ROOT);
  tenruslAssert(typeof env.TENRUSL_DATA_VERSION === 'string' && env.TENRUSL_DATA_VERSION.trim() !== '', 'TENRUSL_DATA_VERSION required: select the independently approved release');
  const version = tenruslVersion(env.TENRUSL_DATA_VERSION);
  const pin = env.TENRUSL_RELEASE_CHECKSUM_SHA256;
  tenruslAssert(typeof pin === 'string' && /^[a-f0-9]{64}$/.test(pin), 'TENRUSL_RELEASE_CHECKSUM_SHA256 required: supply independently approved release digest');
  const edge = platform === 'worker' || platform === 'pages';
  // Deployment values are injected separately for build and runtime. Reject committed
  // version/pin/origin defaults that could silently override the selected release.
  const externalKeys = ['TENRUSL_DATA_VERSION', 'TENRUSL_RELEASE_CHECKSUM_SHA256', 'TENRUSL_ASSET_ORIGIN'];
  if (edge) { const wrangler = readJson(TENRUSL_ROOT, 'wrangler.jsonc'); tenruslAssert([wrangler, ...Object.values(wrangler.env)].every(c => externalKeys.every(k => !Object.hasOwn(c.vars, k))), 'Wrangler release bindings must be supplied externally'); }
  if (platform === 'vercel') tenruslAssert(externalKeys.every(k => !Object.hasOwn(readJson(TENRUSL_ROOT, 'vercel.json').env ?? {}, k)), 'Vercel release bindings must be supplied externally');
  if (platform === 'netlify') tenruslAssert(!/^\s*TENRUSL_(?:DATA_VERSION|RELEASE_CHECKSUM_SHA256|ASSET_ORIGIN)\s*=/m.test(fs.readFileSync(tenruslSafeFile(TENRUSL_ROOT, 'netlify.toml'), 'utf8')), 'Netlify release bindings must be supplied externally');
  let release = path.join(TENRUSL_ROOT, 'public', 'data', version);
  // CI may create a private staging candidate when generated artifacts are absent.
  // Never publish an immutable public release automatically from a deployment build.
  let privateRelease;
  try {
    if (!fs.existsSync(release) && env.TENRUSL_DEPLOY_BUILD_RELEASE === '1') { privateRelease = await tenruslBuildRelease({ version, 'stage-only': true }); release = privateRelease.release; }
    tenruslValidateRelease(release, version, undefined, undefined, undefined, pin);
    const manifest = readJson(release, 'manifest.json'), inventory = tenruslInventory(release);
    const { checksums } = tenruslReadChecksumCatalog(release, pin);
    tenruslAssert(tenruslHashFile(release, 'manifest.json') === checksums['manifest.json'], 'manifest changed after validation');
    const distribution = manifest.entries.filter(e => e.storage === 'distribution-origin');
    const stage = tenruslEnsureDirectory('.staging', true);
    const temp = fs.mkdtempSync(path.join(stage, 'deployment-'));
    const dest = platform === 'vercel' ? path.join(tenruslEnsureDirectory('.vercel', true), 'output') : path.join(stage, `${platform === 'origin' ? 'distribution-origin' : platform + '-public'}`);
    try {
      if (platform === 'origin') {
        for (const { path: key } of inventory) copy(release, key, path.join(temp, 'data', version));
        const packaged = path.join(temp, 'data', version);
        tenruslAssertChecksumPin(packaged, pin);
        for (const { path: key } of inventory) tenruslAssert(tenruslHashFile(packaged, key) === (key === 'checksum.json' ? pin : checksums[key]), `packaged digest mismatch: ${key}`);
      } else {
        execFileSync('npm', ['run', 'frontend:check'], { stdio: 'inherit', shell: process.platform === 'win32' });
        const origin = validateOrigin(env.TENRUSL_ASSET_ORIGIN);
        const sample = manifest.entries.find(e => e.path.startsWith('search/') && e.path !== 'search/catalog.json');
        await tenruslVerifyOrigin(origin, version, release, ['meta.json', 'manifest.json', 'checksum.json', ...distribution.map(e => e.path), ...(!edge ? ['provinsi/index.json', 'search/catalog.json', sample.path] : [])], fetcher, { ...checksums, 'checksum.json': pin });
        const publicDir = platform === 'vercel' ? path.join(temp, 'static') : temp;
        for (const key of staticFiles) copy('public', key, publicDir);
        const htmlHeaders = Object.fromEntries(await Promise.all(staticFiles.filter(k => k.endsWith('.html')).map(async key => [key, { ...tenruslGetSecurityHeaders(await tenruslBuildFrontendCsp(fs.readFileSync(path.join(publicDir, key), 'utf8'))), 'cache-control': key === '404.html' ? 'no-store' : 'no-cache' }])));
        for (const key of staticFiles) tenruslAssert(tenruslHashFile(publicDir, key) === tenruslHashFile(path.join(TENRUSL_ROOT, 'public'), key), `static copy mismatch: ${key}`);
        const publicHeaders = { ...tenruslGetSecurityHeaders(), 'cache-control': 'public, max-age=300' };
        const routeEntries = Object.entries(TENRUSL_FRONTEND_ROUTES);
        const headersFor = key => htmlHeaders[key] ?? publicHeaders;
        if (edge) {
          const remoteKeys = new Set(distribution.map(e => e.path));
          for (const { path: key, bytes } of inventory.filter(e => !remoteKeys.has(e.path))) { tenruslAssert(bytes <= MAX_ASSET_BYTES, `Oversized asset ${key}`); copy(release, key, path.join(temp, 'data', version)); tenruslAssert(tenruslHashFile(path.join(temp, 'data', version), key) === (key === 'checksum.json' ? pin : checksums[key]), `packaged digest mismatch: ${key}`); }
          // Generated, validated manifest subset; never accepts request-controlled origins/keys.
          writeJson(path.join(temp, 'distribution-routing.json'), { version, origin, checksum_sha256: pin, entries: distribution.map(({ path, bytes }) => ({ path, bytes, sha256: checksums[path] })) });
          if (platform === 'pages') {
            const { build } = await import('esbuild'); await build({ entryPoints: ['adapters/cloudflare-pages/index.ts'], bundle: true, platform: 'browser', format: 'esm', target: 'es2022', outfile: path.join(temp, '_worker.js') });
            writeJson(path.join(temp, '_routes.json'), { version: 1, include: ['/*'], exclude: [] });
          }
          const entries = tenruslInventory(temp); tenruslAssert(entries.length <= MAX_ASSETS && entries.every(e => e.bytes <= MAX_ASSET_BYTES), 'Cloudflare asset budget exceeded');
        } else if (platform === 'netlify') {
          const headerRoutes = new Map([...staticFiles.map(key => ['/' + key, key]), ...routeEntries, ...routeEntries.filter(([route]) => route !== '/' && route.endsWith('/')).map(([route, key]) => [route.slice(0, -1), key])]);
          fs.writeFileSync(path.join(temp, '_headers'), [...headerRoutes].map(([route, key]) => route + '\n' + Object.entries(headersFor(key)).map(([k, v]) => `  ${k}: ${v}`).join('\n')).join('\n\n') + '\n');
        } else {
          const func = path.join(temp, 'functions', 'tenrusl-api.func'); fs.mkdirSync(func, { recursive: true });
          execFileSync(process.execPath, ['node_modules/typescript/bin/tsc', '--target', 'ES2022', '--module', 'NodeNext', '--moduleResolution', 'NodeNext', '--lib', 'ES2022,DOM,DOM.Iterable', '--strict', '--skipLibCheck', '--verbatimModuleSyntax', '--rewriteRelativeImportExtensions', '--erasableSyntaxOnly', '--types', 'node', '--rootDir', '.', '--outDir', func, '--noEmitOnError', 'adapters/vercel/index.ts'], { stdio: 'inherit' });
          writeJson(path.join(func, 'package.json'), { type: 'module', private: true });
          writeJson(path.join(func, '.vc-config.json'), { runtime: 'nodejs24.x', handler: 'adapters/vercel/index.js', launcherType: 'Nodejs', supportsResponseStreaming: true, maxDuration: 30, regions: ['sin1'] });
          const pattern = value => '^' + value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$';
          const routes = new Map([...staticFiles.map(key => ['/' + key, key]), ...routeEntries, ...routeEntries.filter(([route]) => route !== '/' && route.endsWith('/')).map(([route, key]) => [route.slice(0, -1), key])]);
          writeJson(path.join(temp, 'config.json'), { version: 3, routes: [{ src: '^/api(?:/.*)?$', dest: '/tenrusl-api' }, ...Array.from(routes, ([route, key]) => ({ src: pattern(route), headers: headersFor(key), dest: '/' + key, ...(key === '404.html' ? { status: 404 } : {}) })), { handle: 'filesystem' }, { src: '^/.*$', dest: '/404.html', status: 404, headers: headersFor('404.html') }] });
        }
      }
      tenruslAssertChecksumPin(release, pin);
      const candidateScan = tenruslCheckSecrets(temp, { strict: true });
      tenruslAssert(candidateScan.every(result => result.status === 'PASS'), 'deployment candidate secret gate failed');
      publish(temp, dest); console.log(`TenRusl PASS: ${platform} ${version} checksum SHA-256=${pin} -> ${dest}`); return dest;
    } finally { fs.rmSync(temp, { recursive: true, force: true }); }
  } finally { if (privateRelease) fs.rmSync(privateRelease.root, { recursive: true, force: true }); }
}
if (isCli) {
  try { tenruslAssert(process.argv.length === 3, 'Usage: node scripts/build-deployment.mjs <worker|pages|vercel|netlify|origin|source>'); if (process.argv[2] === 'source') tenruslPackageSource(); else await tenruslBuildDeployment(process.argv[2]); }
  catch (error) { console.error('TenRusl FAIL:', error.message); process.exitCode = 1; }
}
