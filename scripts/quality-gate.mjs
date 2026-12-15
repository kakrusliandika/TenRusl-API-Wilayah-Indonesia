/** TenRusl — fail-closed release orchestration. No auto-fix, deploy or data publication.
 * Exit 0 = every required gate passed; 1 = failure; 2 = blocked (no failures).
 * Run after Phase 13 and all prerequisite migrations. Child output is captured,
 * never echoed (it may contain credentials). Run the named command separately
 * when diagnosing a failing tool. Optional reference/smoke arguments are inputs,
 * not bypasses. This script never claims that CI or a provider deployment ran.
 */
import * as tenruslFs from 'node:fs';
import * as tenruslPath from 'node:path';
import * as tenruslOs from 'node:os';
import { spawnSync as tenruslSpawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createRequire as tenruslCreateRequire } from 'node:module';
import { isDeepStrictEqual as tenruslEqual } from 'node:util';
import { TENRUSL_GATE_ROOT, TENRUSL_STATIC_FILES, tenruslGateArgs, tenruslGateAssert, tenruslGatePath, tenruslGateInventory, tenruslGateRead, tenruslGateJson, tenruslGateVersion, tenruslGateMain, tenruslGateResult, tenruslCheckFilesize } from './check-filesize.mjs';
import { tenruslLoadSelfTest } from '../tests/performance/api-load.mjs';
import { tenruslNativeDocker, tenruslNativeRuntime, tenruslStagingBenchmark, tenruslSustainedLoad, tenruslHostedRun } from './verify-native.mjs';
import { TENRUSL_FRONTEND_SOURCES } from '../src/core/frontend-inventory.ts';
import { tenruslCheckSecrets } from './check-secrets.mjs';
import { SOURCE_FILES } from './build-deployment.mjs';
import { tenruslPrepareCandidate } from './publish-release-safe.mjs';
const TENRUSL_ROOT = TENRUSL_GATE_ROOT;
const TENRUSL_TIMEOUT = 180000;
const TENRUSL_REQUIRED_SCRIPTS = ['format-source', 'normalize-ids', 'normalize-names', 'validate-id-consistency', 'validate-code-format', 'validate-region-relations', 'generate-json-shards', 'generate-json-tree', 'generate-json-manifest', 'generate-json-checksum', 'validate-json-shards', 'fetch-official-reference', 'normalize-official-data', 'compare-official-data', 'generate-data-report', 'build-deployment', 'check-filesize', 'check-secrets', 'quality-gate', 'verify-native', 'build-frontend', 'enrich-canonical-data', 'publish-release-safe', 'publish-release-safe.selftest'];
const TENRUSL_REQUIRED_CORE = ['types', 'platform', 'config', 'i18n', 'geo-language', 'errors', 'validator', 'cache', 'data-reader', 'search', 'security', 'response', 'router', 'frontend-inventory'];
const TENRUSL_REQUIRED_ADAPTERS = ['cloudflare-worker', 'cloudflare-pages', 'node', 'bun', 'deno', 'vercel', 'netlify'];
const TENRUSL_REQUIRED_TESTS = { unit: ['config', 'validator', 'i18n', 'search', 'security', 'response', 'router', 'minimal', 'frontend'], browser: ['frontend'], integration: ['data', 'shards', 'cache', 'headers', 'api'] };
const TENRUSL_REQUIRED_DOCS = ['README.md', 'CHANGELOG.md', 'SECURITY.md', 'docs/API-REFERENCE.md', 'docs/ARCHITECTURE.md', 'docs/DEVELOPMENT.md', 'docs/SETUP.md', 'docs/DATABASE.md', 'docs/DATA-QUALITY.md', 'docs/DEPLOYMENT.md', 'docs/openapi.yaml', 'adapters/static-cdn/README.md', 'adapters/vps-nginx/README.md'];
const TENRUSL_EXCLUDED_ROOTS = new Set(['.git', 'node_modules', 'dist', '.staging', '.tmp', '.wrangler', '.vercel', '.netlify', '.deno', '.cache', 'coverage', 'test-results', 'playwright-report', '.vitest', '.idea', '.vscode']);
const tenruslRequire = tenruslCreateRequire(tenruslPath.join(TENRUSL_ROOT, 'package.json'));
function tenruslRequiredFile(tenruslRoot, tenruslRelative) {
  const tenruslFile = tenruslGatePath(tenruslRoot, tenruslRelative);
  tenruslGateAssert(tenruslFs.lstatSync(tenruslFile).isFile(), 'required regular file missing');
  return tenruslFile;
}
function tenruslAvailable(tenruslName, tenruslRoot = TENRUSL_ROOT) { return Boolean(tenruslGatePath(tenruslRoot, tenruslName, true)); }
/** Static check only; native Docker build must still run. */
export function tenruslCheckDockerContext(tenruslRoot = TENRUSL_ROOT) {
  try {
    const rules = tenruslGateRead(tenruslRoot, '.dockerignore').split(/\r?\n/).map(line => line.trim()).filter(line => line && !line.startsWith('#'));
    tenruslGateAssert(rules[0] === '**', 'deny-by-default required');
    const required = ['!Dockerfile', '!package.json', '!package-lock.json', '!tsconfig.json', '!src/core/*.ts', '!adapters/node/index.ts', '!adapters/cloudflare-worker/index.ts', '!data/provinsi.json', '!data/kabupaten/*.json', '!data/kecamatan/*.json', '!data/kelurahan/*.json', '!data/registry/sources.json', '!data/registry/ids.json', '!data/registry/migrations.json', ...TENRUSL_FRONTEND_SOURCES.filter(name => name.startsWith('frontend/')).map(name => '!' + name)];
    tenruslGateAssert(required.every(rule => rules.includes(rule)), 'required build input missing');
    const secretRules = ['**/.env', '**/.env.*', '**/.dev.vars', '**/.dev.vars.*', '**/*.key', '**/*.pem', '**/*.p12', '**/*.pfx'];
    const lastInclude = rules.findLastIndex(rule => rule.startsWith('!'));
    tenruslGateAssert(secretRules.every(rule => rules.lastIndexOf(rule) > lastInclude), 'secret exclusions must follow allowlist');
    tenruslGateAssert(!rules.some(rule => /^!(?:\*|\.|.*\/\*\*)$/.test(rule) || ['!public/data/', '!node_modules/', '!dist/', '!.git/', '!.staging/'].includes(rule)), 'broad or generated context inclusion');
    return tenruslGateResult('Docker context allowlist', 'PASS', 'deny-by-default and trailing secret exclusions (static; native build separate)');
  } catch { return tenruslGateResult('Docker context allowlist', 'FAIL', 'missing, incomplete or unsafe .dockerignore'); }
}
export function tenruslCheckSourceInventory(tenruslRoot = TENRUSL_ROOT) {
  const tenruslResults = [];
  const tenruslExpected = [...TENRUSL_FRONTEND_SOURCES, ...TENRUSL_REQUIRED_SCRIPTS.map(tenruslName => `scripts/${tenruslName}.mjs`), 'scripts/validate-deployment.mts', 'tests/browser/frontend.py', 'tests/unit/excel.test.mjs', 'tests/helpers/http.ts', 'tests/performance/api-load.mjs', ...TENRUSL_REQUIRED_CORE.map(tenruslName => `src/core/${tenruslName}.ts`), 'src/core/utils/cache-control.ts', 'src/core/utils/etag.ts', ...TENRUSL_REQUIRED_ADAPTERS.map(tenruslName => `adapters/${tenruslName}/index.ts`), ...Object.entries(TENRUSL_REQUIRED_TESTS).flatMap(([tenruslKind, tenruslNames]) => tenruslNames.map(tenruslName => `tests/${tenruslKind}/${tenruslName}.test.ts`)), ...TENRUSL_STATIC_FILES.map(tenruslName => `public/${tenruslName}`), 'package.json', 'package-lock.json', 'tsconfig.json', 'vitest.config.ts', '.env.example', '.gitignore', '.dockerignore', 'Dockerfile', 'docker-compose.yml', 'wrangler.jsonc', 'deno.json', 'vercel.json', 'netlify.toml', 'railway.json', 'render.yaml', 'fly.toml', 'config/nginx.conf.example', '.github/workflows/ci.yml', 'data/registry/sources.json', 'data/registry/ids.json', 'data/registry/migrations.json', ...TENRUSL_REQUIRED_DOCS];
  for (const tenruslName of tenruslExpected) { try { tenruslRequiredFile(tenruslRoot, tenruslName); } catch { tenruslResults.push(tenruslGateResult('required inventory', tenruslName === 'package-lock.json' ? 'BLOCKED' : 'FAIL', `missing/unsafe: ${tenruslName}`)); } }
  try {
    const tenruslEntries = tenruslGateInventory(tenruslRoot, (tenruslRelative, tenruslEntry) => !tenruslRelative.includes('/') && tenruslEntry.isDirectory() && (TENRUSL_EXCLUDED_ROOTS.has(tenruslRelative) || ['data', 'public'].includes(tenruslRelative)));
    if (tenruslFs.existsSync(tenruslPath.join(tenruslRoot, '.git'))) {
      const index = tenruslSpawnSync('git', ['ls-files', '-z'], { cwd: tenruslRoot, encoding: 'utf8', timeout: 30000, maxBuffer: 32 * 1024 * 1024 });
      tenruslGateAssert(index.status === 0 && !index.error, 'Git index unavailable');
      for (const name of index.stdout.split('\0').filter(Boolean)) {
        if (/^(?:public|dist|\.staging|coverage|node_modules|\.wrangler|\.vercel|\.netlify|\.cache|test-results|playwright-report)\//.test(name) || name === 'src/core/frontend-inventory.ts' || name === 'worker-configuration.d.ts' || name.startsWith('tests/browser/__pycache__/')) tenruslResults.push(tenruslGateResult('tracked generated artifact', 'FAIL', name));
      }
    }
    const allowed = new Set([...SOURCE_FILES, ...TENRUSL_FRONTEND_SOURCES, 'src/core/frontend-inventory.ts', 'docs/audit-laporan.md', 'docs/audit-report.md', 'docs/refactor-report.md']);
    for (const entry of tenruslEntries) {
      if (allowed.has(entry.path) || entry.path === 'worker-configuration.d.ts' || entry.path.startsWith('tests/browser/__pycache__/')) continue;
      // Local root env is handled independently by the secret scanner, not packaged.
      if (/^\.(?:env|dev\.vars)(?:\.|$)/.test(entry.path) && !entry.path.includes('/')) continue;
      tenruslResults.push(tenruslGateResult('foreign source', 'FAIL', entry.path));
    }
    const tenruslLegacy = tenruslEntries.filter(tenruslEntry => /^tenrusl-/.test(tenruslPath.posix.basename(tenruslEntry.path)) && /^(?:scripts|src|tests|docs|adapters|plans)\//.test(tenruslEntry.path) || ['adapters/docker/server.ts', 'vitest-err.json', 'scripts/audit-old-data.mjs', 'scripts/generate-sql-schema.mjs', 'scripts/generate-sql-shards.mjs', 'scripts/validate-sql-output.mjs'].includes(tenruslEntry.path));
    for (const tenruslEntry of tenruslLegacy) tenruslResults.push(tenruslGateResult('legacy source', 'FAIL', tenruslEntry.path));
    if (tenruslAvailable('public/index.html.bak', tenruslRoot)) tenruslResults.push(tenruslGateResult('legacy source', 'FAIL', 'public/index.html.bak'));
    const tenruslPackage = tenruslGateJson(tenruslRoot, 'package.json');
    const tenruslActiveReferences = Object.values(tenruslPackage.scripts ?? {}).join('\n');
    tenruslGateAssert(!/(?:scripts|src|tests)\/[^\s"']*tenrusl-[\w.-]+\.(?:mjs|mts|ts)|adapters\/docker\/server\.ts|(?:generate|validate)-sql-|audit-old-data/.test(tenruslActiveReferences), 'active legacy npm script reference');
  } catch { tenruslResults.push(tenruslGateResult('source inventory', 'FAIL', 'incomplete, unsafe or legacy references')); }
  if (!tenruslResults.length) tenruslResults.push(tenruslGateResult('source inventory', 'PASS', `${tenruslExpected.length} required paths; exact active source allowlist`));
  return tenruslResults;
}
function tenruslNpmCli() {
  const tenruslCandidates = [process.env.npm_execpath, tenruslPath.join(tenruslPath.dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js'), tenruslPath.resolve(tenruslPath.dirname(process.execPath), '../lib/node_modules/npm/bin/npm-cli.js')];
  for (const tenruslDir of (process.env.PATH ?? '').split(tenruslPath.delimiter).filter(Boolean)) {
    tenruslCandidates.push(tenruslPath.join(tenruslDir, 'node_modules/npm/bin/npm-cli.js'));
    try { const tenruslReal = tenruslFs.realpathSync(tenruslPath.join(tenruslDir, 'npm')); if (tenruslReal.endsWith('npm-cli.js')) tenruslCandidates.push(tenruslReal); } catch {/* npm may be absent in this PATH entry */ }
  }
  return tenruslCandidates.find(tenruslName => tenruslName && tenruslPath.basename(tenruslName) === 'npm-cli.js' && tenruslFs.existsSync(tenruslName));
}
function tenruslExec(tenruslCommand, tenruslArguments, tenruslOptions = {}) {
  const tenruslChild = tenruslSpawnSync(tenruslCommand, tenruslArguments, { cwd: TENRUSL_ROOT, encoding: 'utf8', timeout: tenruslOptions.timeout ?? TENRUSL_TIMEOUT, maxBuffer: 32 * 1024 * 1024, windowsHide: true, env: tenruslOptions.childEnv ?? { ...process.env, ...tenruslOptions.env }, shell: false });
  if (tenruslChild.error || tenruslChild.signal || tenruslChild.status === null) return { status: 'BLOCKED', detail: tenruslChild.error?.code === 'ENOENT' ? 'tool unavailable' : tenruslChild.error?.code === 'ETIMEDOUT' ? 'tool timeout' : 'tool did not complete', child: tenruslChild };
  return { status: tenruslChild.status === 0 ? 'PASS' : tenruslChild.status === 2 && tenruslOptions.ownGate ? 'BLOCKED' : 'FAIL', detail: `exit ${tenruslChild.status}`, child: tenruslChild };
}
function tenruslNpm(tenruslArguments, tenruslOptions = {}) { const tenruslCli = tenruslNpmCli(); return tenruslCli ? tenruslExec(process.execPath, [tenruslCli, ...tenruslArguments], tenruslOptions) : { status: 'BLOCKED', detail: 'npm CLI unavailable', child: null }; }
function tenruslJsonOutput(tenruslResult) { try { return JSON.parse(tenruslResult.child?.stdout ?? ''); } catch { return null; } }
function tenruslCheckLock(tenruslPackage, tenruslRoot = TENRUSL_ROOT) {
  if (!tenruslAvailable('package-lock.json', tenruslRoot)) return tenruslGateResult('lockfile', 'BLOCKED', 'generate from final package.json with strict peer deps');
  try {
    const tenruslLock = tenruslGateJson(tenruslRoot, 'package-lock.json', 32 * 1024 * 1024);
    tenruslGateAssert(tenruslLock.lockfileVersion >= 3 && tenruslLock.name === tenruslPackage.name && tenruslLock.version === tenruslPackage.version && tenruslLock.packages?.[''], 'lock identity/version mismatch');
    const tenruslRootPackage = tenruslLock.packages[''];
    for (const tenruslKey of ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies', 'engines']) tenruslGateAssert(tenruslEqual(tenruslRootPackage[tenruslKey] ?? {}, tenruslPackage[tenruslKey] ?? {}), `root ${tenruslKey} mismatch`);
    for (const tenruslKey of ['dependencies', 'devDependencies', 'optionalDependencies']) for (const [tenruslName, tenruslVersion] of Object.entries(tenruslPackage[tenruslKey] ?? {})) {
      tenruslGateAssert(typeof tenruslVersion === 'string' && /^\d+\.\d+\.\d+(?:-[\w.-]+)?$/.test(tenruslVersion), 'direct dependency not exactly pinned');
      tenruslGateAssert(tenruslLock.packages[`node_modules/${tenruslName}`]?.version === tenruslVersion, 'direct dependency lock version mismatch');
    }
    for (const [tenruslPathname, tenruslEntry] of Object.entries(tenruslLock.packages)) {
      if (!tenruslPathname) continue;
      tenruslGateAssert(tenruslEntry && !tenruslEntry.link && typeof tenruslEntry.version === 'string' && typeof tenruslEntry.resolved === 'string' && tenruslEntry.resolved.startsWith('https://') && typeof tenruslEntry.integrity === 'string' && /^sha(?:512|384|256|1)-[A-Za-z0-9+/=]+(?:\s|$)/.test(tenruslEntry.integrity), 'non-registry or missing lock integrity');
      const tenruslUrl = new URL(tenruslEntry.resolved); tenruslGateAssert(!tenruslUrl.username && !tenruslUrl.password, 'credential in dependency URL');
    }
    const lifecycle = Object.fromEntries(Object.entries(tenruslLock.packages).filter(([name, entry]) => name && entry.hasInstallScript === true).map(([name, entry]) => [`${name.split('node_modules/').at(-1)}@${entry.version}`, true]));
    tenruslGateAssert(tenruslEqual(tenruslPackage.allowScripts ?? {}, lifecycle), 'install script allowlist must match exact locked versions');
    return tenruslGateResult('lockfile', 'PASS', `${Object.keys(tenruslLock.packages).length - 1} resolved entries; root pins match (not a clean-install proof)`);
  } catch { return tenruslGateResult('lockfile', 'FAIL', 'manifest/lock mismatch, non-exact pin, lifecycle policy or missing registry integrity'); }
}
/** Parse actual imports, type directives, module references, command invocations,
 * and declared tooling relationships. require.resolve alone is not usage.
 */
export function tenruslDependencyUsage(tenruslRoot, tenruslPackage, tenruslTs) {
  const tenruslUses = new Map();
  const tenruslNames = Object.keys({ ...tenruslPackage.dependencies, ...tenruslPackage.devDependencies, ...tenruslPackage.optionalDependencies });
  const tenruslNameSet = new Set(tenruslNames);
  const tenruslUse = (tenruslName, tenruslReason) => { if (!tenruslNameSet.has(tenruslName)) return; if (!tenruslUses.has(tenruslName)) tenruslUses.set(tenruslName, new Set()); tenruslUses.get(tenruslName).add(tenruslReason); };
  const tenruslImport = (tenruslSpecifier, tenruslReason) => { if (typeof tenruslSpecifier !== 'string' || /^(?:\.|\/|node:|https?:)/.test(tenruslSpecifier)) return; tenruslUse(tenruslSpecifier.split('/').slice(0, tenruslSpecifier.startsWith('@') ? 2 : 1).join('/'), tenruslReason); };
  function tenruslScanSource(tenruslPathname, tenruslText) {
    const tenruslSource = tenruslTs.createSourceFile(tenruslPathname, tenruslText, tenruslTs.ScriptTarget.Latest, true);
    if (tenruslSource.parseDiagnostics?.length) throw new Error('source parse failed');
    function tenruslVisit(tenruslNode) {
      if ((tenruslTs.isImportDeclaration(tenruslNode) || tenruslTs.isExportDeclaration(tenruslNode)) && tenruslNode.moduleSpecifier && tenruslTs.isStringLiteralLike(tenruslNode.moduleSpecifier)) tenruslImport(tenruslNode.moduleSpecifier.text, tenruslPathname);
      if (tenruslTs.isImportEqualsDeclaration(tenruslNode) && tenruslTs.isExternalModuleReference(tenruslNode.moduleReference) && tenruslNode.moduleReference.expression && tenruslTs.isStringLiteralLike(tenruslNode.moduleReference.expression)) tenruslImport(tenruslNode.moduleReference.expression.text, tenruslPathname);
      if (tenruslTs.isCallExpression(tenruslNode) && tenruslNode.arguments.length && tenruslTs.isStringLiteralLike(tenruslNode.arguments[0]) && (tenruslNode.expression.kind === tenruslTs.SyntaxKind.ImportKeyword || (tenruslTs.isIdentifier(tenruslNode.expression) && ['require', 'tenruslRequire'].includes(tenruslNode.expression.text)))) tenruslImport(tenruslNode.arguments[0].text, tenruslPathname);
      if (tenruslTs.isImportTypeNode(tenruslNode) && tenruslTs.isLiteralTypeNode(tenruslNode.argument) && tenruslTs.isStringLiteralLike(tenruslNode.argument.literal)) tenruslImport(tenruslNode.argument.literal.text, tenruslPathname);
      tenruslTs.forEachChild(tenruslNode, tenruslVisit);
    }
    tenruslVisit(tenruslSource);
    for (const tenruslDirective of tenruslSource.typeReferenceDirectives ?? []) tenruslUse(`@types/${tenruslDirective.fileName.replace('/', '__')}`, tenruslPathname);
  }
  for (const tenruslDir of ['src', 'adapters', 'scripts', 'tests']) for (const tenruslFile of tenruslGateInventory(tenruslGatePath(tenruslRoot, tenruslDir))) if (/\.(?:[cm]?[jt]s|tsx)$/.test(tenruslFile.path) && !/(?:^|\/)tenrusl-[^/]+$/.test(tenruslFile.path)) tenruslScanSource(`${tenruslDir}/${tenruslFile.path}`, tenruslGateRead(tenruslRoot, `${tenruslDir}/${tenruslFile.path}`));
  tenruslScanSource('vitest.config.ts', tenruslGateRead(tenruslRoot, 'vitest.config.ts'));
  const tenruslCommands = Object.values(tenruslPackage.scripts ?? {}).join('\n');
  const tenruslCommandPackages = { tsc: 'typescript', vitest: 'vitest', vite: 'vite', wrangler: 'wrangler', esbuild: 'esbuild', tsx: 'tsx', 'ts-node': 'ts-node', eslint: 'eslint', prettier: 'prettier', vercel: 'vercel', netlify: 'netlify-cli' };
  for (const [tenruslBin, tenruslName] of Object.entries(tenruslCommandPackages)) if (new RegExp(`(?:^|[;&|\\n]\\s*|\\bnpx\\s+(?:--no-install\\s+)?)${tenruslBin.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:\\s|$)`, 'm').test(tenruslCommands)) tenruslUse(tenruslName, 'npm script command');
  const tenruslTsconfig = tenruslGateJson(tenruslRoot, 'tsconfig.json');
  for (const tenruslName of tenruslTsconfig.compilerOptions?.types ?? []) tenruslUse(`@types/${tenruslName.replace('/', '__')}`, 'tsconfig types');
  for (const tenruslMatch of tenruslCommands.matchAll(/--types\s+([\w@/,.-]+)/g)) for (const tenruslName of tenruslMatch[1].split(',')) tenruslUse(`@types/${tenruslName.replace('/', '__')}`, 'native typecheck command');
  const tenruslVitestConfig = tenruslGateRead(tenruslRoot, 'vitest.config.ts');
  if (/\bprovider:\s*['"]v8['"]/.test(tenruslVitestConfig) && /--coverage\b/.test(tenruslCommands)) tenruslUse('@vitest/coverage-v8', 'Vitest V8 configured');
  // Inline Phase 10 Node -e scripts carry actual ESM imports in JSON strings.
  for (const [tenruslFilename, tenruslCommand] of [['wrangler.jsonc', tenruslGateJson(tenruslRoot, 'wrangler.jsonc').build?.command], ['vercel.json', tenruslGateJson(tenruslRoot, 'vercel.json').buildCommand]]) if (typeof tenruslCommand === 'string') {
    const tenruslCode = tenruslCommand.match(/(?:^|\s)-e\s+"([\s\S]*)"\s*$/)?.[1]; if (tenruslCode) tenruslScanSource(tenruslFilename + '.js', tenruslCode);
  }
  // Direct pins for peers of actually used tools are justified only by
  // installed package metadata, not assumed from package names.
  for (const tenruslName of [...tenruslUses.keys()]) {
    const tenruslMetadata = tenruslGatePath(tenruslRoot, `node_modules/${tenruslName}/package.json`, true);
    if (!tenruslMetadata) continue;
    const tenruslPeers = JSON.parse(tenruslFs.readFileSync(tenruslMetadata, 'utf8')).peerDependencies ?? {};
    for (const tenruslPeer of Object.keys(tenruslPeers)) tenruslUse(tenruslPeer, `declared peer of used ${tenruslName}`);
  }
  return { used: [...tenruslUses].map(([tenruslName, tenruslReasons]) => ({ name: tenruslName, reasons: [...tenruslReasons] })), unused: tenruslNames.filter(tenruslName => !tenruslUses.has(tenruslName)) };
}
function tenruslDocAnchors(tenruslText) { const tenruslAnchors = new Set(), tenruslCounts = new Map(); for (const tenruslMatch of tenruslText.matchAll(/^#{1,6}\s+(.+?)\s*#*\s*$/gm)) { const tenruslBase = tenruslMatch[1].toLowerCase().replace(/<[^>]*>/g, '').replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-'); const tenruslCount = tenruslCounts.get(tenruslBase) ?? 0; tenruslCounts.set(tenruslBase, tenruslCount + 1); tenruslAnchors.add(tenruslCount ? `${tenruslBase}-${tenruslCount}` : tenruslBase); } for (const tenruslMatch of tenruslText.matchAll(/\b(?:id|name)=["']([^"']+)["']/g)) tenruslAnchors.add(tenruslMatch[1]); return tenruslAnchors; }
export function tenruslCheckDocs(tenruslRoot = TENRUSL_ROOT) {
  const tenruslBroken = []; let tenruslCount = 0, tenruslExternal = 0;
  const tenruslFiles = [...new Set([...TENRUSL_REQUIRED_DOCS.filter(tenruslName => !tenruslName.startsWith('docs/')), ...tenruslGateInventory(tenruslGatePath(tenruslRoot, 'docs')).filter(tenruslEntry => tenruslEntry.path.endsWith('.md')).map(tenruslEntry => `docs/${tenruslEntry.path}`)])].filter(tenruslName => !/(?:^|\/)(?:tenrusl-)?(?:audit-laporan|audit-report|refactor-report)\.md$/.test(tenruslName));
  for (const tenruslName of tenruslFiles) {
    const tenruslText = tenruslGateRead(tenruslRoot, tenruslName).replace(/^ {0,3}(`{3,}|~{3,})[^\n]*\n[\s\S]*?^ {0,3}\1[^\n]*$/gm, '').replace(/`[^`\n]*`/g, '');
    const tenruslLinks = [...tenruslText.matchAll(/\]\(\s*(?:<([^>\n]+)>|([^\s)]+))(?:\s+['"][^\n]*?['"])?\s*\)/g)].map(tenruslMatch => tenruslMatch[1] ?? tenruslMatch[2]);
    for (const tenruslMatch of tenruslText.matchAll(/^\s*\[[^\]\n]+\]:\s*(?:<([^>\n]+)>|([^\s\n]+))/gm)) tenruslLinks.push(tenruslMatch[1] ?? tenruslMatch[2]);
    for (const tenruslMatch of tenruslText.matchAll(/\b(?:href|src)\s*=\s*["']([^"']+)["']/gi)) tenruslLinks.push(tenruslMatch[1]);
    for (const tenruslLink of tenruslLinks) {
      if (/^(?:https?:|mailto:|tel:|\/\/)/i.test(tenruslLink)) { tenruslExternal++; continue; }
      tenruslCount++;
      try {
        const [tenruslBase, tenruslAnchor] = tenruslLink.split('#', 2);
        const tenruslDecoded = decodeURIComponent(tenruslBase || '');
        tenruslGateAssert(!/^[a-z]+:/i.test(tenruslDecoded) && !tenruslDecoded.includes('\\') && !tenruslDecoded.includes('?'), 'unsupported documentation target');
        const tenruslTarget = tenruslDecoded ? tenruslPath.resolve(tenruslRoot, tenruslDecoded.startsWith('/') ? tenruslDecoded.slice(1) : tenruslPath.posix.join(tenruslPath.posix.dirname(tenruslName), tenruslDecoded)) : tenruslPath.join(tenruslRoot, tenruslName);
        const tenruslRelative = tenruslPath.relative(tenruslRoot, tenruslTarget).split(tenruslPath.sep).join('/');
        tenruslGateAssert(tenruslRelative !== '..' && !tenruslRelative.startsWith('../') && !tenruslPath.isAbsolute(tenruslRelative), 'link escapes project');
        const tenruslResolved = tenruslRelative ? tenruslGatePath(tenruslRoot, tenruslRelative) : tenruslRoot;
        if (tenruslAnchor && /\.(?:md|html)$/i.test(tenruslRelative) && tenruslFs.statSync(tenruslResolved).isFile()) tenruslGateAssert(tenruslDocAnchors(tenruslGateRead(tenruslRoot, tenruslRelative)).has(decodeURIComponent(tenruslAnchor)), 'broken local anchor');
      } catch { tenruslBroken.push(tenruslName); }
    }
  }
  return tenruslGateResult('documentation local links', tenruslBroken.length ? 'FAIL' : 'PASS', `${tenruslCount} local targets; ${tenruslBroken.length} broken (${[...new Set(tenruslBroken)].join(', ') || 'none'}); ${tenruslExternal} external links not fetched`);
}
/** Read-only pack probe: isolate output settings, not registry or installation policy. */
export function tenruslPackEnvironment(env = process.env) {
  const inherited = new Set(['npm_config_allow_scripts', 'npm_config_loglevel', 'npm_config_silent', 'npm_config_json', 'npm_config_foreground_scripts', 'npm_config_progress', 'npm_config_color']);
  return Object.fromEntries(Object.entries(env).filter(([key]) => !inherited.has(key.toLowerCase().replace(/-/g, '_'))));
}
export function tenruslParsePackReport(stdout, pkg) {
  let report;
  try { report = JSON.parse(String(stdout ?? '').replace(/^\uFEFF/, '').trim()); } catch { return null; }
  if (!Array.isArray(report) || report.length !== 1) return null;
  const item = report[0];
  if (!item || item.name !== pkg.name || item.version !== pkg.version || !Array.isArray(item.files) || item.files.length === 0 || !Number.isSafeInteger(item.unpackedSize) || item.unpackedSize <= 0 || item.entryCount !== item.files.length) return null;
  const paths = new Set(); let bytes = 0;
  for (const file of item.files) {
    if (!file || typeof file.path !== 'string' || !file.path || paths.has(file.path) || !Number.isSafeInteger(file.size) || file.size < 0) return null;
    paths.add(file.path); bytes += file.size;
    if (!Number.isSafeInteger(bytes)) return null;
  }
  return bytes === item.unpackedSize ? item : null;
}
export function tenruslCheckPack() {
  const packEnv = tenruslPackEnvironment();
  const tenruslResult = tenruslNpm(['pack', '--dry-run', '--json', '--ignore-scripts', '--loglevel=notice', '--foreground-scripts=false', '--progress=false', '--color=false', '--workspaces=false'], { timeout: 300000, childEnv: packEnv });
  const tenruslPackage = tenruslGateJson(TENRUSL_ROOT, 'package.json');
  const tenruslJson = tenruslParsePackReport(tenruslResult.child?.stdout, tenruslPackage);
  if (tenruslResult.status !== 'PASS' || !tenruslJson) {
    const stdoutBytes = Buffer.byteLength(tenruslResult.child?.stdout ?? '');
    const stderrBytes = Buffer.byteLength(tenruslResult.child?.stderr ?? '');
    return tenruslGateResult('npm release inventory', tenruslResult.status === 'FAIL' ? 'FAIL' : 'BLOCKED', `npm pack dry-run unavailable or incomplete JSON (${tenruslResult.detail}; stdout ${stdoutBytes} bytes, stderr ${stderrBytes} bytes); run npm pack --dry-run --json --ignore-scripts --loglevel=notice directly`);
  }
  const tenruslFiles = new Set(tenruslJson.files.map(entry => entry.path));
  try {
    const tenruslAllowedRoot = new Set(['package.json', 'README.md', 'CHANGELOG.md', 'LICENSE', 'LICENSE.md', 'SECURITY.md', 'wrangler.jsonc', 'vercel.json', 'netlify.toml', 'deno.json', 'Dockerfile', 'docker-compose.yml', 'fly.toml', 'render.yaml', 'railway.json', 'config/nginx.conf.example', '.env.example']);
    for (const tenruslPathname of tenruslFiles) {
      tenruslGateAssert(tenruslAllowedRoot.has(tenruslPathname) || TENRUSL_STATIC_FILES.some(tenruslName => tenruslPathname === `public/${tenruslName}`) || /^(?:dist\/)?src\/core\/[\w/-]+(?:\.d)?\.(?:ts|js)$/.test(tenruslPathname) || /^(?:dist\/)?adapters\/(?:node|cloudflare-worker|cloudflare-pages|bun|deno|vercel|netlify)\/index(?:\.d)?\.(?:js|ts)$/.test(tenruslPathname), 'foreign package member');
      tenruslGateAssert(!/(?:^|\/)tenrusl-[^/]+$|\.(?:bak|tmp|old|key|pem|pfx)$/i.test(tenruslPathname), 'legacy or sensitive package member');
      tenruslRequiredFile(TENRUSL_ROOT, tenruslPathname);
    }
    for (const tenruslName of [...TENRUSL_STATIC_FILES.map(tenruslName => `public/${tenruslName}`), 'dist/adapters/node/index.js', 'dist/adapters/cloudflare-worker/index.js', 'dist/src/core/router.js', 'dist/src/core/router.d.ts']) tenruslGateAssert(tenruslFiles.has(tenruslName), `missing packaged member: ${tenruslName}`);
    for (const entry of tenruslJson.files) tenruslGateAssert(tenruslFs.statSync(tenruslRequiredFile(TENRUSL_ROOT, entry.path)).size === entry.size, 'pack member size mismatch');
    function tenruslExportTarget(tenruslTarget) { if (typeof tenruslTarget === 'string') { tenruslGateAssert(tenruslTarget.startsWith('./') && tenruslFiles.has(tenruslTarget.slice(2)), 'export target absent from package'); } else if (tenruslTarget && typeof tenruslTarget === 'object') { for (const tenruslValue of Object.values(tenruslTarget)) tenruslExportTarget(tenruslValue); } else throw new Error('invalid export target'); }
    tenruslExportTarget(tenruslPackage.exports); tenruslExportTarget(tenruslPackage.main); tenruslExportTarget(tenruslPackage.types);
    // Check actual compiled import closure for every packaged JS module.
    for (const tenruslName of tenruslFiles) if (tenruslName.startsWith('dist/') && tenruslName.endsWith('.js')) {
      const tenruslText = tenruslGateRead(TENRUSL_ROOT, tenruslName);
      for (const tenruslMatch of tenruslText.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)["'](\.{1,2}\/[^"']+)["']/g)) tenruslGateAssert(tenruslFiles.has(tenruslPath.posix.normalize(tenruslPath.posix.join(tenruslPath.posix.dirname(tenruslName), tenruslMatch[1]))), 'compiled import dependency not packaged');
    }
    tenruslGateAssert(tenruslJson.unpackedSize <= 180 * 1024 * 1024, 'npm artifact exceeds project budget');
    return tenruslGateResult('npm release inventory', 'PASS', `${tenruslFiles.size} members; source-only package, exports and compiled import closure verified`);
  } catch (tenruslError) { return tenruslGateResult('npm release inventory', 'FAIL', tenruslError instanceof Error && tenruslError.message.startsWith('missing packaged member:') ? tenruslError.message : 'foreign/legacy member, missing export/import, unsafe path or artifact size'); }
}
/** Read-only audit: npm 12 can forward allow-scripts into nested npm processes.
 * Remove only that inherited environment key for this audit, never for installation.
 * Keep registry/auth/proxy config and enforce ignore-scripts; no audit fix is run.
 */
export function tenruslAuditDependencies(tenruslLock) {
  if (!tenruslAvailable('package-lock.json')) return tenruslGateResult('dependency advisory', 'BLOCKED', 'valid lockfile required');
  const tenruslAuditEnv = Object.fromEntries(Object.entries(process.env).filter(([tenruslKey]) => tenruslKey.toLowerCase().replace(/-/g, '_') !== 'npm_config_allow_scripts'));
  console.log('TenRusl RUN: npm audit (all dependency classes, low threshold)');
  const tenruslAudit = tenruslNpm(['audit', '--json', '--audit-level=low', '--include=dev', '--include=optional', '--include=peer', '--ignore-scripts', '--legacy-peer-deps=false', '--force=false'], { childEnv: tenruslAuditEnv });
  const tenruslAuditJson = tenruslJsonOutput(tenruslAudit);
  const tenruslCounts = tenruslAuditJson?.metadata?.vulnerabilities;
  const tenruslLevels = ['info', 'low', 'moderate', 'high', 'critical'];
  if (tenruslLock.status !== 'PASS') return tenruslGateResult('dependency advisory', 'BLOCKED', 'audit invoked, but stale/invalid lock cannot certify final dependencies');
  if (!tenruslCounts || tenruslAuditJson.error || !tenruslLevels.every(tenruslLevel => Number.isSafeInteger(tenruslCounts[tenruslLevel]) && tenruslCounts[tenruslLevel] >= 0) || tenruslCounts.total !== tenruslLevels.reduce((tenruslSum, tenruslLevel) => tenruslSum + tenruslCounts[tenruslLevel], 0)) return tenruslGateResult('dependency advisory', 'BLOCKED', 'registry audit failed or returned incomplete metadata; run npm audit directly for diagnostics');
  return tenruslGateResult('dependency advisory', tenruslCounts.total > 0 ? 'FAIL' : tenruslAudit.status === 'PASS' ? 'PASS' : 'BLOCKED', tenruslLevels.map(tenruslLevel => `${tenruslLevel}=${tenruslCounts[tenruslLevel]}`).join(', '));
}
export function tenruslDependencyGate() {
  const tenruslPackage = tenruslGateJson(TENRUSL_ROOT, 'package.json');
  const tenruslLock = tenruslCheckLock(tenruslPackage);
  return [tenruslLock, tenruslAuditDependencies(tenruslLock)];
}

/** Node TAP must contain a completed nonempty run, not simply exit zero. */
export function tenruslExcelEvidence(run) {
  const fields = ['tests', 'pass', 'fail', 'cancelled', 'skipped', 'todo'];
  const counts = Object.fromEntries(fields.map(key => { const matches = [...(run.child?.stdout ?? '').matchAll(new RegExp(`^# ${key} (\\d+)\\s*$`, 'gm'))]; return [key, matches.length === 1 ? Number(matches[0][1]) : null]; }));
  const valid = fields.every(key => Number.isSafeInteger(counts[key]) && counts[key] >= 0) && counts.tests > 0;
  const status = run.status === 'BLOCKED' ? 'BLOCKED' : run.status !== 'PASS' || !valid || counts.pass !== counts.tests || ['fail', 'cancelled', 'skipped', 'todo'].some(key => counts[key] !== 0) ? 'FAIL' : 'PASS';
  return { status, counts };
}
/** Compare report identity and every browser Excel scope with independently read release rows. */
export function tenruslCheckBrowserExcel(browser, version, pin, catalog, rows) {
  const levels = ['provinsi', 'kabupaten', 'kecamatan', 'kelurahan'];
  const negative = ['http-503', 'transfer-cancel', 'export-cancel', 'stale-release-reload'];
  if (browser.schema !== 2 || browser.version !== version || browser.checksum_sha256 !== pin || browser.csv_sha256 !== catalog['download/all.csv'] || browser.engines?.length !== 3) return false;
  return ['chromium', 'firefox', 'webkit'].every(name => {
    const engine = browser.engines.find(x => x.engine === name), cases = engine?.excel?.cases;
    if (!Array.isArray(cases) || cases.length !== 25 || !tenruslEqual(engine.excel.negative, negative)) return false;
    const village = cases.find(x => x.depth === 4 && x.level === 'all')?.scope;
    if (typeof village !== 'string' || !/^\d{16}$/.test(village) || !rows.kelurahan.some(x => x.id === village)) return false;
    for (let depth = 0; depth <= 4; depth++)for (const level of ['all', ...levels]) {
      const found = cases.filter(x => x.depth === depth && x.level === level), scope = village.slice(0, depth * 4);
      if (found.length !== 1 || found[0].scope !== scope) return false;
      const row = found[0], counts = Object.fromEntries(levels.filter(key => level === 'all' || key === level).map(key => [key, rows[key].filter(x => x.id.startsWith(scope)).length]).filter(([, count]) => count > 0));
      if (Object.keys(counts).length === 0) { if (row.status !== 'EMPTY') return false; }
      else if (row.status !== 'PASS' || !tenruslEqual(row.counts, counts) || !Number.isSafeInteger(row.bytes) || row.bytes <= 0 || !Number.isFinite(row.ms) || row.ms < 0 || row.zip_store_required !== (depth === 4 && level === 'kelurahan')) return false;
    }
    return true;
  });
}
const evidenceNames = ['vitest.json', 'performance.json', 'coverage', 'browser', 'excel.json', 'load-faults.json', 'node-native.json', 'bun-native.json', 'deno-native.json', 'docker-native.json', 'benchmark-native.json', 'load-native.json', 'hosted-run.json'];
function evidenceDirectory() {
  let current = TENRUSL_ROOT;
  for (const part of ['.staging', 'ci-evidence']) { current = tenruslPath.join(current, part); const stat = tenruslFs.lstatSync(current, { throwIfNoEntry: false }); if (stat) { tenruslGateAssert(stat.isDirectory() && !stat.isSymbolicLink(), 'unsafe evidence directory'); } else tenruslFs.mkdirSync(current); }
  return current;
}
function writeEvidence(name, value) { tenruslFs.mkdirSync(evidenceDirectory(), { recursive: true }); tenruslFs.writeFileSync(tenruslPath.join(evidenceDirectory(), name), JSON.stringify(value, null, 2) + '\n'); }
function evidenceHashes() {
  const dir = evidenceDirectory(), files = [];
  for (const name of evidenceNames) { const file = tenruslPath.join(dir, name); if (!tenruslFs.existsSync(file)) continue; const st = tenruslFs.lstatSync(file); if (st.isSymbolicLink()) throw Error('unsafe evidence path'); if (st.isDirectory()) { for (const entry of tenruslGateInventory(file)) files.push(`${name}/${entry.path}`); } else { tenruslGateAssert(st.isFile() && st.nlink === 1, 'unsafe evidence file'); files.push(name); } }
  return Object.fromEntries(files.sort().map(name => { const file = tenruslGatePath(dir, name), bytes = tenruslFs.readFileSync(file); return [name, { bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') }]; }));
}

async function tenruslQualityGateInternal(tenruslArgs = {}) {
  const tenruslResults = [];
  // Stale evidence must never survive a new gate invocation. Preserve CI logs and candidate pin inputs.
  for (const name of evidenceNames) tenruslFs.rmSync(tenruslPath.join(evidenceDirectory(), name), { recursive: true, force: true });
  const tenruslAdd = tenruslResult => { tenruslResults.push(tenruslResult); console.log(`TenRusl ${tenruslResult.status}: ${tenruslResult.name} — ${tenruslResult.detail}`); };
  const tenruslRecord = (tenruslName, tenruslWork) => { try { tenruslAdd(tenruslWork()); } catch { tenruslAdd(tenruslGateResult(tenruslName, 'FAIL', 'validation incomplete')); } };
  const tenruslRun = (tenruslName, tenruslWork) => { console.log(`TenRusl RUN: ${tenruslName}`); const tenruslResult = tenruslWork(); const codes = ['typecheck', 'lint'].includes(tenruslName) && tenruslResult.status === 'FAIL' ? [...new Set(((tenruslResult.child?.stdout ?? '') + (tenruslResult.child?.stderr ?? '')).match(/\bTS\d{4,5}\b/g) ?? [])] : []; tenruslAdd(tenruslGateResult(tenruslName, tenruslResult.status, tenruslResult.detail + (codes.length ? `; compiler diagnostics ${codes.join(', ')}; run npm run ${tenruslName} directly` : ''))); return tenruslResult; };
  const tenruslScript = (tenruslFile, tenruslArguments = [], options = {}) => tenruslExec(process.execPath, [`scripts/${tenruslFile}`, ...tenruslArguments], options);
  const tenruslVersion = tenruslGateVersion(TENRUSL_ROOT, tenruslArgs.version);
  const tenruslEnv = { TENRUSL_DATA_VERSION: tenruslVersion };
  let pin = process.env.TENRUSL_RELEASE_CHECKSUM_SHA256 || undefined;
  // Explicit candidate mode may prepare local data, but may never use a locally
  // derived digest to authorize a remote target or production promotion.
  if (!pin && tenruslArgs['ci-candidate'] && !['production', 'edge'].includes(process.env.NODE_ENV ?? '') && !process.env.TENRUSL_ASSET_ORIGIN && !tenruslArgs['edge-origin'] && !tenruslArgs['live-origin'] && !tenruslArgs['load-origin']) {
    try { pin = await tenruslPrepareCandidate(tenruslVersion); process.env.TENRUSL_RELEASE_CHECKSUM_SHA256 = pin; tenruslAdd(tenruslGateResult('local candidate preparation', 'PASS', 'validated immutable local snapshot; digest is not approval')); }
    catch { tenruslAdd(tenruslGateResult('local candidate preparation', 'FAIL', 'candidate unavailable or immutable snapshot differs from source; run npm run data:prepare-candidate for details')); }
  }
  if (!pin) tenruslAdd(tenruslGateResult('configured release digest', 'BLOCKED', 'set independently reviewed pin (or explicit candidate pin for candidate CI only)'));
  else tenruslAdd(tenruslGateResult('configured release digest', /^[a-f0-9]{64}$/.test(pin) ? 'PASS' : 'FAIL', 'lowercase SHA-256 format; byte parity checked below'));
  // Use the same Node executable and cwd for both generator invocations. Do not
  // depend on nested npm lifecycle variables or previously generated public bytes.
  tenruslRun('frontend deterministic build/check', () => {
    const built = tenruslScript('build-frontend.mjs', [], { timeout: 180000 });
    if (built.status !== 'PASS') return built;
    return tenruslScript('build-frontend.mjs', ['--check'], { timeout: 180000 });
  });
  tenruslRun('secret negative regression', () => tenruslScript('check-secrets.mjs', ['--self-test']));
  tenruslRun('source release archive', () => tenruslNpm(['run', 'package:source'], { env: tenruslEnv, timeout: 300000 }));
  const tenruslPackage = tenruslGateJson(TENRUSL_ROOT, 'package.json');
  for (const tenruslResult of tenruslCheckSourceInventory()) tenruslAdd(tenruslResult);
  tenruslAdd(tenruslGateResult('Node runtime', /^24\./.test(process.versions.node) ? 'PASS' : 'FAIL', `Node ${process.versions.node}; required 24.x`));
  const tenruslNpmVersion = tenruslNpm(['--version']);
  tenruslAdd(tenruslGateResult('npm runtime', tenruslNpmVersion.status === 'PASS' ? /^(?:11|12)\./.test(tenruslNpmVersion.child.stdout.trim()) ? 'PASS' : 'FAIL' : 'BLOCKED', 'required npm 11.x or 12.x'));
  const tenruslLock = tenruslCheckLock(tenruslPackage); tenruslAdd(tenruslLock);
  const tenruslInstalled = tenruslAvailable('node_modules') ? tenruslRun('installed dependency tree', () => tenruslNpm(['ls', '--all', '--json', '--include=dev', '--strict-peer-deps', '--legacy-peer-deps=false', '--force=false'])) : null;
  if (!tenruslInstalled) tenruslAdd(tenruslGateResult('installed dependency tree', 'BLOCKED', 'run npm ci --strict-peer-deps first'));
  let tenruslTs;
  try { const tenruslTsPath = tenruslRequire.resolve('typescript'); tenruslGateAssert(tenruslTsPath.startsWith(tenruslPath.join(TENRUSL_ROOT, 'node_modules') + tenruslPath.sep), 'non-local compiler'); tenruslTs = tenruslRequire(tenruslTsPath); } catch {/* tool missing */ }
  if (tenruslTs) { tenruslRecord('dependency usage', () => { const tenruslUsage = tenruslDependencyUsage(TENRUSL_ROOT, tenruslPackage, tenruslTs); return tenruslGateResult('dependency usage', tenruslUsage.unused.length ? 'FAIL' : 'PASS', `${tenruslUsage.used.length} with import/CLI/type/peer evidence; no evidence: ${tenruslUsage.unused.join(', ') || 'none'}`); }); }
  else tenruslAdd(tenruslGateResult('dependency usage', 'BLOCKED', 'local TypeScript AST parser unavailable'));
  tenruslAdd(tenruslAuditDependencies(tenruslLock));
  // All three old canonical commands invoke the same complete validator.
  tenruslRun('canonical schema, IDs, codes, provenance and relations', () => tenruslScript('validate-id-consistency.mjs'));
  tenruslRun('JSON shard schema, exact inventory and checksums', () => tenruslScript('validate-json-shards.mjs', ['--version', tenruslVersion, ...(pin ? ['--sha256', pin] : [])], { timeout: 600000 }));
  if (typeof tenruslArgs.reference === 'string' && typeof tenruslArgs.sha256 === 'string') tenruslRun('official reference comparison', () => tenruslScript('compare-official-data.mjs', ['--reference', tenruslArgs.reference, '--sha256', tenruslArgs.sha256, '--require-match']));
  else tenruslAdd(tenruslGateResult('official reference comparison', 'BLOCKED', 'reviewed official reference + manifest digest required'));
  tenruslRecord('official coverage status', () => { const registry = tenruslGateJson(TENRUSL_ROOT, 'data/registry/sources.json', 32 * 1024 * 1024); return tenruslGateResult('official coverage status', 'BLOCKED', `registry status ${String(registry.status)}; independent per-field coverage approval required`); });
  // Phase 04 does not approve publication or independently authenticate government sources.
  tenruslAdd(tenruslGateResult('official publication decision', 'BLOCKED', 'independent source review and publication approval outside this automated gate'));
  if (tenruslTs) { for (const tenruslName of ['typecheck', 'lint', 'build', 'typecheck:bun']) tenruslRun(tenruslName, () => tenruslNpm(['run', tenruslName], { env: tenruslEnv })); }
  else for (const tenruslName of ['typecheck', 'lint', 'build', 'typecheck:bun']) tenruslAdd(tenruslGateResult(tenruslName, 'BLOCKED', 'local compiler unavailable'));
  // Excel is a mandatory independent test even if the native Vitest installation is missing.
  console.log('TenRusl RUN: Excel export contract');
  const excelRun = tenruslExec(process.execPath, ['--test', '--test-reporter=tap', 'tests/unit/excel.test.mjs'], { timeout: 300000, env: tenruslEnv });
  const excel = tenruslExcelEvidence(excelRun); writeEvidence('excel.json', { ...excel, version: tenruslVersion, pin: pin ?? null });
  tenruslAdd(tenruslGateResult('Excel export contract', excel.status, excel.counts.tests === null ? 'no complete TAP evidence' : `${excel.counts.pass}/${excel.counts.tests} passed; skips/cancellations/todos must be zero`));
  try { const faults = await tenruslLoadSelfTest(); writeEvidence('load-faults.json', faults); tenruslAdd(tenruslGateResult('load client fault regression', faults.status, '503, partial stream, oversize, timeout, cancellation and recovery on disposable loopback')); } catch { tenruslAdd(tenruslGateResult('load client fault regression', 'FAIL', 'local fault harness failed')); }
  const nativeTool = (name) => { try { return tenruslGateJson(TENRUSL_ROOT, `node_modules/${name}/package.json`).version === tenruslPackage.devDependencies[name]; } catch { return false; } };
  if (nativeTool('vitest') && tenruslAvailable('node_modules/vitest/vitest.mjs')) {
    const tenruslTemp = tenruslFs.mkdtempSync(tenruslPath.join(tenruslOs.tmpdir(), 'tenrusl-gate-'));
    try {
      const tenruslReport = tenruslPath.join(tenruslTemp, 'vitest.json');
      const tenruslPython = process.env.TENRUSL_BROWSER_PYTHON ?? 'python';
      const tenruslBrowser = tenruslExec(tenruslPython, ['-c', 'import playwright.sync_api'], { timeout: 15000 });
      const tenruslCoverage = nativeTool('@vitest/coverage-v8');
      console.log('TenRusl RUN: native Vitest regression (independent of coverage threshold)');
      const tenruslTest = tenruslNpm(['test', '--', '--testTimeout=300000', '--maxWorkers=1', '--reporter=json', `--outputFile=${tenruslReport}`], { timeout: 1200000, env: { ...tenruslEnv, TENRUSL_RELEASE_TEST: '1', TENRUSL_TEST_SUITE: 'regression', TENRUSL_PERF_REPORT: tenruslPath.join(tenruslTemp, 'performance.json'), TENRUSL_BROWSER_ARTIFACTS: tenruslPath.join(tenruslTemp, 'browser') } });
      let tenruslReportJson; try { tenruslReportJson = JSON.parse(tenruslFs.readFileSync(tenruslReport, 'utf8')); } catch {/* failed/missing report */ }
      const tenruslReportValid = tenruslReportJson && ['numTotalTests', 'numPassedTests', 'numFailedTests', 'numPendingTests'].every(tenruslKey => Number.isSafeInteger(tenruslReportJson[tenruslKey]) && tenruslReportJson[tenruslKey] >= 0) && tenruslReportJson.numTotalTests > 0;
      if (!tenruslReportValid) tenruslAdd(tenruslGateResult('native Vitest', tenruslTest.status === 'FAIL' ? 'FAIL' : 'BLOCKED', 'no usable native test report'));
      else tenruslAdd(tenruslGateResult('native Vitest', tenruslTest.status === 'FAIL' || tenruslReportJson.numFailedTests > 0 ? 'FAIL' : tenruslTest.status === 'PASS' && tenruslReportJson.numPendingTests === 0 && tenruslReportJson.numPassedTests === tenruslReportJson.numTotalTests ? 'PASS' : 'BLOCKED', `${tenruslReportJson.numPassedTests} passed, ${tenruslReportJson.numFailedTests} failed, ${tenruslReportJson.numPendingTests} pending / ${tenruslReportJson.numTotalTests} total`));
      const tenruslAssertions = tenruslReportJson?.testResults?.flatMap(tenruslSuite => tenruslSuite.assertionResults ?? []) ?? [];
      for (const suite of tenruslReportJson?.testResults ?? []) { const failed = (suite.assertionResults ?? []).filter(row => row.status === 'failed').length; if (failed) { const name = tenruslPath.basename(String(suite.name ?? 'unknown')).replace(/[^a-zA-Z0-9._-]/g, '_'); console.log(`TenRusl DIAGNOSTIC: ${name}: ${failed} failed; inspect .staging/ci-evidence/vitest.json locally`); } }
      for (const [tenruslName, tenruslTitle] of [['actual release test', 'TenRusl published release: real source'], ['real dataset performance', 'TenRusl published release HTTP and bounded performance'], ['bounded concurrency smoke', 'TenRusl bounded local concurrency smoke']]) {
        const tenruslAssertion = tenruslAssertions.find(tenruslTestCase => `${tenruslTestCase.fullName ?? ''} ${tenruslTestCase.title ?? ''}`.includes(tenruslTitle));
        tenruslAdd(tenruslGateResult(tenruslName, tenruslAssertion?.status === 'passed' ? 'PASS' : tenruslAssertion?.status === 'failed' ? 'FAIL' : 'BLOCKED', tenruslAssertion?.status ?? 'not executed/reported'));
      }
      try {
        const report = JSON.parse(tenruslFs.readFileSync(tenruslPath.join(tenruslTemp, 'performance.json'), 'utf8'));
        tenruslGateAssert(report.requests === 128 && report.concurrency === 16 && report.error_rate === 0 && ['cold_ms', 'warm_ms', 'p50_ms', 'p95_ms', 'p99_ms', 'requests_per_second', 'rss_before_bytes', 'rss_after_bytes'].every(key => Number.isFinite(report[key]) && report[key] >= 0) && report.p50_ms <= report.p95_ms && report.p95_ms <= report.p99_ms, 'invalid performance report');
        tenruslAdd(tenruslGateResult('local performance evidence', 'PASS', '128 local requests, concurrency 16, recorded percentiles and memory; not production SLO'));
      } catch { tenruslAdd(tenruslGateResult('local performance evidence', 'BLOCKED', 'missing or invalid measured evidence')); }
      const browserRun = tenruslBrowser.status === 'PASS' ? tenruslNpm(['run', 'test:browser'], { timeout: 2760000, env: { ...tenruslEnv, TENRUSL_BROWSER_ARTIFACTS: tenruslPath.join(tenruslTemp, 'browser') } }) : { status: 'BLOCKED', detail: 'Python Playwright unavailable' };
      if (browserRun.status === 'FAIL' && /TENRUSL_BROWSER_BLOCKED/.test((browserRun.child?.stdout ?? '') + (browserRun.child?.stderr ?? ''))) browserRun.status = 'BLOCKED';
      tenruslAdd(tenruslGateResult('native browser', browserRun.status, browserRun.detail));
      try {
        const browser = JSON.parse(tenruslFs.readFileSync(tenruslPath.join(tenruslTemp, 'browser', 'matrix.json'), 'utf8')); const expected = new Set(); for (let i = 0; i < 28; i++)for (const lang of ['id', 'en', 'ar']) for (const [theme, scheme] of [['light', 'light'], ['dark', 'dark'], ['system', 'light'], ['system', 'dark']]) for (const width of [320, 375, 390, 430, 768, 820, 1280, 1440]) expected.add(`${String(i).padStart(2, '0')}-${lang}-${theme}-${scheme}-${width}`);
        const valid = browserRun.status === 'PASS' && browser.count === 8064 && browser.routes?.length === 28 && new Set(browser.engines?.map(x => x.engine)).size === 3 && ['chromium', 'firefox', 'webkit'].every(name => { const e = browser.engines.find(x => x.engine === name); return e?.interactions === 'PASS' && e.count === expected.size && e.cases.length === expected.size && new Set(e.cases).size === expected.size && e.cases.every(key => expected.has(key)) && e.screenshots.length === 28 && e.screenshots.every((key, i) => key === `${name}-${String(i).padStart(2, '0')}.png` && tenruslFs.statSync(tenruslPath.join(tenruslTemp, 'browser', key)).size > 0); });
        tenruslAdd(tenruslGateResult('browser visual artifacts', valid ? 'PASS' : 'FAIL', '8064 native layout cases and 84 screenshots across three engines'));
        const catalog = tenruslGateJson(TENRUSL_ROOT, `public/data/${tenruslVersion}/checksum.json`, 8 * 1024 * 1024);
        const rows = tenruslGateJson(TENRUSL_ROOT, `public/data/${tenruslVersion}/download/all.min.json`, 128 * 1024 * 1024);
        const excelValid = valid && tenruslCheckBrowserExcel(browser, tenruslVersion, pin, catalog, rows);
        tenruslAdd(tenruslGateResult('browser national Excel artifacts', excelValid ? 'PASS' : 'FAIL', '25 scope/level cases per engine, independent CSV/XML comparison and national record counts'));
        const baseline = valid && browser.baseline_compared === true && /^[a-f0-9]{64}$/.test(process.env.TENRUSL_VISUAL_BASELINE_SHA256 ?? '') && browser.baseline_manifest_sha256 === process.env.TENRUSL_VISUAL_BASELINE_SHA256;
        tenruslAdd(tenruslGateResult('approved pixel baseline', baseline ? 'PASS' : 'BLOCKED', 'independently reviewed baseline directory and manifest SHA-256 required'));
      } catch { const status = browserRun.status === 'BLOCKED' ? 'BLOCKED' : 'FAIL'; for (const name of ['browser visual artifacts', 'browser national Excel artifacts']) if (!tenruslResults.some(r => r.name === name)) tenruslAdd(tenruslGateResult(name, status, 'native matrix missing or invalid')); tenruslAdd(tenruslGateResult('approved pixel baseline', 'BLOCKED', 'native matrix/baseline missing')); }
      const coverageRun = tenruslCoverage ? tenruslNpm(['run', 'test:coverage', '--', '--testTimeout=300000', '--maxWorkers=1', `--coverage.reportsDirectory=${tenruslPath.join(tenruslTemp, 'coverage')}`], { timeout: 1200000, env: { ...tenruslEnv, TENRUSL_RELEASE_TEST: '1', TENRUSL_TEST_SUITE: 'regression', TENRUSL_PERF_REPORT: tenruslPath.join(tenruslTemp, 'coverage-performance.json') } }) : { status: 'BLOCKED', detail: 'pinned V8 provider unavailable' };
      tenruslAdd(tenruslGateResult('native V8 coverage thresholds', coverageRun.status, coverageRun.detail));
      const tenruslCoverageFile = tenruslPath.join(tenruslTemp, 'coverage', 'coverage-final.json');
      if (tenruslCoverage && tenruslFs.existsSync(tenruslCoverageFile)) {
        try { const tenruslCoverageJson = JSON.parse(tenruslFs.readFileSync(tenruslCoverageFile, 'utf8')); let tenruslStatements = 0, tenruslCovered = 0; for (const tenruslEntry of Object.values(tenruslCoverageJson)) { for (const tenruslHits of Object.values(tenruslEntry.s ?? {})) { tenruslStatements++; if (tenruslHits > 0) tenruslCovered++; } } tenruslGateAssert(tenruslStatements > 0, 'empty coverage'); tenruslAdd(tenruslGateResult('V8 coverage report', coverageRun.status, `${tenruslCovered}/${tenruslStatements} statements hit (${(100 * tenruslCovered / tenruslStatements).toFixed(2)}%); Vitest threshold exit code checked separately`)); } catch { tenruslAdd(tenruslGateResult('V8 coverage report', 'FAIL', 'invalid coverage artifact')); }
      } else tenruslAdd(tenruslGateResult('V8 coverage report', 'BLOCKED', 'coverage provider/report unavailable'));
    } finally { const evidence = tenruslPath.join(TENRUSL_ROOT, '.staging', 'ci-evidence'); tenruslFs.mkdirSync(evidence, { recursive: true }); for (const name of ['vitest.json', 'performance.json', 'coverage', 'browser']) { const src = tenruslPath.join(tenruslTemp, name); const dest = tenruslPath.join(evidence, name); tenruslFs.rmSync(dest, { recursive: true, force: true }); if (tenruslFs.existsSync(src)) tenruslFs.cpSync(src, dest, { recursive: true }); } tenruslFs.rmSync(tenruslTemp, { recursive: true, force: true }); }
  } else for (const tenruslName of ['native Vitest', 'native browser', 'actual release test', 'real dataset performance', 'bounded concurrency smoke', 'local performance evidence', 'native V8 coverage thresholds', 'V8 coverage report', 'browser visual artifacts', 'browser national Excel artifacts', 'approved pixel baseline']) tenruslAdd(tenruslGateResult(tenruslName, 'BLOCKED', 'local Vitest unavailable'));
  // Native validation may produce local artifacts but never deploy remotely.
  for (const [tenruslName, tenruslCommand, tenruslArguments] of [['Deno native typecheck', 'deno', ['task', 'check']], ['Bun executable discovery', 'bun', ['--version']], ['Docker Compose schema', 'docker', ['compose', 'config', '--quiet']]]) tenruslRun(tenruslName, () => tenruslExec(tenruslCommand, tenruslArguments));
  if (nativeTool('wrangler') && process.env.TENRUSL_ASSET_ORIGIN && pin) {
    for (const platform of ['worker', 'pages', 'vercel', 'netlify']) tenruslRun(`${platform} native packaging`, () => tenruslExec(process.execPath, ['scripts/build-deployment.mjs', platform], { env: tenruslEnv, timeout: 300000 }));
    tenruslRun('Cloudflare native binding typecheck', () => tenruslNpm(['run', 'typecheck:cloudflare'], { env: tenruslEnv }));
    tenruslRun('Worker dry-run', () => tenruslNpm(['run', 'deploy:cloudflare:dry-run', '--', '--var', `TENRUSL_DATA_VERSION:${tenruslVersion}`, '--var', `TENRUSL_RELEASE_CHECKSUM_SHA256:${pin ?? ''}`, '--var', `TENRUSL_ASSET_ORIGIN:${process.env.TENRUSL_ASSET_ORIGIN ?? ''}`], { env: tenruslEnv, timeout: 300000 }));
    tenruslRun('Worker staging dry-run', () => tenruslNpm(['run', 'deploy:cloudflare:dry-run', '--', '--env', 'staging', '--var', `TENRUSL_DATA_VERSION:${tenruslVersion}`, '--var', `TENRUSL_RELEASE_CHECKSUM_SHA256:${pin ?? ''}`, '--var', `TENRUSL_ASSET_ORIGIN:${process.env.TENRUSL_ASSET_ORIGIN ?? ''}`], { env: tenruslEnv, timeout: 300000 }));
  } else { tenruslAdd(tenruslGateResult('Cloudflare native binding typecheck', 'BLOCKED', 'local Wrangler, independently approved pin and immutable HTTPS origin required')); tenruslAdd(tenruslGateResult('Worker dry-run / staging', 'BLOCKED', 'local Wrangler, independently approved pin and immutable HTTPS origin required')); }
  tenruslAdd(tenruslArgs['native-docker'] ? await tenruslNativeDocker(tenruslVersion) : tenruslGateResult('Docker native image/runtime contract', 'BLOCKED', 'use --native-docker to build and test the container'));
  const hosted = await tenruslHostedRun(tenruslArgs['ci-run'], tenruslArgs['ci-commit']); tenruslAdd(hosted);
  tenruslAdd(tenruslGateResult('Clean CI installation evidence', hosted.status, hosted.status === 'PASS' ? 'successful required strict-install job step verified through GitHub API' : hosted.detail));
  tenruslAdd(await tenruslSustainedLoad(tenruslVersion, tenruslArgs['load-origin'], tenruslArgs['authorize-load']));
  for (const runtime of ['node', 'bun', 'deno']) tenruslAdd(tenruslArgs['native-runtimes'] ? await tenruslNativeRuntime(tenruslVersion, runtime) : tenruslGateResult(`${runtime === 'node' ? 'Node' : runtime === 'bun' ? 'Bun' : 'Deno'} native HTTP contract`, 'BLOCKED', 'use --native-runtimes to verify loopback'));
  tenruslAdd(await tenruslStagingBenchmark(tenruslVersion, tenruslArgs['load-origin'], tenruslArgs['authorize-load']));
  for (const tenruslName of ['Pages provider preview', 'Vercel provider preview', 'Netlify native edge bundle and preview', 'Railway/Render/Fly native deployment', 'Nginx TLS/proxy production contract']) tenruslAdd(tenruslGateResult(tenruslName, 'BLOCKED', 'requires separate native/CI evidence; not inferred from static checks'));
  tenruslRecord('Docker context allowlist', () => tenruslCheckDockerContext());
  if (!tenruslAvailable('.github/workflows')) tenruslAdd(tenruslGateResult('CI workflow inventory', 'BLOCKED', 'workflow addition not yet approved'));
  tenruslRecord('documentation local links', () => tenruslCheckDocs());
  try { for (const tenruslResult of tenruslCheckFilesize(TENRUSL_ROOT, { version: tenruslVersion })) tenruslAdd(tenruslResult); } catch { tenruslAdd(tenruslGateResult('file budgets', 'FAIL', 'audit incomplete')); }
  try { for (const tenruslResult of tenruslCheckSecrets()) tenruslAdd(tenruslResult); } catch { tenruslAdd(tenruslGateResult('secret scan', 'FAIL', 'audit incomplete')); }
  if (tenruslAvailable('dist')) tenruslRecord('npm release inventory', () => tenruslCheckPack()); else tenruslAdd(tenruslGateResult('npm release inventory', 'BLOCKED', 'compiled artifact missing'));
  try {
    const tenruslDeployment = await import('./validate-deployment.mts'); for (const tenruslResult of tenruslDeployment.tenruslValidateDeployment(TENRUSL_ROOT, tenruslVersion)) tenruslAdd(tenruslResult);
    tenruslAdd(await tenruslDeployment.tenruslVerifyDistributionOrigin(process.env.TENRUSL_ASSET_ORIGIN, TENRUSL_ROOT, tenruslVersion));
    if (tenruslArgs['edge-origin']) { const smoke = await tenruslDeployment.tenruslSmokeOrigin(tenruslArgs['edge-origin'], TENRUSL_ROOT, tenruslVersion); tenruslAdd(tenruslGateResult('Cloudflare live HTTP contract', smoke.status, smoke.detail)); } else tenruslAdd(tenruslGateResult('Cloudflare live HTTP contract', 'BLOCKED', 'explicit deployed Cloudflare staging origin required'));
    tenruslAdd(tenruslGateResult('provider ingress policy', 'BLOCKED', 'independent WAF/CDN quota and abuse evidence required; runtime limiter is per instance'));
    if (typeof tenruslArgs['live-origin'] === 'string') tenruslAdd(await tenruslDeployment.tenruslSmokeOrigin(tenruslArgs['live-origin'], TENRUSL_ROOT, tenruslVersion)); else tenruslAdd(tenruslGateResult('explicit HTTP smoke', 'BLOCKED', 'no --live-origin supplied'));
  } catch { tenruslAdd(tenruslGateResult('deployment validation', 'FAIL', 'module unavailable or validation incomplete')); }
  return tenruslResults;
}
export async function tenruslQualityGate(tenruslArgs = {}) {
  const previousPin = process.env.TENRUSL_RELEASE_CHECKSUM_SHA256;
  try { return await tenruslQualityGateInternal(tenruslArgs); }
  finally {
    if (previousPin === undefined) delete process.env.TENRUSL_RELEASE_CHECKSUM_SHA256;
    else process.env.TENRUSL_RELEASE_CHECKSUM_SHA256 = previousPin;
  }
}
if (tenruslGateMain(import.meta.url)) {
  try {
    const tenruslArgs = tenruslGateArgs(['version', 'reference', 'sha256', 'live-origin', 'edge-origin', 'ci-run', 'ci-commit', 'load-origin'], ['dependencies-only', 'ci-candidate', 'native-docker', 'native-runtimes', 'authorize-load']); tenruslGateAssert(Boolean(tenruslArgs.reference) === Boolean(tenruslArgs.sha256), 'reference and sha256 must be paired');
    tenruslGateAssert(!tenruslArgs['dependencies-only'] || Object.keys(tenruslArgs).length === 1, 'dependencies-only cannot be combined with release options');
    tenruslGateAssert(!tenruslArgs['ci-candidate'] || !['live-origin', 'edge-origin', 'load-origin', 'authorize-load'].some(key => tenruslArgs[key]), 'candidate mode cannot authorize remote acceptance or load');
    if (!tenruslArgs['dependencies-only']) tenruslFs.rmSync(tenruslPath.join(evidenceDirectory(), 'gate-results.json'), { force: true });
    const tenruslResults = tenruslArgs['dependencies-only'] ? tenruslDependencyGate() : await tenruslQualityGate(tenruslArgs);
    if (tenruslArgs['dependencies-only']) for (const tenruslResult of tenruslResults) console.log(`TenRusl ${tenruslResult.status}: ${tenruslResult.name} — ${tenruslResult.detail}`);
    const tenruslSummary = Object.fromEntries(['PASS', 'FAIL', 'BLOCKED'].map(tenruslStatus => [tenruslStatus, tenruslResults.filter(tenruslResult => tenruslResult.status === tenruslStatus).length])); console.log((tenruslArgs['dependencies-only'] ? 'TenRusl dependency summary: ' : 'TenRusl release summary: ') + JSON.stringify(tenruslSummary)); const releaseOnly = new Set(['approved pixel baseline', 'official reference comparison', 'official publication decision', 'official coverage status', 'Deno native typecheck', 'Bun executable discovery', 'Docker native image/runtime contract', 'Node native HTTP contract', 'Bun native HTTP contract', 'Deno native HTTP contract', 'Pages provider preview', 'Vercel provider preview', 'Netlify native edge bundle and preview', 'Railway/Render/Fly native deployment', 'Nginx TLS/proxy production contract', 'Sustained production load/stress', 'Staging API benchmark and transfer integrity', 'Clean CI installation evidence', 'CI/CD hosted run', 'explicit HTTP smoke', 'provider ingress policy', 'Pages Advanced Mode entrypoint', 'Vercel output artifact', 'Netlify output artifact', 'Cloudflare exact asset artifact', 'Cloudflare assets', 'Cloudflare Pages assets', 'Vercel function', 'Netlify static', 'immutable distribution origin', 'Cloudflare live HTTP contract', 'Cloudflare native binding typecheck', 'Worker dry-run / staging', 'Docker Compose schema']);
    const required = tenruslResults.filter(result => !tenruslArgs['ci-candidate'] || result.status !== 'BLOCKED' || !releaseOnly.has(result.name) || (tenruslArgs['native-docker'] && result.name === 'Docker native image/runtime contract') || (tenruslArgs['native-runtimes'] && ['Node native HTTP contract', 'Bun native HTTP contract', 'Deno native HTTP contract', 'Bun executable discovery', 'Deno native typecheck'].includes(result.name)));
    process.exitCode = required.some(result => result.status === 'FAIL') ? 1 : required.some(result => result.status === 'BLOCKED') ? 2 : 0;
    if (!tenruslArgs['dependencies-only']) {
      const evidenceDir = tenruslPath.join(TENRUSL_ROOT, '.staging', 'ci-evidence'); tenruslFs.mkdirSync(evidenceDir, { recursive: true });
      const version = tenruslGateVersion(TENRUSL_ROOT, tenruslArgs.version);
      const catalog = tenruslGatePath(TENRUSL_ROOT, `public/data/${version}/checksum.json`, true);
      const digest = catalog ? createHash('sha256').update(tenruslFs.readFileSync(catalog)).digest('hex') : null;
      const git = tenruslExec('git', ['rev-parse', 'HEAD'], { timeout: 10000 });
      const commit = git.status === 'PASS' && /^[a-f0-9]{40}$/.test(git.child.stdout.trim()) ? git.child.stdout.trim() : null;
      const npm = tenruslNpm(['--version'], { timeout: 10000 });
      const sourceStatus = tenruslExec('git', ['status', '--porcelain', '--untracked-files=normal'], { timeout: 30000 });
      const sourceClean = Boolean(commit && sourceStatus.status === 'PASS' && sourceStatus.child.stdout.trim() === '');
      const report = { schema: 2, mode: tenruslArgs['ci-candidate'] ? 'candidate' : 'full-release', target: tenruslArgs['ci-candidate'] ? 'local-candidate' : 'release-acceptance', version, checksum_sha256: digest, commit, source_clean: sourceClean, ci_run_id: process.env.GITHUB_RUN_ID ?? null, ci_run_attempt: process.env.GITHUB_RUN_ATTEMPT ?? null, node: process.versions.node, npm: npm.status === 'PASS' ? npm.child.stdout.trim() : null, summary: tenruslSummary, exit_code: process.exitCode, official_approval: 'not_attested', production_decision: 'NO_GO', artifacts: evidenceHashes(), results: tenruslResults };
      tenruslFs.writeFileSync(tenruslPath.join(evidenceDir, 'gate-results.json'), JSON.stringify(report, null, 2) + '\n');
    }
    if (tenruslArgs['ci-candidate']) console.log('Candidate-only exit status; release-only BLOCKED gates remain unresolved; no release approval.');
    if (!tenruslArgs['dependencies-only']) console.log('Production decision: NO_GO — independent official and provider approval is not attested by this automated gate.');
  } catch { console.error('TenRusl FAIL: quality gate incomplete'); process.exitCode = 1; }
}
