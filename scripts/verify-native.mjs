/** Operator-controlled verification. Never deploys, changes quotas or publishes data. */
import { spawnSync, spawn } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync, mkdirSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { tenruslLoad } from '../tests/performance/api-load.mjs';
import { performance } from 'node:perf_hooks';
import { setTimeout as sleep } from 'node:timers/promises';
import { TENRUSL_GATE_ROOT as root, tenruslGateArgs, tenruslGateMain, tenruslGateResult, tenruslGateVersion } from './check-filesize.mjs';
import { tenruslSmokeOrigin } from './validate-deployment.mts';
const result = tenruslGateResult;
function command(program, args, timeout = 120000, env = process.env) {
  return spawnSync(program, args, { cwd: root, encoding: 'utf8', timeout, maxBuffer: 8 * 1024 * 1024, windowsHide: true, env, shell: false });
}
function pinPrerequisite(version) {
  if (!process.env.TENRUSL_RELEASE_CHECKSUM_SHA256) return 'release checksum pin missing; prepare local candidate or provide reviewed pin';
  if (!existsSync(join(root, 'public', 'data', version, 'checksum.json'))) return 'release snapshot missing; prepare local candidate or restore reviewed artifact';
  return null;
}
function requirePin(version) {
  const pin = process.env.TENRUSL_RELEASE_CHECKSUM_SHA256;
  if (!/^[a-f0-9]{64}$/.test(pin ?? '') || createHash('sha256').update(readFileSync(join(root, 'public', 'data', version, 'checksum.json'))).digest('hex') !== pin) throw Error('missing or mismatched release pin');
  return pin;
}
function clearEvidence(name) { rmSync(join(root, '.staging', 'ci-evidence', name), { force: true }); }
function evidence(name, value) { const dir = join(root, '.staging', 'ci-evidence'); mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, name), JSON.stringify(value, null, 2) + '\n'); }
export async function tenruslNativeDocker(version) {
  const name = 'Docker native image/runtime contract'; clearEvidence('docker-native.json');
  const daemon = command('docker', ['info', '--format', '{{.ServerVersion}}'], 15000);
  if (daemon.error || daemon.status !== 0 || !daemon.stdout?.trim()) return result(name, 'BLOCKED', 'Docker daemon unavailable');
  const prerequisite = pinPrerequisite(version); if (prerequisite) return result(name, 'BLOCKED', prerequisite);
  const unique = 'tenrusl-verify-' + randomUUID(), tag = unique + ':local';
  let attempted = false;
  try {
    const pin = requirePin(version);
    const args = ['build', '--build-arg', `TENRUSL_DATA_VERSION=${version}`, '--build-arg', `TENRUSL_RELEASE_CHECKSUM_SHA256=${pin}`, '--tag', tag, '.'];
    if (process.env.TENRUSL_NODE_IMAGE) args.splice(1, 0, '--build-arg', `TENRUSL_NODE_IMAGE=${process.env.TENRUSL_NODE_IMAGE}`);
    if (command('docker', args, 900000).status !== 0) return result(name, 'FAIL', 'native image build failed; run Docker build separately for diagnostics');
    // Six HEAD/GET download checks alone consume 120 units. Keep enforcement
    // enabled but use a bounded 200-unit test profile on this disposable loopback container.
    attempted = true;
    if (command('docker', ['run', '--detach', '--name', unique, '--read-only', '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges', '-p', '127.0.0.1::3000', '-e', `TENRUSL_DATA_VERSION=${version}`, '-e', `TENRUSL_RELEASE_CHECKSUM_SHA256=${pin}`, '-e', 'TENRUSL_RATE_LIMIT_MAX_REQUESTS=200', tag]).status !== 0) return result(name, 'FAIL', 'native container start failed');
    const identity = command('docker', ['exec', unique, 'node', '-p', 'JSON.stringify({uid:process.getuid(),version:process.versions.node})'], 15000);
    if (identity.error || identity.status !== 0) return result(name, 'FAIL', 'container runtime identity unavailable');
    const actual = JSON.parse(identity.stdout); if (!Number.isInteger(actual.uid) || actual.uid <= 0 || !/^24\./.test(actual.version)) return result(name, 'FAIL', 'container must use non-root Node 24');
    const port = command('docker', ['port', unique, '3000/tcp']).stdout?.trim().match(/^127\.0\.0\.1:(\d+)$/)?.[1];
    if (!port) return result(name, 'FAIL', 'loopback port discovery failed');
    const origin = `http://127.0.0.1:${port}`;
    let ready = false;
    for (let i = 0; i < 60; i++) { try { const r = await fetch(origin + '/api/v1/health', { signal: AbortSignal.timeout(2000), redirect: 'error' }); await r.body?.cancel(); if (r.ok) { ready = true; break; } } catch { } await sleep(1000); }
    if (!ready) return result(name, 'FAIL', 'container readiness failed');
    const smoke = await tenruslSmokeOrigin(origin, root, version);
    const report = { version, pin, dockerVersion: daemon.stdout.trim(), runtimeIdentity: actual, scope: 'native Docker loopback; isolated 200-unit smoke budget, production defaults unchanged', smoke, status: smoke.status }; evidence('docker-native.json', report);
    return result(name, smoke.status, smoke.detail);
  } catch (error) { return result(name, 'FAIL', error.message); } finally {
    if (attempted) command('docker', ['rm', '-f', unique], 30000);
    command('docker', ['image', 'rm', tag], 30000);
  }
}
/** Native runtime uses an isolated loopback listener and reviewed release pin.
 * Test invalid production startup separately, then exercise the valid production transport.
 * A candidate pin in this isolated test is not release approval. */
