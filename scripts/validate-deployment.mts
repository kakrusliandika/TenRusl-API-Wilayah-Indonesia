/** TenRusl — static deployment contract, exact artifact integrity and opt-in HTTP smoke.
 * Static checks deliberately do not claim provider schema acceptance or live readiness.
 * No deployment, installation, mutation of data, or credential transmission.
 */
import * as tenruslFs from 'node:fs';
import { createHash as tenruslCreateHash } from 'node:crypto';
import { isDeepStrictEqual as tenruslEqual } from 'node:util';
import { gzipSync as tenruslGzip } from 'node:zlib';
import { tenruslCreateConfig } from '../src/core/config.ts';
import { TENRUSL_FRONTEND_ROUTES } from '../src/core/frontend-inventory.ts';
import { tenruslPublicKey, tenruslMime } from '../adapters/cloudflare-worker/index.ts';
interface TenRuslGateResult { name: string; status: 'PASS' | 'FAIL' | 'BLOCKED'; detail: string }
interface TenRuslInventoryEntry { path: string; bytes: number }
interface TenRuslGateTools {
  TENRUSL_GATE_ROOT: string; TENRUSL_STATIC_FILES: readonly string[];
  TENRUSL_BUDGETS: Record<string, number>;
  tenruslGateAssert: (tenruslCondition: unknown, tenruslMessage: string) => asserts tenruslCondition;
  tenruslGatePath: (tenruslRoot: string, tenruslPath: string, tenruslMissing?: boolean) => string | null;
  tenruslGateRead: (tenruslRoot: string, tenruslPath: string, tenruslLimit?: number) => string;
  tenruslGateJson: (tenruslRoot: string, tenruslPath: string, tenruslLimit?: number) => unknown;
  tenruslGateInventory: (tenruslRoot: string) => TenRuslInventoryEntry[];
  tenruslGateVersion: (tenruslRoot: string, tenruslOverride?: string) => string;
  tenruslGateArgs: (tenruslValues?: string[], tenruslFlags?: string[]) => Record<string, string | boolean | undefined>;
  tenruslGateMain: (tenruslUrl: string) => boolean;
  tenruslGatePrint: (tenruslResults: TenRuslGateResult[]) => number;
  tenruslGateResult: (tenruslName: string, tenruslStatus: TenRuslGateResult['status'], tenruslDetail: string) => TenRuslGateResult;
}
// The script helpers are JS modules. Define the consumed interface here instead
// of suppressing TypeScript errors or introducing an extra declaration file.
const tenruslTools = await import(new URL('./check-filesize.mjs', import.meta.url).href) as TenRuslGateTools;
const { TENRUSL_GATE_ROOT, TENRUSL_STATIC_FILES, TENRUSL_BUDGETS, tenruslGatePath, tenruslGateRead, tenruslGateJson, tenruslGateInventory, tenruslGateVersion, tenruslGateArgs, tenruslGateMain, tenruslGatePrint, tenruslGateResult } = tenruslTools;
function tenruslAssert(tenruslCondition: unknown, tenruslMessage: string): asserts tenruslCondition { if (!tenruslCondition) throw new Error(tenruslMessage); }
function tenruslObject(tenruslValue: unknown): Record<string, unknown> { tenruslAssert(tenruslValue !== null && typeof tenruslValue === 'object' && !Array.isArray(tenruslValue), 'expected configuration object'); return tenruslValue as Record<string, unknown>; }
function tenruslString(tenruslValue: unknown): string { tenruslAssert(typeof tenruslValue === 'string', 'expected configuration string'); return tenruslValue; }
function tenruslFile(tenruslRoot: string, tenruslRelative: string): string { const tenruslFilePath = tenruslGatePath(tenruslRoot, tenruslRelative); tenruslAssert(tenruslFilePath && tenruslFs.lstatSync(tenruslFilePath).isFile(), 'expected regular file'); return tenruslFilePath; }
function tenruslDirectory(tenruslRoot: string, tenruslRelative: string): string { const tenruslDir = tenruslGatePath(tenruslRoot, tenruslRelative); tenruslAssert(tenruslDir && tenruslFs.lstatSync(tenruslDir).isDirectory(), 'expected directory'); return tenruslDir; }
function tenruslDigest(tenruslRoot: string, tenruslRelative: string): string {
  const tenruslPathname = tenruslFile(tenruslRoot, tenruslRelative); const tenruslStat = tenruslFs.lstatSync(tenruslPathname); tenruslAssert(tenruslStat.nlink === 1 && tenruslStat.size <= TENRUSL_BUDGETS.distribution, 'hash input exceeds safe budget');
  const tenruslFd = tenruslFs.openSync(tenruslPathname, 'r');
  try { const tenruslHash = tenruslCreateHash('sha256'); const tenruslBuffer = Buffer.allocUnsafe(128 * 1024); let tenruslLength: number; while ((tenruslLength = tenruslFs.readSync(tenruslFd, tenruslBuffer, 0, tenruslBuffer.length, null)) > 0) tenruslHash.update(tenruslBuffer.subarray(0, tenruslLength)); return tenruslHash.digest('hex'); }
  finally { tenruslFs.closeSync(tenruslFd); }
}
function tenruslMatch(tenruslText: string, tenruslPattern: RegExp, tenruslMessage: string) { tenruslAssert(tenruslPattern.test(tenruslText), tenruslMessage); }
function tenruslCode(tenruslText: string) { return tenruslText.split(/\r?\n/).filter(tenruslLine => !/^\s*#/.test(tenruslLine)).join('\n'); }
function tenruslCspHashes(tenruslHtml: string, tenruslTag: 'script' | 'style'): string[] {
  return [...new Set([...tenruslHtml.matchAll(new RegExp(`<${tenruslTag}\\b([^>]*)>([\\s\\S]*?)<\\/${tenruslTag}\\s*>`, 'gi'))].filter(tenruslMatch => ! /\bsrc\s*=/i.test(tenruslMatch[1])).map(tenruslMatch => `'sha256-${tenruslCreateHash('sha256').update(tenruslMatch[2].replace(/\r\n?/g, '\n')).digest('base64')}'`))];
}
function tenruslCheckCsp(tenruslPolicy: string, tenruslHtml: string, tenruslMeta = false) {
  const tenruslDirectives = new Map(tenruslPolicy.split(';').map(tenruslPart => tenruslPart.trim().split(/\s+/)).filter(tenruslParts => tenruslParts[0]).map(([tenruslKey, ...tenruslValues]) => [tenruslKey, tenruslValues]));
  const tenruslScript = tenruslDirectives.get('script-src') ?? [];
  const tenruslHashes = tenruslCspHashes(tenruslHtml, 'script');
  tenruslAssert(tenruslScript.includes("'self'") && tenruslHashes.every(tenruslHash => tenruslScript.includes(tenruslHash)) && !tenruslScript.some(tenruslValue => ["'unsafe-inline'", "'unsafe-eval'", '*'].includes(tenruslValue)), 'CSP script hash/policy mismatch');
  tenruslAssert(tenruslEqual(tenruslDirectives.get('script-src-attr'), ["'none'"]), 'CSP permits inline script attributes');
  { const tenruslStyle = tenruslDirectives.get('style-src') ?? []; tenruslAssert(tenruslCspHashes(tenruslHtml, 'style').every(tenruslHash => tenruslStyle.includes(tenruslHash)) && !tenruslStyle.includes("'unsafe-inline'"), 'CSP style hash mismatch'); }
  tenruslAssert((tenruslDirectives.get('style-src') ?? []).includes("'self'") && tenruslEqual(tenruslDirectives.get('style-src-attr'), ["'none'"]) && tenruslEqual(tenruslDirectives.get('connect-src'), ["'self'"]), 'invalid external asset policy');
  for (const attr of tenruslHtml.matchAll(/<(?:script|link)\b[^>]*(?:src|href)="([^"]+)"[^>]*>/gi)) { if (/<link\b[^>]*\brel="canonical"/i.test(attr[0])) continue; tenruslAssert(attr[1].startsWith('/') && !attr[1].startsWith('//'), 'external script/style asset'); }
  if (!tenruslMeta) tenruslAssert(tenruslEqual(tenruslDirectives.get('frame-ancestors'), ["'none'"]), 'CSP frame protection missing');
}
function tenruslSameSet(tenruslActual: readonly string[], tenruslExpected: readonly string[]) { return tenruslEqual([...tenruslActual].sort(), [...tenruslExpected].sort()); }
function tenruslStaticCopy(tenruslRoot: string, tenruslArtifact: string) { for (const tenruslName of TENRUSL_STATIC_FILES) tenruslAssert(tenruslDigest(tenruslRoot, `public/${tenruslName}`) === tenruslDigest(tenruslArtifact, tenruslName), `stale static asset ${tenruslName}`); }
function tenruslHashControls(tenruslRelease: string, tenruslVersion: string) {
  const tenruslFiles = tenruslGateInventory(tenruslRelease);
  const tenruslManifest = tenruslObject(tenruslGateJson(tenruslRelease, 'manifest.json', TENRUSL_BUDGETS.manifest));
  const tenruslChecksums = tenruslObject(tenruslGateJson(tenruslRelease, 'checksum.json', TENRUSL_BUDGETS.checksum));
  const tenruslMeta = tenruslObject(tenruslGateJson(tenruslRelease, 'meta.json', TENRUSL_BUDGETS.metadata));
  tenruslAssert(tenruslManifest.version === tenruslVersion && tenruslMeta.version === tenruslVersion, 'manifest version mismatch');
  const tenruslPayload = tenruslFiles.filter(tenruslItem => !['manifest.json', 'checksum.json'].includes(tenruslItem.path));
  tenruslAssert(Array.isArray(tenruslManifest.entries) && tenruslEqual(tenruslManifest.entries.map(entry => { const e = tenruslObject(entry); return { path: e.path, bytes: e.bytes }; }), tenruslPayload) && tenruslEqual(tenruslManifest.files, tenruslPayload.map(tenruslItem => tenruslItem.path)) && tenruslManifest.file_count === tenruslPayload.length && tenruslManifest.total_bytes === tenruslPayload.reduce((tenruslSum, tenruslItem) => tenruslSum + tenruslItem.bytes, 0), 'manifest inventory mismatch');
  const tenruslExpected = [...tenruslPayload.map(tenruslItem => tenruslItem.path), 'manifest.json'];
  tenruslAssert(tenruslSameSet(Object.keys(tenruslChecksums), tenruslExpected), 'checksum inventory mismatch');
  // Use trusted paths obtained from disk, never unchecked manifest input.
  for (const tenruslRelative of tenruslExpected) tenruslAssert(tenruslChecksums[tenruslRelative] === tenruslDigest(tenruslRelease, tenruslRelative), `checksum mismatch: ${tenruslRelative}`);
  return { tenruslFiles, tenruslMeta, tenruslChecksums };
}
export function tenruslValidateDeployment(tenruslRoot = TENRUSL_GATE_ROOT, tenruslOverride?: string): TenRuslGateResult[] {
  const tenruslResults: TenRuslGateResult[] = [];
  const tenruslVersion = tenruslGateVersion(tenruslRoot, tenruslOverride);
  const tenruslRecord = (tenruslName: string, tenruslWork: () => string) => { try { tenruslResults.push(tenruslGateResult(tenruslName, 'PASS', tenruslWork())); } catch (tenruslError) { tenruslResults.push(tenruslGateResult(tenruslName, 'FAIL', tenruslError instanceof Error ? tenruslError.message : 'validation error')); } };
  const tenruslArtifact = (tenruslName: string, tenruslRelative: string, tenruslWork: (tenruslPathname: string) => string) => {
    try { const tenruslArtifactPath = tenruslGatePath(tenruslRoot, tenruslRelative, true); if (!tenruslArtifactPath) { tenruslResults.push(tenruslGateResult(tenruslName, 'BLOCKED', 'artifact not built')); return; } tenruslRecord(tenruslName, () => tenruslWork(tenruslArtifactPath)); }
    catch { tenruslResults.push(tenruslGateResult(tenruslName, 'FAIL', 'unsafe artifact path')); }
  };
  tenruslRecord('package build/start static contract', () => {
    const tenruslPackage = tenruslObject(tenruslGateJson(tenruslRoot, 'package.json'));
    const tenruslScripts = tenruslObject(tenruslPackage.scripts);
    tenruslAssert(tenruslPackage.type === 'module', 'package must use ESM');
    tenruslAssert(tenruslString(tenruslScripts.build).includes('run build:node') && tenruslString(tenruslScripts.build).includes('run build:worker'), 'build must invoke Node and Worker builds');
    for (const name of ['build:node', 'build:worker']) tenruslMatch(tenruslString(tenruslScripts[name]), /\btsc\b.*--outDir\s+dist\b/, 'build must emit dist');
    tenruslAssert(!/--noEmit(?:\s|$)/.test(tenruslString(tenruslScripts.build)), 'build cannot disable emit');
    tenruslMatch(tenruslString(tenruslScripts.start), /^node\s+.*\bdist\/adapters\/node\/index\.js$/, 'start does not use compiled Node adapter');
    for (const tenruslPlatform of ['cloudflare-worker', 'cloudflare-pages', 'node', 'bun', 'deno', 'vercel', 'netlify']) tenruslFile(tenruslRoot, `adapters/${tenruslPlatform}/index.ts`);
    tenruslAssert(!tenruslGatePath(tenruslRoot, 'adapters/docker/server.ts', true), 'duplicate Docker server remains');
    return 'canonical entrypoints exist; native execution separate';
  });
  tenruslRecord('Cloudflare configuration', () => {
    // Phase 10 uses strict JSON in .jsonc; its build command also uses JSON.parse.
    const tenruslConfig = tenruslObject(tenruslGateJson(tenruslRoot, 'wrangler.jsonc'));
    const tenruslAssets = tenruslObject(tenruslConfig.assets);
    tenruslAssert(tenruslConfig.main === 'adapters/cloudflare-worker/index.ts' && tenruslAssets.directory === './.staging/worker-public' && tenruslAssets.binding === 'ASSETS' && tenruslAssets.run_worker_first === true && tenruslAssets.not_found_handling === 'none' && tenruslAssets.html_handling === 'none', 'invalid Worker entrypoint/assets contract');
    tenruslMatch(tenruslString(tenruslConfig.compatibility_date), /^\d{4}-\d{2}-\d{2}$/, 'invalid compatibility date');
    const tenruslBuild = tenruslString(tenruslObject(tenruslConfig.build).command);
    tenruslAssert(tenruslBuild === 'node scripts/build-deployment.mjs worker', 'missing shared Worker packaging command');
    const builder = tenruslGateRead(tenruslRoot, 'scripts/build-deployment.mjs');
    for (const token of ['tenruslValidateRelease', 'tenruslVerifyOrigin', 'distribution-routing.json', '_worker.js', '_routes.json']) tenruslAssert(builder.includes(token), 'missing shared packaging contract');
    const tenruslVars = tenruslObject(tenruslConfig.vars);
    const tenruslEnvs = tenruslObject(tenruslConfig.env);
    tenruslAssert(Object.hasOwn(tenruslEnvs, 'staging'), 'staging environment missing');
    for (const tenruslEnv of [tenruslConfig, ...Object.values(tenruslEnvs).map(tenruslObject)]) {
      const tenruslEnvVars = tenruslObject(tenruslEnv.vars);
      tenruslAssert(['TENRUSL_DATA_VERSION', 'TENRUSL_RELEASE_CHECKSUM_SHA256', 'TENRUSL_ASSET_ORIGIN'].every(key => !Object.hasOwn(tenruslEnvVars, key)) && Object.keys(tenruslVars).every(tenruslKey => Object.hasOwn(tenruslEnvVars, tenruslKey)), 'environment lost vars or embeds release bindings');
      tenruslAssert(Object.values(tenruslEnvVars).every(tenruslValue => typeof tenruslValue === 'string'), 'invalid env variable type');
      const tenruslParsed = tenruslCreateConfig({ dataVersion: tenruslVersion }, tenruslEnvVars as Record<string, string>);
      tenruslAssert(tenruslParsed.dataVersion === tenruslVersion, 'runtime version mismatch');
      if (tenruslEnv.assets !== undefined) tenruslAssert(tenruslEqual(tenruslEnv.assets, tenruslAssets), 'environment assets differ');
    }
    tenruslMatch(tenruslGateRead(tenruslRoot, 'adapters/cloudflare-pages/index.ts'), /export\s+(?:async\s+function\s+onRequest|\{[^}]*onRequest)/, 'Pages handler missing');
    return 'static contract matches shared deployment builder; Wrangler dry-run required';
  });
  tenruslRecord('Docker configuration', () => {
    const tenruslDocker = tenruslCode(tenruslGateRead(tenruslRoot, 'Dockerfile'));
    tenruslMatch(tenruslDocker, /^ARG TENRUSL_NODE_IMAGE=node:24\.[^\s]+$/m, 'Node 24 image pin missing');
    tenruslMatch(tenruslDocker, /^FROM .+ AS production$/m, 'production stage missing');
    tenruslMatch(tenruslDocker, /^RUN npm ci .*--strict-peer-deps/m, 'strict npm ci missing');
    tenruslMatch(tenruslDocker, /^RUN [\s\S]*?validate-json-shards\.mjs[^\n]*npm run build/m, 'release validation/build missing');
    tenruslMatch(tenruslDocker, /^USER node$/m, 'non-root user missing');
    tenruslMatch(tenruslDocker, /^CMD \["node", "dist\/adapters\/node\/index\.js"\]$/m, 'canonical Docker CMD missing');
    tenruslMatch(tenruslDocker, /HEALTHCHECK[\s\S]*\/api\/v1\/health/, 'Docker healthcheck missing');
    tenruslAssert(!/^COPY\s+(?:\.\s|\*|archive|\.git)/m.test(tenruslDocker) && !tenruslDocker.includes('adapters/docker/server.ts'), 'unsafe Docker COPY/legacy entrypoint');
    tenruslMatch(tenruslDocker, /^ARG TENRUSL_DATA_VERSION$/m, 'Docker explicit release version missing');
    tenruslAssert(!/^ARG TENRUSL_DATA_VERSION=/m.test(tenruslDocker) && !/^ENV TENRUSL_RELEASE_CHECKSUM_SHA256=/m.test(tenruslDocker), 'Docker embeds release default or runtime pin');
    return 'explicit copy, build, health, user and canonical runtime present';
  });
  tenruslRecord('Docker Compose and Nginx configuration', () => {
    const tenruslCompose = tenruslCode(tenruslGateRead(tenruslRoot, 'docker-compose.yml'));
    for (const [tenruslPattern, tenruslMessage] of [[/^\s+target: production$/m, 'production target'], [/^\s+read_only: true$/m, 'read-only runtime'], [/^\s+condition: service_healthy$/m, 'health dependency'], [/^\s+- \.\/config\/nginx\.conf\.example:\/etc\/nginx\/conf\.d\/default\.conf:ro$/m, 'nginx mount']] as const) tenruslMatch(tenruslCompose, tenruslPattern, `missing ${tenruslMessage}`);
    const tenruslMounts = tenruslCompose.match(/^\s+- [^\n]+:\/[^\n]+$/gm) ?? [];
    tenruslAssert(tenruslMounts.length === 1, 'unexpected mutable/extra volume mount');
    const tenruslNginx = tenruslCode(tenruslGateRead(tenruslRoot, 'config/nginx.conf.example'));
    for (const tenruslPattern of [/proxy_set_header X-Forwarded-For \$remote_addr;/, /proxy_buffering off;/, /proxy_cache off;/, /proxy_intercept_errors off;/, /server api:3000;/]) tenruslMatch(tenruslNginx, tenruslPattern, 'nginx transport/trust contract mismatch');
    tenruslAssert(!/(?:add_header|proxy_hide_header)\s+(?:Access-Control-[\w-]+|Content-Type|Cache-Control|ETag|Content-Security-Policy)\b/i.test(tenruslNginx), 'nginx overrides core security/representation headers');
    return 'read-only mount, health dependency and trusted proxy static contract';
  });
  tenruslRecord('Deno configuration', () => {
    const tenruslConfig = tenruslObject(tenruslGateJson(tenruslRoot, 'deno.json')); const tenruslTasks = tenruslObject(tenruslConfig.tasks);
    tenruslMatch(tenruslString(tenruslTasks.check), /^deno check adapters\/deno\/index\.ts$/, 'native check missing');
    const tenruslStart = tenruslString(tenruslTasks.start);
    tenruslAssert(tenruslStart.startsWith('deno run ') && tenruslStart.endsWith(' adapters/deno/index.ts') && tenruslStart.includes('--allow-read=./public') && tenruslStart.includes('--allow-net=0.0.0.0:3000') && !/(?:--allow-all|\s-A\s|--allow-write|--allow-run|--allow-ffi|--allow-env\s)/.test(tenruslStart), 'Deno permission/entrypoint mismatch');
    return 'least-privilege local command; native Deno check separate';
  });
  tenruslRecord('Vercel and Netlify configuration', () => {
    const tenruslVercel = tenruslObject(tenruslGateJson(tenruslRoot, 'vercel.json'));
    const tenruslVercelBuild = tenruslString(tenruslVercel.buildCommand);
    tenruslAssert(tenruslVercelBuild === 'node scripts/build-deployment.mjs vercel', 'Vercel shared build contract missing');
    tenruslAssert(['TENRUSL_DATA_VERSION', 'TENRUSL_RELEASE_CHECKSUM_SHA256', 'TENRUSL_ASSET_ORIGIN'].every(key => !Object.hasOwn(tenruslObject(tenruslVercel.env), key)), 'Vercel embeds release bindings');
    const tenruslNetlify = tenruslCode(tenruslGateRead(tenruslRoot, 'netlify.toml'));
    for (const tenruslPattern of [/^\s*edge_functions\s*=\s*"adapters\/netlify"$/m, /^\s*publish\s*=\s*"\.staging\/netlify-public"$/m, /^\s*NODE_VERSION\s*=\s*"24\./m, /^\s*skip_processing\s*=\s*true$/m, /command = "node scripts\/build-deployment\.mjs netlify"/]) tenruslMatch(tenruslNetlify, tenruslPattern, 'Netlify configuration mismatch');
    tenruslAssert(!/^\s*TENRUSL_(?:DATA_VERSION|RELEASE_CHECKSUM_SHA256|ASSET_ORIGIN)\s*=/m.test(tenruslNetlify) && !/\[\[redirects\]\]/.test(tenruslNetlify), 'Netlify version or catch-all routing mismatch');
    tenruslMatch(tenruslGateRead(tenruslRoot, 'adapters/netlify/index.ts'), /path:\s*\[\s*['"]\/api['"],\s*['"]\/api\/\*['"]\s*\]/, 'Netlify API route declaration missing');
    return 'static/function split and discovery paths present; provider build separate';
  });
  tenruslRecord('Railway, Render and Fly static configuration', () => {
    const tenruslRailway = tenruslObject(tenruslGateJson(tenruslRoot, 'railway.json'));
    tenruslAssert(tenruslObject(tenruslRailway.build).builder === 'DOCKERFILE' && tenruslObject(tenruslRailway.build).dockerfilePath === 'Dockerfile' && tenruslObject(tenruslRailway.deploy).healthcheckPath === '/api/v1/health' && !Object.hasOwn(tenruslObject(tenruslRailway.deploy), 'startCommand'), 'Railway Docker/health contract mismatch');
    const tenruslRender = tenruslCode(tenruslGateRead(tenruslRoot, 'render.yaml'));
    tenruslMatch(tenruslRender, /^\s+runtime: docker$/m, 'Render Docker runtime missing');
    tenruslMatch(tenruslRender, /^\s+healthCheckPath: \/api\/v1\/health$/m, 'Render health path missing');
    tenruslAssert(!/^\s*(?:disk|startCommand|dockerCommand):/m.test(tenruslRender), 'Render unexpected disk/start override');
    const tenruslFly = tenruslCode(tenruslGateRead(tenruslRoot, 'fly.toml'));
    tenruslAssert((tenruslFly.match(/^\[http_service\]$/gm) ?? []).length === 1 && !/^\[\[services\]\]/m.test(tenruslFly), 'Fly duplicate HTTP service');
    tenruslMatch(tenruslFly, /^\s*internal_port = 3000$/m, 'Fly internal port mismatch');
    tenruslMatch(tenruslFly, /^\s*path = "\/api\/v1\/health"$/m, 'Fly health check missing');
    return 'canonical Docker health and start contracts; provider schema/live separate';
  });
  tenruslRecord('frontend CSP, exact routes and asset MIME', () => {
    tenruslAssert(Object.keys(TENRUSL_FRONTEND_ROUTES).length === 28, 'expected 28 frontend routes');
    for (const [route, key] of Object.entries(TENRUSL_FRONTEND_ROUTES)) {
      tenruslAssert(tenruslPublicKey(route) === key && TENRUSL_STATIC_FILES.includes(key), 'route inventory mismatch');
      const html = tenruslGateRead(tenruslRoot, `public/${key}`);
      const policy = html.match(/<meta\s+http-equiv=["']Content-Security-Policy["']\s+content="([^"]+)"\s*\/?>/i)?.[1];
      tenruslAssert(policy, 'frontend CSP meta missing'); tenruslCheckCsp(policy, html, true);
      tenruslAssert(['id', 'en', 'ar'].every(locale => html.includes(`data-locale-panel="${locale}"`)), 'missing locale');
    }
    for (const key of ['/data/x.json', '/.env', '/assets/unlisted.js', '/docs/API-REFERENCE.md', '/assets/%2e%2e/x']) tenruslAssert(tenruslPublicKey(key) === null, 'private/foreign asset admitted');
    tenruslAssert(tenruslMime('assets/css/app.css').startsWith('text/css') && tenruslMime('assets/js/app.js').startsWith('text/javascript'), 'MIME mismatch');
    return '28 route keys, three locale panels, external assets and no private routing';
  });
  let tenruslRelease: ReturnType<typeof tenruslHashControls> | undefined;
  const configuredPin = process.env.TENRUSL_RELEASE_CHECKSUM_SHA256;
  if (configuredPin === undefined || configuredPin === '') tenruslResults.push(tenruslGateResult('trusted release pin', 'BLOCKED', 'provide a separately reviewed SHA-256; a local candidate digest is not approval'));
  else tenruslRecord('trusted release pin', () => { tenruslAssert(/^[a-f0-9]{64}$/.test(configuredPin), 'invalid release pin'); tenruslAssert(tenruslDigest(tenruslDirectory(tenruslRoot, `public/data/${tenruslVersion}`), 'checksum.json') === configuredPin, 'release pin mismatch'); return 'checksum catalog matches configured pin (approval remains external)'; });
  tenruslArtifact('release exact manifest and SHA-256', `public/data/${tenruslVersion}`, tenruslDir => { tenruslRelease = tenruslHashControls(tenruslDir, tenruslVersion); return `${tenruslRelease.tenruslFiles.length} files verified (schema/raw parity separately)`; });
  tenruslArtifact('compiled Node artifact', 'dist', tenruslDir => {
    for (const tenruslName of ['adapters/node/index.js', 'adapters/cloudflare-worker/index.js', 'src/core/router.js', 'src/core/router.d.ts']) tenruslFile(tenruslDir, tenruslName);
    return 'compiled entrypoints and shared transport present';
  });
  tenruslArtifact('Cloudflare exact asset artifact', '.staging/worker-public', tenruslDir => {
    tenruslAssert(tenruslRelease, 'verified release required');
    const tenruslEntries = tenruslGateInventory(tenruslDir);
    const releaseDir = tenruslDirectory(tenruslRoot, `public/data/${tenruslVersion}`);
    const manifest = tenruslObject(tenruslGateJson(releaseDir, 'manifest.json', TENRUSL_BUDGETS.manifest));
    tenruslAssert(Array.isArray(manifest.entries), 'manifest entries absent');
    const remote = manifest.entries.map(tenruslObject).filter(entry => entry.storage === 'distribution-origin').map(entry => ({ path: tenruslString(entry.path), bytes: entry.bytes, sha256: tenruslRelease!.tenruslChecksums[tenruslString(entry.path)] }));
    const routes = tenruslObject(tenruslGateJson(tenruslDir, 'distribution-routing.json'));
    const origin = new URL(tenruslString(routes.origin));
    tenruslAssert(origin.protocol === 'https:' && origin.origin === routes.origin && !origin.username && !origin.password && routes.version === tenruslVersion && routes.checksum_sha256 === configuredPin && routes.checksum_sha256 === tenruslDigest(releaseDir, 'checksum.json') && tenruslEqual(routes.entries, remote), 'distribution routing mismatch');
    const keys = new Set(remote.map(entry => entry.path));
    const runtime = tenruslRelease.tenruslFiles.filter(entry => !keys.has(entry.path));
    const expected = [...TENRUSL_STATIC_FILES, 'distribution-routing.json', ...runtime.map(entry => `data/${tenruslVersion}/${entry.path}`)];
    tenruslAssert(tenruslSameSet(tenruslEntries.map(entry => entry.path), expected), 'runtime inventory mismatch');
    tenruslAssert(tenruslEntries.length <= TENRUSL_BUDGETS.cloudflareCount && tenruslEntries.every(entry => entry.bytes <= TENRUSL_BUDGETS.cloudflareAsset) && tenruslEntries.reduce((sum, entry) => sum + entry.bytes, 0) <= TENRUSL_BUDGETS.cloudflareProjectTotal, 'Cloudflare asset limits exceeded');
    tenruslStaticCopy(tenruslRoot, tenruslDir);
    for (const entry of runtime) tenruslAssert(tenruslDigest(tenruslDir, `data/${tenruslVersion}/${entry.path}`) === tenruslDigest(releaseDir, entry.path), `stale Worker asset: ${entry.path}`);
    return `${tenruslEntries.length} exact runtime assets; distribution origin declared (live parity separate)`;
  });
  tenruslArtifact('Pages Advanced Mode entrypoint', '.staging/pages-public/_worker.js', tenruslFilePath => {
    tenruslAssert(tenruslFs.lstatSync(tenruslFilePath).isFile(), 'Pages entrypoint must be a file');
    const tenruslBytes = tenruslFs.readFileSync(tenruslFilePath);
    tenruslAssert(tenruslBytes.length > 0 && tenruslBytes.length <= 10 * 1024 * 1024 && tenruslGzip(tenruslBytes).length <= 3 * 1024 * 1024, 'Pages bundle exceeds conservative project budget');
    const tenruslPages = tenruslDirectory(tenruslRoot, '.staging/pages-public'); const tenruslWorker = tenruslDirectory(tenruslRoot, '.staging/worker-public');
    const tenruslPagesFiles = tenruslGateInventory(tenruslPages).filter(tenruslItem => !['_worker.js', '_routes.json'].includes(tenruslItem.path));
    const tenruslWorkerFiles = tenruslGateInventory(tenruslWorker);
    tenruslAssert(tenruslEqual(tenruslPagesFiles, tenruslWorkerFiles), 'Pages static inventory differs from Worker artifact');
    for (const tenruslEntry of tenruslPagesFiles) tenruslAssert(tenruslDigest(tenruslPages, tenruslEntry.path) === tenruslDigest(tenruslWorker, tenruslEntry.path), 'stale Pages static asset');
    const tenruslRoutes = tenruslObject(tenruslGateJson(tenruslRoot, '.staging/pages-public/_routes.json'));
    tenruslAssert(tenruslRoutes.version === 1 && Array.isArray(tenruslRoutes.include) && tenruslRoutes.include.includes('/*') && Array.isArray(tenruslRoutes.exclude) && tenruslRoutes.exclude.length === 0, 'Pages route coverage mismatch');
    return 'bundle and routing artifact present; provider execution not proven';
  });
  tenruslArtifact('Vercel output artifact', '.vercel/output', tenruslDir => {
    const tenruslConfig = tenruslObject(tenruslGateJson(tenruslDir, 'config.json')); tenruslAssert(tenruslConfig.version === 3 && Array.isArray(tenruslConfig.routes), 'invalid Build Output API config');
    const tenruslRoutes = tenruslConfig.routes.map(tenruslObject);
    tenruslAssert(tenruslRoutes.some(tenruslRoute => tenruslRoute.dest === '/tenrusl-api' && tenruslRoute.src === '^/api(?:/.*)?$') && tenruslRoutes.some(tenruslRoute => tenruslRoute.handle === 'filesystem'), 'Vercel route mismatch');
    for (const key of TENRUSL_STATIC_FILES.filter(key => key.endsWith('.html'))) {
      const routes = tenruslRoutes.filter(route => route.dest === '/' + key && route.headers);
      tenruslAssert(routes.length > 0, 'Vercel HTML route missing ' + key);
      for (const route of routes) tenruslCheckCsp(tenruslString(tenruslObject(route.headers)['content-security-policy']), tenruslGateRead(tenruslRoot, 'public/' + key));
    }
    tenruslAssert(tenruslRoutes.some(route => route.dest === '/404.html' && route.status === 404), 'Vercel real 404 fallback missing');
    const tenruslStatic = tenruslDirectory(tenruslDir, 'static'); tenruslAssert(tenruslSameSet(tenruslGateInventory(tenruslStatic).map(tenruslEntry => tenruslEntry.path), TENRUSL_STATIC_FILES), 'Vercel static allowlist mismatch'); tenruslStaticCopy(tenruslRoot, tenruslStatic);
    const tenruslFunc = tenruslDirectory(tenruslDir, 'functions/tenrusl-api.func'); const tenruslRuntime = tenruslObject(tenruslGateJson(tenruslFunc, '.vc-config.json'));
    tenruslAssert(tenruslRuntime.runtime === 'nodejs24.x' && tenruslRuntime.handler === 'adapters/vercel/index.js' && tenruslRuntime.supportsResponseStreaming === true, 'Vercel runtime mismatch'); tenruslFile(tenruslFunc, 'adapters/vercel/index.js');
    const tenruslFuncFiles = tenruslGateInventory(tenruslFunc); tenruslAssert(tenruslFuncFiles.every(tenruslEntry => /^(?:src\/core\/.*\.js|adapters\/(?:node|vercel|cloudflare-worker)\/index\.js|package\.json|\.vc-config\.json)$/.test(tenruslEntry.path)) && tenruslFuncFiles.reduce((tenruslSum, tenruslItem) => tenruslSum + tenruslItem.bytes, 0) <= TENRUSL_BUDGETS.vercelFunction, 'Vercel function inventory/budget mismatch');
    return 'exact static assets and function allowlist checked';
  });
  tenruslArtifact('Netlify output artifact', '.staging/netlify-public', tenruslDir => {
    tenruslAssert(tenruslSameSet(tenruslGateInventory(tenruslDir).map(tenruslEntry => tenruslEntry.path), [...TENRUSL_STATIC_FILES, '_headers']), 'Netlify static allowlist mismatch'); tenruslStaticCopy(tenruslRoot, tenruslDir);
    const text = tenruslGateRead(tenruslDir, '_headers');
    for (const key of TENRUSL_STATIC_FILES.filter(key => key.endsWith('.html'))) {
      const block = text.split(/\r?\n\r?\n/).find(block => block.split(/\r?\n/)[0] === '/' + key);
      const policy = block?.match(/^\s*content-security-policy: (.+)$/im)?.[1];
      tenruslAssert(policy, 'Netlify page CSP missing ' + key); tenruslCheckCsp(policy, tenruslGateRead(tenruslRoot, 'public/' + key));
    }
    return 'exact static copy and CSP header; compressed edge bundle not verified';
  });
  return tenruslResults;
}
/** Consume bounded bytes, compare against an independently authenticated local artifact.
 * Cancel on failure; do not buffer an untrusted response in full. */
export async function tenruslVerifyResponseBytes(response: Response, expectedBytes: number, expectedDigest: string, budget: number): Promise<void> {
  const reader = response.body?.getReader(); tenruslAssert(reader, 'missing response stream');
  try {
    tenruslAssert(Number.isSafeInteger(expectedBytes) && expectedBytes >= 0 && expectedBytes <= budget && /^[a-f0-9]{64}$/.test(expectedDigest), 'invalid expected response inventory');
    const hash = tenruslCreateHash('sha256'); let count = 0;
    while (true) { const chunk = await reader.read(); if (chunk.done) break; count += chunk.value.byteLength; tenruslAssert(count <= expectedBytes && count <= budget, 'response exceeds inventory size'); hash.update(chunk.value); }
    tenruslAssert(count === expectedBytes && hash.digest('hex') === expectedDigest, 'response bytes/digest mismatch');
  } finally { await reader.cancel().catch(() => { }); reader.releaseLock(); }
}
/** Live smoke is deliberately explicit. Only HTTPS origins or loopback HTTP are allowed.
 * No redirects, credentials, query parameters, arbitrary URL paths or secret headers.
 */
export async function tenruslSmokeOrigin(tenruslOrigin: string, tenruslRoot = TENRUSL_GATE_ROOT, tenruslOverride?: string): Promise<TenRuslGateResult> {
  let stage = 'origin and local release identity';
  try {
    const tenruslUrl = new URL(tenruslOrigin);
    tenruslAssert((tenruslUrl.protocol === 'https:' || (tenruslUrl.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(tenruslUrl.hostname))) && !tenruslUrl.username && !tenruslUrl.password && tenruslUrl.pathname === '/' && !tenruslUrl.search && !tenruslUrl.hash, 'invalid smoke origin');
    const tenruslVersion = tenruslGateVersion(tenruslRoot, tenruslOverride);
    const tenruslRelease = tenruslDirectory(tenruslRoot, `public/data/${tenruslVersion}`);
    const pin = process.env.TENRUSL_RELEASE_CHECKSUM_SHA256; tenruslAssert(pin && /^[a-f0-9]{64}$/.test(pin) && tenruslDigest(tenruslRelease, 'checksum.json') === pin, 'approved pin missing or mismatch');
    const controls = tenruslHashControls(tenruslRelease, tenruslVersion);
    const tenruslMeta = controls.tenruslMeta;
    const tenruslProvinces = tenruslGateJson(tenruslRelease, 'provinsi/index.json', TENRUSL_BUDGETS.index);
    tenruslAssert(Array.isArray(tenruslProvinces) && tenruslProvinces.length > 0, 'province index unavailable');
    const tenruslId = tenruslString(tenruslObject(tenruslProvinces[0]).id); tenruslAssert(/^62\d{2}$/.test(tenruslId), 'invalid province ID');
    const tenruslFetch = (tenruslRoute: string, tenruslInit: RequestInit = {}) => { stage = tenruslRoute.split('?')[0]; return fetch(new URL(tenruslRoute, tenruslUrl), { ...tenruslInit, redirect: 'error', signal: AbortSignal.timeout(tenruslRoute.startsWith('/api/v1/download/') ? 120000 : 30000) }); };
    const verifyStatic = async (response: Response, key: string, budget: number) => { const path = 'public/' + key; await tenruslVerifyResponseBytes(response, tenruslFs.statSync(tenruslFile(tenruslRoot, path)).size, tenruslDigest(tenruslRoot, path), budget); };
    tenruslAssert(TENRUSL_STATIC_FILES.includes('assets/js/excel.js'), 'Excel module missing from frontend inventory');
    const tenruslReadJson = async (tenruslResponse: Response) => { tenruslAssert(tenruslResponse.status === 200 && tenruslResponse.headers.get('content-type')?.includes('application/json'), 'expected JSON 200'); const tenruslReader = tenruslResponse.body?.getReader(); tenruslAssert(tenruslReader, 'missing response stream'); const tenruslChunks: Uint8Array[] = []; let tenruslBytes = 0; try { while (true) { const tenruslChunk = await tenruslReader.read(); if (tenruslChunk.done) break; tenruslBytes += tenruslChunk.value.byteLength; tenruslAssert(tenruslBytes <= 2 * 1024 * 1024, 'smoke JSON exceeds budget'); tenruslChunks.push(tenruslChunk.value); } return tenruslObject(JSON.parse(Buffer.concat(tenruslChunks).toString('utf8'))); } finally { await tenruslReader.cancel().catch(() => { }); tenruslReader.releaseLock(); } };
    for (const path of [`/data/${tenruslVersion}/checksum.json`, `/data/${tenruslVersion}/download/all.csv`, '/distribution-routing.json', '/.env']) { const denied = await tenruslFetch(path); tenruslAssert(denied.status === 404, 'direct application asset access must be denied'); await denied.body?.cancel(); }
    const tenruslHealth = await tenruslReadJson(await tenruslFetch('/api/v1/health')); tenruslAssert(tenruslHealth.success === true && tenruslObject(tenruslHealth.data).status === 'healthy' && tenruslObject(tenruslHealth.data).data_version === tenruslVersion, 'health/version mismatch');
    const metaResponse = await tenruslFetch('/api/v1/meta'); tenruslAssert(metaResponse.headers.get('x-tenrusl-data-version') === tenruslVersion, 'metadata version header mismatch');
    const tenruslRemoteMeta = await tenruslReadJson(metaResponse); const tenruslData = tenruslObject(tenruslRemoteMeta.data); tenruslAssert(tenruslData.version === tenruslVersion || tenruslData.data_version === tenruslVersion || tenruslData.dataVersion === tenruslVersion, 'remote data version mismatch');
    tenruslAssert(tenruslEqual(tenruslData.stats, tenruslMeta.stats), 'remote metadata counts mismatch');
    const tenruslDetailRoute = `/api/v1/provinsi/${tenruslId}?lang=en`;
    const tenruslDetail = await tenruslFetch(tenruslDetailRoute); const tenruslTag = tenruslDetail.headers.get('etag'); tenruslAssert(tenruslTag && tenruslDetail.headers.get('content-language') === 'en', 'first GET ETag/language missing');
    const tenruslDetailJson = await tenruslReadJson(tenruslDetail); tenruslAssert(tenruslObject(tenruslDetailJson.data).id === tenruslId, 'remote detail mismatch');
    for (const tenruslDirective of ['', 'no-cache', 'max-age=0']) {
      const tenruslConditional = await tenruslFetch(tenruslDetailRoute, { headers: { 'If-None-Match': tenruslTag, ...(tenruslDirective ? { 'Cache-Control': tenruslDirective } : {}) } }); tenruslAssert(tenruslConditional.status === 304 && tenruslConditional.body === null, 'conditional GET regression');
    }
    const tenruslHead = await tenruslFetch(tenruslDetailRoute, { method: 'HEAD' }); tenruslAssert(tenruslHead.status === 200 && tenruslHead.body === null, 'HEAD regression');
    const tenruslPreflight = await tenruslFetch('/api/v1/provinsi', { method: 'OPTIONS', headers: { Origin: tenruslUrl.origin, 'Access-Control-Request-Method': 'GET' } }); tenruslAssert(tenruslPreflight.status === 204 && tenruslPreflight.body === null && tenruslPreflight.headers.has('access-control-allow-origin'), 'preflight regression');
    for (const [route, key] of Object.entries(TENRUSL_FRONTEND_ROUTES)) {
      const response = await tenruslFetch(route); tenruslAssert(response.status === (route === '/404.html' ? 404 : 200) && response.headers.get('content-type')?.includes('text/html'), 'HTML route mismatch ' + route);
      const csp = response.headers.get('content-security-policy'); tenruslAssert(csp, 'missing route CSP ' + route); tenruslCheckCsp(csp, tenruslGateRead(tenruslRoot, 'public/' + key)); await verifyStatic(response, key, TENRUSL_BUDGETS.html);
    }
    for (const key of TENRUSL_STATIC_FILES.filter(key => !key.endsWith('.html'))) {
      const response = await tenruslFetch('/' + key); tenruslAssert(response.status === 200 && response.headers.get('content-type')?.includes(tenruslMime(key).split(';')[0]), 'static MIME/status mismatch ' + key);
      await verifyStatic(response, key, TENRUSL_BUDGETS.static);
    }
    const ar = await tenruslFetch(`/api/v1/provinces/${tenruslId}?lang=ar`); tenruslAssert(ar.headers.get('content-language') === 'ar' && tenruslObject((await tenruslReadJson(ar)).data).id === tenruslId, 'Arabic alias mismatch');
    const apiMissing = await tenruslFetch('/api/v1/unknown-route'); tenruslAssert(apiMissing.status === 404 && apiMissing.headers.get('content-type')?.includes('application/json'), 'API 404 mismatch'); await apiMissing.body?.cancel();
    if (tenruslMeta.lookup_version === 1) {
      const version = await tenruslReadJson(await tenruslFetch('/api/v1/versions')); const versions = tenruslObject(version.data).versions; tenruslAssert(Array.isArray(versions) && versions.some(row => tenruslObject(row).version === tenruslVersion && tenruslObject(row).checksum_sha256 === pin), 'version pin mismatch');
      const code = tenruslString(tenruslObject(tenruslProvinces[0]).kode_kemendagri);
      for (const route of ['/api/v1/lookup?kode_kemendagri=' + encodeURIComponent(code), '/api/v1/kode-pos?kode_pos=00124', '/api/v1/data-quality']) { const response = await tenruslReadJson(await tenruslFetch(route)); tenruslAssert(response.success === true, 'extension contract mismatch ' + route); if (route.endsWith('/data-quality')) { const quality = tenruslObject(response.data); tenruslAssert(quality.official_verification === (tenruslMeta.official_verification ?? 'pending') && tenruslEqual(quality.official_review, tenruslMeta.official_review), 'quality verification state mismatch'); } }
      const spec = await tenruslReadJson(await tenruslFetch('/api/v1/openapi.json')); tenruslAssert(tenruslEqual(spec, tenruslGateJson(tenruslRelease, 'lookup/openapi.json', TENRUSL_BUDGETS.index)), 'pinned OpenAPI mismatch');
    }
    const missing = await tenruslFetch('/tenrusl-route-does-not-exist'); tenruslAssert(missing.status === 404, 'missing document not 404'); await missing.body?.cancel();

    for (const [tenruslFormat, tenruslRelative, tenruslMime] of [['json', 'download/all.min.json', 'application/json'], ['csv', 'download/all.csv', 'text/csv'], ['ndjson', 'download/all.ndjson', 'application/x-ndjson']] as const) {
      const expected = tenruslString(controls.tenruslChecksums[tenruslRelative]); const expectedBytes = tenruslFs.statSync(tenruslFile(tenruslRelease, tenruslRelative)).size; const digest = 'sha-256=:' + Buffer.from(expected, 'hex').toString('base64') + ':';
      const head = await tenruslFetch(`/api/v1/download/${tenruslFormat}`, { method: 'HEAD' }); tenruslAssert(head.status === 200 && head.body === null && head.headers.get('repr-digest') === digest && !head.headers.has('content-digest'), 'download HEAD digest contract mismatch');
      const tenruslResponse = await tenruslFetch(`/api/v1/download/${tenruslFormat}`); tenruslAssert(tenruslResponse.status === 200 && tenruslResponse.headers.get('content-type')?.includes(tenruslMime), 'download status/MIME regression');
      tenruslAssert(tenruslResponse.headers.get('content-digest') === digest && tenruslResponse.headers.get('repr-digest') === digest, 'download digest header mismatch');
      tenruslAssert(head.headers.get('etag') === tenruslResponse.headers.get('etag') && head.headers.get('content-type') === tenruslResponse.headers.get('content-type') && head.headers.get('content-disposition') === tenruslResponse.headers.get('content-disposition') && /\bno-transform\b/i.test(tenruslResponse.headers.get('cache-control') ?? ''), 'download HEAD/GET metadata mismatch');
      await tenruslVerifyResponseBytes(tenruslResponse, expectedBytes, expected, TENRUSL_BUDGETS.distribution);
    }
    return tenruslGateResult('explicit HTTP smoke', 'PASS', 'configured pin and local release inventory, exact HTML/static bytes including Excel, health, detail, locale, extension state, HEAD/304, OPTIONS, CSP and all three download sizes/digests verified');
  } catch (tenruslError) { return tenruslGateResult('explicit HTTP smoke', 'FAIL', `HTTP smoke failed at ${stage} (origin, transport, response or integrity contract)`); }
}
/** Separate data origin: verify control files, sample runtime indexes and every distribution object. */
export async function tenruslVerifyDistributionOrigin(origin: string | undefined, root = TENRUSL_GATE_ROOT, override?: string): Promise<TenRuslGateResult> {
  if (!origin) return tenruslGateResult('immutable distribution origin', 'BLOCKED', 'configure TENRUSL_ASSET_ORIGIN');
  const pin = process.env.TENRUSL_RELEASE_CHECKSUM_SHA256;
  if (!pin) return tenruslGateResult('immutable distribution origin', 'BLOCKED', 'configured release pin required');
  try {
    const url = new URL(origin); tenruslAssert(url.protocol === 'https:' && url.origin === origin && !url.username && !url.password, 'origin must be a bare HTTPS origin');
    const version = tenruslGateVersion(root, override), release = tenruslDirectory(root, `public/data/${version}`);
    tenruslAssert(/^[a-f0-9]{64}$/.test(pin) && tenruslDigest(release, 'checksum.json') === pin, 'pin mismatch');
    const control = tenruslHashControls(release, version);
    const meta = control.tenruslMeta;
    tenruslAssert(Array.isArray(meta.distribution) && Array.isArray(meta.search_shards) && meta.search_shards.length > 0, 'missing release inventory');
    const keys = ['meta.json', 'manifest.json', 'checksum.json', 'provinsi/index.json', 'search/catalog.json', tenruslString(tenruslObject(meta.search_shards[0]).path), ...meta.distribution.map(entry => tenruslString(tenruslObject(entry).path))];
    const checksums: Record<string, string> = { 'checksum.json': pin }; for (const key of keys) if (key !== 'checksum.json') checksums[key] = tenruslString(control.tenruslChecksums[key]);
    const builder = await import(new URL('./build-deployment.mjs', import.meta.url).href) as { tenruslVerifyOrigin: (origin: string, version: string, release: string, keys: string[], fetcher: typeof fetch, checksums: Record<string, string>) => Promise<void> };
    await builder.tenruslVerifyOrigin(origin, version, release, keys, fetch, checksums);
    return tenruslGateResult('immutable distribution origin', 'PASS', 'control files, runtime sample and every distribution object match pinned local release; not ingress/load proof');
  } catch { return tenruslGateResult('immutable distribution origin', 'FAIL', 'origin unavailable or pinned content parity failed'); }
}
if (tenruslGateMain(import.meta.url)) {
  try {
    const tenruslArgs = tenruslGateArgs(['version', 'live-origin']); const tenruslVersion = typeof tenruslArgs.version === 'string' ? tenruslArgs.version : undefined; const tenruslResults = tenruslValidateDeployment(TENRUSL_GATE_ROOT, tenruslVersion);
    tenruslResults.push(await tenruslVerifyDistributionOrigin(process.env.TENRUSL_ASSET_ORIGIN, TENRUSL_GATE_ROOT, tenruslVersion));
    tenruslResults.push(tenruslGateResult('provider acceptance', 'BLOCKED', 'static checks do not prove native provider acceptance; use quality-gate and native deployment checks'));
    tenruslResults.push(typeof tenruslArgs['live-origin'] === 'string' ? await tenruslSmokeOrigin(tenruslArgs['live-origin'], TENRUSL_GATE_ROOT, tenruslVersion) : tenruslGateResult('explicit HTTP smoke', 'BLOCKED', 'no --live-origin supplied'));
    process.exitCode = tenruslGatePrint(tenruslResults);
  } catch { console.error('TenRusl FAIL: deployment validation incomplete'); process.exitCode = 1; }
}
