/** TenRusl — source and release secret scan. Values, excerpts and raw errors are never logged.
 * Heuristic scan, not a substitute for credential rotation or repository history scanning.
 */
import * as tenruslFs from 'node:fs';
import * as tenruslPath from 'node:path';
import { tmpdir } from 'node:os';
import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { spawnSync as tenruslSpawnSync } from 'node:child_process';
import { TENRUSL_GATE_ROOT, tenruslGateArgs, tenruslGateInventory, tenruslGatePath, tenruslGateMain, tenruslGatePrint, tenruslGateResult } from './check-filesize.mjs';
const TENRUSL_MAX_SCAN_BYTES = 128 * 1024 * 1024;
const TENRUSL_SKIP_ROOTS = new Set(['.git', 'node_modules', '.staging', '.tmp', '.wrangler', '.vercel', '.netlify', '.deno', '.cache', 'coverage', 'test-results', 'playwright-report', '.vitest', '.idea', '.vscode', 'dist']);
const TENRUSL_ARTIFACT_ROOTS = ['dist', '.staging/worker-public', '.staging/pages-public', '.staging/netlify-public', '.staging/distribution-origin', '.vercel/output', '.wrangler/dry-run', '.netlify/edge-functions'];
const TENRUSL_SECRET_NAMES = /^(?:\.env(?:\..*)?|\.dev\.vars(?:\..*)?|\.npmrc|\.netrc|_netrc|id_(?:rsa|dsa|ecdsa|ed25519)|credentials(?:\.json)?|service[-_]account(?:\.json)?|.*\.(?:pem|key|p12|pfx|jks|keystore|kdbx))$/i;
const TENRUSL_EXAMPLE_NAMES = new Set(['.env.example', '.dev.vars.example']);
const TENRUSL_SECRET_PATTERNS = [
  ['private-key', /-----BEGIN (?:[A-Z0-9]+ )?PRIVATE KEY-----/g],
  ['aws-key', /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g],
  ['github-token', /\b(?:gh[pousr]_[A-Za-z0-9]{30,255}|github_pat_[A-Za-z0-9_]{30,255})\b/g],
  ['gitlab-token', /\bglpat-[A-Za-z0-9_-]{20,255}\b/g],
  ['slack-token', /\bxox[baprs]-[A-Za-z0-9-]{10,255}\b/g],
  ['api-token', /\b(?:sk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{32,255}|AIza[A-Za-z0-9_-]{35}|npm_[A-Za-z0-9]{36,255}|hf_[A-Za-z0-9]{30,255}|sk_live_[A-Za-z0-9]{16,255})\b/g],
  ['jwt', /\beyJ[A-Za-z0-9_-]{8,2048}\.eyJ[A-Za-z0-9_-]{8,2048}\.[A-Za-z0-9_-]{12,2048}\b/g],
  ['bearer-token', /\bBearer[ \t]+[A-Za-z0-9._~+/-]{20,512}={0,2}(?![A-Za-z0-9._~+/-])/gi],
  ['credential-uri', /\b(?:https?|postgres(?:ql)?|mysql|mongodb(?:\+srv)?|rediss?|amqps?):\/\/[^\s/@:]{1,256}:[^\s/@]{1,512}@/gi],
];
const TENRUSL_ASSIGNMENT = /(?:^|[^A-Za-z0-9_$])(?:["']?)(?:[A-Za-z0-9]+[_-])*(?:tenrusl)?(?:password|passwd|api[_-]?key|access[_-]?token|auth[_-]?token|secret[_-]?key|client[_-]?secret|private[_-]?key|token|secret|authorization)(?:["']?)[ \t]*[:=][ \t]*(["'`])([^\r\n]{1,1024}?)\1/gi;
const TENRUSL_ENV_ASSIGNMENT = /^[ \t]*(?:export[ \t]+)?[A-Z0-9_]*(?:PASSWORD|PASSWD|SECRET|TOKEN|API_KEY|PRIVATE_KEY|CLIENT_SECRET)[ \t]*=[ \t]*([^\r\n#]+?)[ \t]*$/gmi;
// Narrow exact documentation placeholders, not broad substring/entropy exclusions.
const TENRUSL_PLACEHOLDERS = new Set(['', 'none', 'null', 'undefined', 'false', 'true', 'example', 'placeholder', 'changeme', 'change-me', 'your-api-key', 'your-token', 'your-secret', 'your-password', 'your_api_key', 'your_token', 'your_secret', 'your_password', '<token>', '<secret>', '<password>', '<api-key>', '<your-token>', '<your-api-key>', '[redacted]']);
function tenruslIsPlaceholder(tenruslValue) { return TENRUSL_PLACEHOLDERS.has(tenruslValue.trim().toLowerCase()) || /^\$\{[A-Z][A-Z0-9_]*\}$/.test(tenruslValue.trim()); }
function tenruslCredentialRules(tenruslText, tenruslExamples = false) {
  const tenruslRules = new Set();
  for (const [tenruslRule, tenruslPattern] of TENRUSL_SECRET_PATTERNS) { tenruslPattern.lastIndex = 0; if (tenruslPattern.test(tenruslText)) tenruslRules.add(tenruslRule); }
  for (const tenruslMatch of tenruslText.matchAll(TENRUSL_ASSIGNMENT)) if (!(tenruslExamples && tenruslIsPlaceholder(tenruslMatch[2])) && !/^\$\{[A-Z][A-Z0-9_]*\}$/.test(tenruslMatch[2])) tenruslRules.add('hardcoded-credential');
  for (const tenruslMatch of tenruslText.matchAll(TENRUSL_ENV_ASSIGNMENT)) if (!(tenruslExamples && tenruslIsPlaceholder(tenruslMatch[1].replace(/^["']|["']$/g, ''))) && !/^\$\{[A-Z][A-Z0-9_]*\}$/.test(tenruslMatch[1].trim())) tenruslRules.add('environment-credential');
  return [...tenruslRules];
}
function tenruslKnownBinary(tenruslName, tenruslBytes) {
  const tenruslExtension = tenruslPath.extname(tenruslName).toLowerCase();
  const tenruslHex = tenruslBytes.subarray(0, 16).toString('hex');
  // Scan recognized binary assets for ASCII credential patterns before skipping UTF-8 decoding.
  if (tenruslExtension === '.png') return tenruslHex.startsWith('89504e470d0a1a0a');
  if (['.jpg', '.jpeg'].includes(tenruslExtension)) return tenruslHex.startsWith('ffd8ff');
  if (tenruslExtension === '.gif') return /^(474946383761|474946383961)/.test(tenruslHex);
  if (tenruslExtension === '.webp') return tenruslHex.startsWith('52494646') && tenruslBytes.subarray(8, 12).toString() === 'WEBP';
  if (tenruslExtension === '.ico') return tenruslHex.startsWith('00000100');
  if (tenruslExtension === '.woff') return tenruslHex.startsWith('774f4646');
  if (tenruslExtension === '.woff2') return tenruslHex.startsWith('774f4632');
  return false;
}
function tenruslTracked(tenruslRoot) {
  if (!tenruslFs.existsSync(tenruslPath.join(tenruslRoot, '.git'))) return null;
  const tenruslResult = tenruslSpawnSync('git', ['ls-files', '-z'], { cwd: tenruslRoot, encoding: 'utf8', timeout: 30000, maxBuffer: 32 * 1024 * 1024, windowsHide: true });
  if (tenruslResult.status !== 0 || tenruslResult.error) throw new Error('git inventory unavailable');
  return new Set(tenruslResult.stdout.split('\0').filter(Boolean));
}
export function tenruslCheckSecrets(tenruslRoot = TENRUSL_GATE_ROOT, { strict = false, sourceOnly = false } = {}) {
  // A source-only scan is always strict, even when called directly.
  strict = strict || sourceOnly;
  const tenruslResults = [], tenruslFindings = [];
  let tenruslScanned = 0, tenruslBinary = 0, tenruslLocal = 0, tenruslTotalBytes = 0;
  let tenruslTrackedFiles;
  try { tenruslTrackedFiles = strict ? null : tenruslTracked(tenruslRoot); }
  catch { return [tenruslGateResult('secret scan', 'BLOCKED', 'git tracked-file inventory unavailable')]; }
  // Do not scan Git history, dependency trees or arbitrary caches. Tracked paths
  // in excluded directories are still audited explicitly.
  const tenruslVisited = new Set();
  function tenruslVisit(tenruslRelative, tenruslArtifact = false, tenruslFromIndex = false) {
    if (tenruslVisited.has(tenruslRelative)) return;
    tenruslVisited.add(tenruslRelative);
    const tenruslName = tenruslPath.posix.basename(tenruslRelative);
    const tenruslSafeLabel = `path-sha256:${createHash('sha256').update(tenruslRelative).digest('hex').slice(0, 16)}`;
    const tenruslFinding = tenruslRule => tenruslFindings.push({ path: tenruslSafeLabel, rule: tenruslRule });
    if (sourceOnly && (tenruslRelative.startsWith('public/') || tenruslRelative === 'src/core/frontend-inventory.ts' || /\.(?:bak|backup|old|orig|zip|7z|rar|tar|gz|tgz|xz|bz2|sqlite|sqlite3|db|dump|sql)$/i.test(tenruslName) || tenruslName.endsWith('~'))) { tenruslFinding('forbidden-source-artifact'); return; }
    if (strict && tenruslRelative.split('/').some(part => TENRUSL_SKIP_ROOTS.has(part))) { tenruslFinding('forbidden-artifact-directory'); return; }
    if (TENRUSL_SECRET_NAMES.test(tenruslName) && !TENRUSL_EXAMPLE_NAMES.has(tenruslName)) {
      // Only local root env files proven ignored by Git may be skipped. All
      // release credentials, tracked env files and ambiguous snapshots fail.
      if (!strict && !tenruslArtifact && !tenruslRelative.includes('/') && /^\.(?:env|dev\.vars)(?:\.|$)/.test(tenruslName) && tenruslTrackedFiles && !tenruslTrackedFiles.has(tenruslRelative)) {
        const tenruslIgnored = tenruslSpawnSync('git', ['check-ignore', '--', tenruslRelative], { cwd: tenruslRoot, timeout: 10000, windowsHide: true });
        if (tenruslIgnored.status === 0) { tenruslLocal++; return; }
      }
      tenruslFinding('sensitive-file'); return;
    }
    try {
      // Missing index-only paths are usually unstaged deletions after a migration.
      // Do not skip them: require an explicit Git index update or restoration.
      // tenruslGatePath still rejects symlinks, traversal and non-directory ancestors.
      const tenruslFile = tenruslGatePath(tenruslRoot, tenruslRelative, tenruslFromIndex);
      if (tenruslFile === null) {
        tenruslFinding('tracked-file-missing: review and stage intended deletion or restore file');
        return;
      }
      const tenruslStat = tenruslFs.lstatSync(tenruslFile);
      if (!tenruslStat.isFile() || tenruslStat.nlink !== 1 || tenruslStat.size > TENRUSL_MAX_SCAN_BYTES) { tenruslFinding('unsafe-or-oversized-file'); return; }
      tenruslTotalBytes += tenruslStat.size;
      if (tenruslTotalBytes > 1024 * 1024 * 1024) { tenruslFinding('scan-byte-budget-exceeded'); return; }
      const tenruslBytes = tenruslFs.readFileSync(tenruslFile);
      if (tenruslKnownBinary(tenruslName, tenruslBytes)) { tenruslBinary++; for (const rule of tenruslCredentialRules(tenruslBytes.toString('latin1'))) tenruslFinding(rule); return; }
      // Unknown binary/invalid UTF-8 is not silently skipped; a reviewer must
      // explicitly decide whether it belongs to the release.
      let tenruslText;
      try { tenruslText = new TextDecoder('utf-8', { fatal: true }).decode(tenruslBytes); }
      catch { tenruslFinding('unknown-binary-or-invalid-utf8'); return; }
      if (/\x00/.test(tenruslText)) { tenruslFinding('unknown-binary'); return; }
      tenruslScanned++;
      for (const tenruslRule of tenruslCredentialRules(tenruslText, TENRUSL_EXAMPLE_NAMES.has(tenruslName) || tenruslName.endsWith('.md'))) tenruslFinding(tenruslRule);
    } catch { tenruslFinding('unreadable-or-unsafe-file'); }
  }
  try {
    for (const tenruslEntry of tenruslGateInventory(tenruslRoot, (tenruslRelative, tenruslEntry) => !strict && tenruslEntry.isDirectory() && ((!tenruslRelative.includes('/') && TENRUSL_SKIP_ROOTS.has(tenruslRelative)) || tenruslRelative === 'tests/browser/__pycache__'))) tenruslVisit(tenruslEntry.path, tenruslEntry.path.startsWith('public/'));
    if (tenruslTrackedFiles) for (const tenruslFile of tenruslTrackedFiles) if (!tenruslVisited.has(tenruslFile)) tenruslVisit(tenruslFile, tenruslFile.startsWith('public/'), true);
    for (const tenruslArtifact of strict ? [] : TENRUSL_ARTIFACT_ROOTS) {
      const tenruslPathname = tenruslGatePath(tenruslRoot, tenruslArtifact, true);
      if (tenruslPathname) for (const tenruslEntry of tenruslGateInventory(tenruslPathname)) tenruslVisit(`${tenruslArtifact}/${tenruslEntry.path}`, true);
    }
  } catch { tenruslResults.push(tenruslGateResult('secret inventory', 'FAIL', 'inventory incomplete or unsafe')); }
  // Cap output, but never change failure status or print a matching value.
  const missing = tenruslFindings.filter(item => item.rule.startsWith('tracked-file-missing:'));
  const credentials = tenruslFindings.filter(item => !item.rule.startsWith('tracked-file-missing:'));
  // A stale Git index is an integrity failure, not evidence of thousands of leaked credentials.
  // Keep FAIL, never auto-stage or ignore the missing tracked files.
  if (missing.length) tenruslResults.push(tenruslGateResult('Git tracked inventory', 'FAIL', `${missing.length} missing tracked paths; review git diff --name-status --diff-filter=D, then stage intended deletions with git add -u or restore unintended deletions`));
  for (const tenruslFinding of [...credentials, ...missing.slice(0, 5)].slice(0, 100)) tenruslResults.push(tenruslGateResult('secret finding', 'FAIL', `${tenruslFinding.path}: ${tenruslFinding.rule}`));
  tenruslResults.push(tenruslGateResult('secret scan', tenruslFindings.length || tenruslResults.some(result => result.status !== 'PASS') ? 'FAIL' : 'PASS', `${tenruslScanned} text files, ${tenruslBinary} recognized binary skips, ${tenruslLocal} ignored local env files, ${tenruslFindings.length} findings (${missing.length} missing tracked paths; ${credentials.length} other findings; output capped)`));
  return tenruslResults;
}
/** Negative tests exercise strict candidate scanning without real credentials. */
export function tenruslSecretSelfTest() {
  const root = tenruslFs.mkdtempSync(tenruslPath.join(tmpdir(), 'secret-scan-'));
  const pass = () => tenruslCheckSecrets(root, { strict: true }).every(row => row.status === 'PASS');
  const file = (name, body) => { const target = tenruslPath.join(root, name); tenruslFs.mkdirSync(tenruslPath.dirname(target), { recursive: true }); tenruslFs.writeFileSync(target, body); };
  try {
    file('safe.txt', 'ordinary public content'); assert.equal(pass(), true);
    const sourcePass = () => tenruslCheckSecrets(root, { strict: true, sourceOnly: true }).every(row => row.status === 'PASS');
    assert.equal(sourcePass(), true);
    for (const name of ['public/index.html', 'coverage/coverage-final.json', 'dist/server.js', 'src/core/frontend-inventory.ts', 'nested/config.bak', 'nested/archive.zip', 'nested/archive.tgz', 'nested/data.sqlite', 'nested/data.sqlite3']) {
      file(name, 'synthetic fixture'); assert.equal(sourcePass(), false); tenruslFs.rmSync(tenruslPath.join(root, name));
    }
    assert.equal(sourcePass(), true);
    for (const [name, body] of [['.env', 'PORT=3000'], ['nested/.dev.vars', 'PORT=3000'], ['.staging/hidden.txt', 'not a secret'], ['public/secret.txt', 'gh' + 'p_' + 'A'.repeat(36)]]) {
      file(name, body); const rows = tenruslCheckSecrets(root, { strict: true }); assert.equal(rows.some(row => row.status === 'FAIL'), true);
      assert.equal(JSON.stringify(rows).includes(body), false); assert.equal(sourcePass(), false); tenruslFs.rmSync(tenruslPath.join(root, name));
    }
    file('nested/.env.example', 'PORT=3000'); assert.equal(pass(), true);
    file('nested/.env.example', ['SERVICE', 'TOKEN'].join('_') + '=' + ['unapproved', 'value'].join('-')); assert.equal(pass(), false); tenruslFs.rmSync(tenruslPath.join(root, 'nested/.env.example'));
    file('safe.png', Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.from('gh' + 'p_' + 'B'.repeat(36))])); assert.equal(pass(), false); tenruslFs.rmSync(tenruslPath.join(root, 'safe.png'));
    if (process.platform !== 'win32') {
      tenruslFs.symlinkSync('safe.txt', tenruslPath.join(root, 'linked.txt')); assert.equal(pass(), false); assert.equal(sourcePass(), false); tenruslFs.rmSync(tenruslPath.join(root, 'linked.txt'));
    }
    assert.equal(pass(), true);
    const git = (...args) => tenruslSpawnSync('git', args, { cwd: root, encoding: 'utf8', timeout: 10000, windowsHide: true });
    const init = git('init', '-q');
    if (init.error?.code === 'ENOENT') return [tenruslGateResult('secret negative tests', 'BLOCKED', 'Git executable required for tracked inventory regression')];
    assert.equal(init.status, 0, init.stderr);
    file('legacy.txt', 'ordinary tracked file'); assert.equal(git('add', '--', 'legacy.txt').status, 0);
    tenruslFs.rmSync(tenruslPath.join(root, 'legacy.txt'));
    assert.ok(tenruslCheckSecrets(root).some(row => row.name === 'Git tracked inventory' && row.status === 'FAIL'));
    assert.equal(git('add', '-u', '--', 'legacy.txt').status, 0);
    assert.ok(tenruslCheckSecrets(root).every(row => row.status === 'PASS'));
    file('new-credential.txt', 'gh' + 'p_' + 'C'.repeat(36));
    assert.ok(tenruslCheckSecrets(root).some(row => row.status === 'FAIL'));
    return [tenruslGateResult('secret negative tests', 'PASS', 'safe fixture, env, backup/archive/database, generated output, binary credential, unsafe path and Git deletion regression')];
  } finally { tenruslFs.rmSync(root, { recursive: true, force: true }); }
}
if (tenruslGateMain(import.meta.url)) {
  try { const args = tenruslGateArgs(['artifact'], ['self-test', 'source-only']); if (args.artifact && args['self-test'] || args['source-only'] && !args.artifact) throw Error('choose one mode; source-only requires artifact directory'); process.exitCode = tenruslGatePrint(args['self-test'] ? tenruslSecretSelfTest() : args.artifact ? tenruslCheckSecrets(tenruslPath.resolve(args.artifact), { strict: true, sourceOnly: Boolean(args['source-only']) }) : tenruslCheckSecrets()); }
  catch { console.error('TenRusl FAIL: secret scan incomplete'); process.exitCode = 1; }
}