export async function tenruslNativeRuntime(version, runtime) {
  const name = `${runtime === 'node' ? 'Node' : runtime === 'bun' ? 'Bun' : 'Deno'} native HTTP contract`;
  if (!['node', 'bun', 'deno'].includes(runtime)) return result(name, 'FAIL', 'unknown runtime');
  clearEvidence(`${runtime}-native.json`);
  if (runtime === 'node' && !/^24\./.test(process.versions.node)) return result(name, 'BLOCKED', 'Node 24.x required for native acceptance');
  const executable = runtime === 'node' ? process.execPath : runtime;
  const detected = command(executable, ['--version'], 15000);
  const runtimeVersion = detected.stdout?.split(/\r?\n/)[0]?.trim();
  if (detected.error || detected.status !== 0 || !runtimeVersion) return result(name, 'BLOCKED', 'runtime unavailable or version probe failed');
  const prerequisite = pinPrerequisite(version); if (prerequisite) return result(name, 'BLOCKED', prerequisite);
  if (runtime === 'node' && !existsSync(join(root, 'dist', 'adapters', 'node', 'index.js'))) return result(name, 'BLOCKED', 'compiled Node artifact missing; run npm run build');
  let child, exit, report;
  try {
    const pin = requirePin(version); const socket = createServer(); socket.listen(0, '127.0.0.1'); await once(socket, 'listening'); const port = socket.address().port; await new Promise(resolve => socket.close(resolve));
    // Use a bounded loopback-only budget; never change provider/production quotas.
    // Avoid importing unrelated TENRUSL settings from the operator shell.
    const env = { ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^TENRUSL_/i.test(key))), NODE_ENV: 'production', PORT: String(port), HOST: '127.0.0.1', TENRUSL_DATA_VERSION: version, TENRUSL_RELEASE_CHECKSUM_SHA256: pin, TENRUSL_PUBLIC_DIR: './public', TENRUSL_DATA_DIR: `./public/data/${version}`, TENRUSL_RATE_LIMIT_ENABLED: 'true', TENRUSL_RATE_LIMIT_MAX_REQUESTS: '500' };
    const allowed = JSON.parse(readFileSync(join(root, 'deno.json'), 'utf8')).tasks.start.match(/--allow-env=([^ ]+)/)?.[1];
    if (runtime === 'deno' && !allowed) throw Error('Deno environment allowlist unavailable');
    const args = runtime === 'node' ? ['dist/adapters/node/index.js'] : runtime === 'bun' ? ['run', 'adapters/bun/index.ts'] : ['run', '--no-prompt', '--allow-read=./public', `--allow-net=127.0.0.1:${port}`, `--allow-env=${allowed}`, 'adapters/deno/index.ts'];
    const rejected = [];
    for (const badPin of ['', (pin[0] === '0' ? '1' : '0') + pin.slice(1)]) {
      const probe = command(executable, args, 15000, { ...env, TENRUSL_RELEASE_CHECKSUM_SHA256: badPin });
      // A timeout, signal or executable error is NOT a successful fail-closed probe.
      if (probe.error || probe.signal || !Number.isInteger(probe.status) || probe.status === 0) throw Error('production startup did not reject missing/mismatched pin cleanly');
      rejected.push(badPin ? 'mismatched-pin' : 'missing-pin');
    }
    child = spawn(executable, args, { cwd: root, env, stdio: 'ignore', windowsHide: true });
    exit = new Promise(resolve => { child.once('exit', (code, signal) => resolve({ code, signal })); child.once('error', () => resolve({ error: true })); });
    let failed = false; child.on('error', () => { failed = true; });
    const origin = `http://127.0.0.1:${port}`; let ready = false;
    for (let i = 0; i < 30 && !failed && child.exitCode === null && child.signalCode === null; i++) { try { const res = await fetch(origin + '/api/v1/health', { signal: AbortSignal.timeout(2000), redirect: 'error' }); await res.body?.cancel(); if (res.ok) { ready = true; break; } } catch { } await sleep(500); }
    if (!ready) throw Error('native runtime not ready');
    const smoke = await tenruslSmokeOrigin(origin, root, version);
    const benchmark = smoke.status === 'PASS' && runtime === 'node' ? await tenruslLoad({ version, origin, requests: 8, concurrency: 2, downloads: true }) : null;
    const status = smoke.status === 'PASS' && runtime === 'node' && benchmark?.status !== 'PASS' ? 'FAIL' : smoke.status;
    report = { version, pin, runtimeVersion, scope: 'native production-mode loopback; isolated 500-unit budget; candidate pin is not approval', status, negativeStartup: rejected, smoke, benchmark };
  } catch (error) { report = { version, status: 'FAIL', detail: error instanceof Error ? error.message : 'native runtime verification incomplete' }; }
  finally {
    if (child) {
      // Capture termination even when the child exited before the cleanup phase.
      const premature = child.exitCode !== null || child.signalCode !== null;
      if (!premature) child.kill('SIGTERM');
      let outcome = await Promise.race([exit, sleep(12000, undefined, { ref: false }).then(() => null)]);
      let forced = false;
      if (!outcome) { forced = true; child.kill('SIGKILL'); outcome = await Promise.race([exit, sleep(3000, undefined, { ref: false }).then(() => null)]); }
      const clean = !!outcome && !outcome.error && !forced && !premature && (outcome.code === 0 || (process.platform === 'win32' && outcome.signal === 'SIGTERM'));
      if (report) { report.shutdown = { clean, forced, premature, outcome, platform: process.platform }; if (!clean) report.status = 'FAIL'; }
    }
  }
  evidence(`${runtime}-native.json`, report);
  return result(name, report.status, report.status === 'PASS' ? report.smoke.detail + '; negative startup and shutdown verified' : report.detail ?? 'smoke, benchmark or clean shutdown failed; inspect scoped evidence');
}
const PREVIEW_TARGETS = new Set(['cloudflare-worker', 'cloudflare-pages', 'vercel', 'netlify', 'railway', 'render', 'fly', 'koyeb', 'vps']);
/** Operator-provided preview/staging URL; no deploy, no provider identity inference. */
export async function tenruslNativePreview(version, target, origin, authorized) {
  const name = 'Explicit provider preview HTTP contract';
  if (!PREVIEW_TARGETS.has(target)) return result(name, 'FAIL', 'select a supported preview target');
  clearEvidence(`${target}-preview.json`);
  if (!origin || !authorized) return result(name, 'BLOCKED', 'provide --preview-origin and --authorize-preview for an authorized staging/preview');
  const prerequisite = pinPrerequisite(version); if (prerequisite) return result(name, 'BLOCKED', prerequisite);
  try {
    const url = new URL(origin);
    if (url.protocol !== 'https:' || url.origin !== origin || url.username || url.password) throw Error('bare HTTPS preview origin required');
    const pin = requirePin(version);
    const smoke = await tenruslSmokeOrigin(origin, root, version);
    evidence(`${target}-preview.json`, { target, origin: url.origin, version, pin, status: smoke.status, checkedAt: new Date().toISOString(), scope: 'operator-labelled HTTPS HTTP preview; not provider build/native runtime identity, not production approval', smoke });
    return result(name, smoke.status, `${target}: ${smoke.detail}`);
  } catch { return result(name, 'FAIL', 'preview origin or pinned release prerequisite failed'); }
}
/** Shared bounded load benchmark for the staging contract, no independent algorithm. */
export async function tenruslStagingBenchmark(version, origin, authorized) {
  const name = 'Staging API benchmark and transfer integrity'; clearEvidence('benchmark-native.json');
  if (!origin || !authorized) return result(name, 'BLOCKED', 'explicit authorized staging origin required');
  try { const report = await tenruslLoad({ version, origin, authorized, downloads: true }); evidence('benchmark-native.json', report); return result(name, report.status, 'bounded warm list/detail, search, and three complete SHA-256 transfers'); } catch { return result(name, 'FAIL', 'benchmark contract incomplete'); }
}
/** An explicitly authorized, bounded staging test. No search/download amplification,
 * no retries, no spoofed client IP, no rate-limit bypass. */
export async function tenruslSustainedLoad(version, origin, authorized = false) {
  const name = 'Sustained production load/stress'; clearEvidence('load-native.json');
  if (!origin || !authorized) return result(name, 'BLOCKED', 'explicit --load-origin and --authorize-load required; use a controlled staging target');
  let url, pin;
  try { url = new URL(origin); if (url.protocol !== 'https:' || url.origin !== origin || url.username || url.password) throw Error('bare HTTPS origin required'); pin = requirePin(version); } catch (error) { return result(name, 'FAIL', error.message); }
  const maxRps = Number(process.env.TENRUSL_LOAD_RPS ?? '1'), seconds = Number(process.env.TENRUSL_LOAD_SECONDS ?? '60'), p95Limit = Number(process.env.TENRUSL_LOAD_P95_MS ?? '500');
  if (!Number.isInteger(maxRps) || maxRps < 1 || maxRps > 20 || !Number.isInteger(seconds) || seconds < 30 || seconds > 300 || !Number.isFinite(p95Limit) || p95Limit < 1 || p95Limit > 10000) return result(name, 'FAIL', 'invalid bounded load profile (1–20 rps, 30–300 seconds)');
  try {
    const meta = await fetch(url.origin + '/api/v1/meta', { redirect: 'error', signal: AbortSignal.timeout(5000) }); const payload = await meta.json();
    const local = JSON.parse(readFileSync(join(root, 'public', 'data', version, 'meta.json'), 'utf8'));
    if (!meta.ok || payload.success !== true || payload.data?.version !== version || Object.keys(local.stats).some(key => payload.data?.stats?.[key] !== local.stats[key])) throw Error('target version/statistics mismatch');
    const paths = ['/api/v1/provinsi/6201', '/api/v1/provinsi', '/api/v1/kabupaten?provinsi_id=6201'];
    const phases = [];
    for (const [label, rps] of [['baseline', Math.max(1, Math.floor(maxRps / 2))], ['target', maxRps]]) {
      const times = []; let errors = 0, rateLimited = 0; const start = performance.now(), total = rps * seconds;
      // Pace requests against wall clock, with at most rps in flight. Abort on overload.
      for (let tick = 0; tick < seconds; tick++) {
        const tickStart = performance.now();
        await Promise.all(Array.from({ length: rps }, async (_, i) => {
          await sleep(i * 1000 / rps); const began = performance.now();
          try { const r = await fetch(url.origin + paths[(tick * rps + i) % paths.length], { redirect: 'error', signal: AbortSignal.timeout(5000) }); if (r.status === 429) rateLimited++; const body = await r.json(); if (r.status !== 200 || body.success !== true) errors++; } catch { errors++; } finally { times.push(performance.now() - began); }
        }));
        if (rateLimited || errors > Math.max(3, times.length * .05)) break;
        await sleep(Math.max(0, 1000 - (performance.now() - tickStart)));
      }
      times.sort((a, b) => a - b); const percentile = p => times[Math.ceil(times.length * p) - 1] ?? null;
      const elapsed = (performance.now() - start) / 1000;
      phases.push({ label, rps, seconds, planned: total, completed: times.length, errors, rateLimited, p50_ms: percentile(.5), p95_ms: percentile(.95), p99_ms: percentile(.99), achieved_rps: times.length / elapsed });
      if (errors || times.length !== total || percentile(.95) > p95Limit || times.length / elapsed < rps * .9) break;
    }
    const pass = phases.length === 2 && phases.every(p => p.completed === p.planned && p.errors === 0 && p.p95_ms <= p95Limit && p.achieved_rps >= p.rps * .9);
    evidence('load-native.json', { version, pin, origin: url.origin, profile: { maxRps, seconds, p95Limit }, phases, scope: 'bounded operator-authorized HTTPS load; not maximum capacity or DDoS test', status: pass ? 'PASS' : 'FAIL' });
    return result(name, pass ? 'PASS' : 'FAIL', `bounded HTTPS profile ${maxRps} rps, ${seconds}s per phase; see load-native.json; no claim beyond profile`);
  } catch (error) { return result(name, 'FAIL', error.message); }
}
/** Query GitHub directly: a local JSON or a self-reported run is never accepted. */
export async function tenruslHostedRun(runId, commit) {
  const name = 'CI/CD hosted run'; clearEvidence('hosted-run.json');
  if (!runId || !commit) return result(name, 'BLOCKED', 'provide --ci-run and --ci-commit for the exact reviewed commit');
  if (!/^\d{1,20}$/.test(runId) || ! /^[a-f0-9]{40}$/.test(commit)) return result(name, 'FAIL', 'invalid run ID or commit SHA');
  try {
    const repo = 'kakrusliandika/TenRusl-API-Wilayah-Indonesia';
    const git = command('git', ['rev-parse', 'HEAD'], 10000); const dirty = command('git', ['status', '--porcelain', '--untracked-files=normal', '--', '.', ':(exclude)public/data/**'], 10000);
    if (git.status !== 0 || git.stdout.trim() !== commit || dirty.status !== 0 || dirty.stdout.trim()) return result(name, 'BLOCKED', 'clean local checkout of the reviewed commit required');
    const headers = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(process.env.GITHUB_TOKEN ? { Authorization: ['Bearer', process.env.GITHUB_TOKEN].join(' ') } : {}) };
    const api = await fetch(`https://api.github.com/repos/${repo}/actions/runs/${runId}`, { headers, redirect: 'error', signal: AbortSignal.timeout(15000) });
    if (!api.ok) return result(name, 'BLOCKED', `GitHub API returned ${api.status}`);
    const run = await api.json();
    if (run.head_sha !== commit || run.head_repository?.full_name?.toLowerCase() !== repo.toLowerCase() || run.path?.split('@')[0] !== '.github/workflows/ci.yml' || run.head_branch !== 'main' || !['push', 'workflow_dispatch'].includes(run.event) || run.status !== 'completed' || run.conclusion !== 'success') return result(name, 'FAIL', 'run repository, workflow, branch, commit or successful conclusion mismatch');
    const jobsResponse = await fetch(`https://api.github.com/repos/${repo}/actions/runs/${runId}/attempts/${run.run_attempt}/jobs?per_page=100`, { headers, redirect: 'error', signal: AbortSignal.timeout(15000) });
    if (!jobsResponse.ok) return result(name, 'BLOCKED', `GitHub jobs API returned ${jobsResponse.status}`);
    const jobs = (await jobsResponse.json()).jobs;
    const required = ['Strict clean dependency installation', 'Browser tooling (test only)', 'Compile and assemble private candidate', 'Candidate gate (native regression, coverage and Docker)', 'Verify candidate evidence identity', 'Upload candidate evidence'];
    if (!Array.isArray(jobs) || !jobs.some(job => job.name === 'candidate' && job.conclusion === 'success' && required.every(name => job.steps?.some(step => step.name === name && step.conclusion === 'success')))) return result(name, 'FAIL', 'required candidate job steps not verified');
    evidence('hosted-run.json', { id: run.id, head_sha: commit, run_attempt: run.run_attempt, conclusion: run.conclusion, html_url: run.html_url });
    return result(name, 'PASS', `GitHub verified successful candidate workflow run ${runId} for ${commit}; not release approval`);
  } catch { return result(name, 'BLOCKED', 'GitHub API unavailable'); }
}
if (tenruslGateMain(import.meta.url)) {
  try {
    const args = tenruslGateArgs(['version', 'load-origin', 'ci-run', 'ci-commit', 'preview-target', 'preview-origin'], ['docker', 'node', 'bun', 'deno', 'authorize-load', 'benchmark', 'authorize-preview']);
    const version = tenruslGateVersion(root, args.version); const reports = [];
    if (args.docker) reports.push(await tenruslNativeDocker(version));
    for (const runtime of ['node', 'bun', 'deno']) if (args[runtime]) reports.push(await tenruslNativeRuntime(version, runtime));
    if (args['preview-target'] || args['preview-origin'] || args['authorize-preview']) reports.push(await tenruslNativePreview(version, args['preview-target'], args['preview-origin'], args['authorize-preview']));
    if (args.benchmark) reports.push(await tenruslStagingBenchmark(version, args['load-origin'], args['authorize-load']));
    if (!args.benchmark && (args['load-origin'] || args['authorize-load'])) reports.push(await tenruslSustainedLoad(version, args['load-origin'], args['authorize-load']));
    if (args['ci-run'] || args['ci-commit']) reports.push(await tenruslHostedRun(args['ci-run'], args['ci-commit']));
    if (!reports.length) throw Error('select --node/--bun/--deno/--docker, --preview-target with --preview-origin and --authorize-preview, --load-origin with --authorize-load, or --ci-run with --ci-commit');
    for (const report of reports) console.log(`${report.status}: ${report.name} — ${report.detail}`);
    process.exitCode = reports.some(r => r.status === 'FAIL') ? 1 : reports.some(r => r.status === 'BLOCKED') ? 2 : 0;
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
