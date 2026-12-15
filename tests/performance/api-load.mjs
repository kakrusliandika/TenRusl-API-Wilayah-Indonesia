/** Bounded, operator-authorized benchmark. No automatic deployment or quota bypass. */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { dirname } from 'node:path';
import { performance, monitorEventLoopDelay } from 'node:perf_hooks';
import { cpus, platform, arch } from 'node:os';
import { setTimeout as sleep } from 'node:timers/promises';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { TENRUSL_GATE_ROOT as root, tenruslGateArgs, tenruslGateVersion, tenruslGatePath, tenruslGateMain } from '../../scripts/check-filesize.mjs';
const assert = (condition, message) => { if (!condition) throw Error(message); };
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const digest = hex => 'sha-256=:' + Buffer.from(hex, 'hex').toString('base64') + ':';
const percentile = (values, p) => values.length ? values[Math.ceil(values.length * p) - 1] : null;
const failureKind = error => error?.name === 'TimeoutError' ? 'timeout' : error?.name === 'AbortError' ? 'cancelled' : error?.code ?? 'transport_or_contract';
function checkStatus(response, status) { if (response.status !== status) { void response.body?.cancel().catch(() => { }); throw Object.assign(Error('HTTP status mismatch'), { code: `http_${response.status}` }); } }
async function readBounded(response, max, hashOnly = false) {
  const reader = response.body?.getReader(); assert(reader, 'missing response body'); let bytes = 0; const hash = createHash('sha256'), chunks = [];
  try { for (; ;) { const { done, value } = await reader.read(); if (done) break; bytes += value.byteLength; assert(bytes <= max, 'response exceeds byte budget'); hash.update(value); if (!hashOnly) chunks.push(value); } return { bytes, sha256: hash.digest('hex'), body: hashOnly ? null : JSON.parse(Buffer.concat(chunks).toString('utf8')) }; }
  finally { await reader.cancel().catch(() => { }); reader.releaseLock(); }
}
async function checkHead(response, version, expected) {
  checkStatus(response, 200); assert(response.headers.get('x-tenrusl-data-version') === version, 'HEAD version mismatch'); assert(response.headers.get('repr-digest') === digest(expected) && !response.headers.has('content-digest') && response.headers.get('etag'), 'HEAD digest/ETag contract'); assert((await response.arrayBuffer()).byteLength === 0, 'HEAD body present');
  return { etag: response.headers.get('etag'), bytes: response.headers.get('content-length') };
}
/** Independent fault checks against a disposable loopback server; never inject faults into a live provider. */
export async function tenruslLoadSelfTest() {
  const server = createServer((req, res) => { if (req.url === '/unavailable') { res.writeHead(503); res.end('unavailable'); } else if (req.url === '/partial') { res.writeHead(200, { 'content-length': 100 }); res.flushHeaders(); res.write('short'); setTimeout(() => res.destroy(), 30); } else if (req.url === '/oversize') { res.end('12345'); } else if (req.url === '/timeout') {/* deliberately wait for client timeout */ } else if (req.url === '/abort') { res.writeHead(200); res.flushHeaders(); res.write('partial'); } else { res.end('ok'); } });
  const cases = []; try {
    server.listen(0, '127.0.0.1'); await once(server, 'listening'); const origin = `http://127.0.0.1:${server.address().port}`;
    const rejects = async (name, work, match) => { let caught; try { await work(); } catch (error) { caught = error; } assert(caught && match(caught), `fault not rejected: ${name}`); cases.push(name); };
    await rejects('origin-503', async () => checkStatus(await fetch(origin + '/unavailable', { redirect: 'error' }), 200), e => e.code === 'http_503');
    await rejects('partial-stream', async () => readBounded(await fetch(origin + '/partial', { signal: AbortSignal.timeout(2000) }), 1000, true), e => e.name === 'TypeError');
    await rejects('oversize', async () => readBounded(await fetch(origin + '/oversize'), 4, true), e => /byte budget/.test(e.message));
    await rejects('timeout', async () => fetch(origin + '/timeout', { signal: AbortSignal.timeout(100) }), e => e.name === 'TimeoutError');
    await rejects('abort-body', async () => { const controller = new AbortController(); const response = await fetch(origin + '/abort', { signal: controller.signal }); controller.abort(); return readBounded(response, 1000, true); }, e => e.name === 'AbortError');
    const result = await readBounded(await fetch(origin + '/ok'), 10, true); assert(result.sha256 === sha('ok'), 'recovery failed'); cases.push('recovery');
    return { status: 'PASS', scope: 'disposable local fault harness (benchmark client, not provider fault injection)', cases };
  } finally { const closed = new Promise(resolve => server.close(resolve)); server.closeAllConnections(); await closed; }
}
export async function tenruslLoad({ origin = 'http://127.0.0.1:3000', version, authorized = false, requests = 12, concurrency = 4, downloads = false, p95Limit = 100, searchP95Limit = 500, headLimit = 2000, downloadLimit = 120000 } = {}) {
  const url = new URL(origin); const loopback = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname);
  assert(url.origin === origin && !url.username && !url.password && (loopback ? ['http:', 'https:'].includes(url.protocol) : url.protocol === 'https:' && authorized), 'bare loopback origin or explicitly authorized HTTPS staging origin required');
  assert(Number.isInteger(requests) && requests >= 4 && requests <= 60 && Number.isInteger(concurrency) && concurrency >= 1 && concurrency <= 8 && [p95Limit, searchP95Limit, headLimit].every(x => Number.isFinite(x) && x > 0 && x <= 10000) && Number.isFinite(downloadLimit) && downloadLimit > 0 && downloadLimit <= 120000, 'invalid bounded load parameters');
  version = tenruslGateVersion(root, version); const release = tenruslGatePath(root, `public/data/${version}`); const read = key => readFileSync(tenruslGatePath(release, key));
  const catalogBytes = read('checksum.json'), pin = sha(catalogBytes), catalog = JSON.parse(catalogBytes), meta = JSON.parse(read('meta.json'));
  if (!loopback || process.env.TENRUSL_RELEASE_CHECKSUM_SHA256) assert(process.env.TENRUSL_RELEASE_CHECKSUM_SHA256 === pin, 'approved local pin mismatch');
  const fetcher = (path, timeout = 10000, options = {}) => fetch(origin + path, { ...options, redirect: 'error', signal: AbortSignal.timeout(timeout) });
  const remote = await fetcher('/api/v1/meta'); checkStatus(remote, 200); const response = (await readBounded(remote, 2 * 1024 * 1024)).body; assert(remote.headers.get('x-tenrusl-data-version') === version && response.success === true && response.data.version === version && Object.keys(meta.stats).every(k => response.data.stats[k] === meta.stats[k]), 'remote dataset mismatch');
  if (!loopback || process.env.TENRUSL_RELEASE_CHECKSUM_SHA256) { const v = await fetcher('/api/v1/versions'); checkStatus(v, 200); const body = (await readBounded(v, 2 * 1024 * 1024)).body; assert(body.data?.versions?.some(x => x.version === version && x.checksum_sha256 === pin), 'remote pin mismatch'); }
  const province = JSON.parse(read('provinsi/index.json'))[0]; const paths = ['/api/v1/provinsi', '/api/v1/provinsi/' + province.id]; const stages = []; const cpu = process.cpuUsage(), rss = process.memoryUsage().rss;
  const loop = monitorEventLoopDelay({ resolution: 20 }); loop.enable(); let peakRss = rss; const sample = () => { peakRss = Math.max(peakRss, process.memoryUsage().rss); }; const sampler = setInterval(sample, 50); sampler.unref();
  const transfer = [];
  try {
    async function stage(name, list, count, parallel, limit) {
      const samples = []; let errors = 0, rateLimited = 0; const failures = {}; const start = performance.now();
      for (let offset = 0; offset < count; offset += parallel) {
        await Promise.all(Array.from({ length: Math.min(parallel, count - offset) }, async (_, i) => { const began = performance.now(); try { const res = await fetcher(list[(offset + i) % list.length]); if (res.status === 429) rateLimited++; checkStatus(res, 200); const b = (await readBounded(res, 2 * 1024 * 1024)).body; assert(res.headers.get('x-tenrusl-data-version') === version && b.success === true, 'HTTP contract failure'); } catch (error) { errors++; const kind = failureKind(error); failures[kind] = (failures[kind] ?? 0) + 1; } finally { samples.push(performance.now() - began); sample(); } }));
        if (errors || rateLimited) break; if (offset + parallel < count) await sleep(250); // deliberate burst spacing; no retries
      }
      samples.sort((a, b) => a - b); const p95 = percentile(samples, .95); const elapsed = performance.now() - start; const status = errors === 0 && samples.length === count && p95 <= limit ? 'PASS' : 'FAIL'; stages.push({ name, planned: count, completed: samples.length, concurrency: parallel, errors, failures, rate_limited: rateLimited, error_rate: samples.length ? errors / samples.length : null, achieved_rps: samples.length * 1000 / Math.max(1, elapsed), p50_ms: percentile(samples, .5), p95_ms: p95, p99_ms: percentile(samples, .99), elapsed_ms: elapsed, limit_ms: limit, status }); return { status, operational: errors === 0 && rateLimited === 0 && samples.length === count };
    }
    // "First observed" is deliberately not called a process cold start. The caller owns that environment.
    let pass = true, operational = true;
    const runStage = async (...args) => {
      if (!operational) return;
      const outcome = await stage(...args);
      if (outcome.status !== 'PASS') pass = false;
      operational = outcome.operational;
    };
    await runStage('first-observed-detail', paths.slice(1), 1, 1, p95Limit);
    for (const n of [...new Set([1, Math.min(2, concurrency), concurrency])]) await runStage('warm-list-detail', paths, requests, n, p95Limit);
    const search = ['/api/v1/search?q=' + encodeURIComponent(province.nama) + '&limit=5&provinsi_id=' + province.id];
    await runStage('first-observed-search', search, 1, 1, searchP95Limit);
    await runStage('warm-search', search, 3, 1, searchP95Limit);
    // Latency-only misses remain FAIL but do not suppress other measurements.
    // HTTP/transport/integrity failures still stop the bounded run.
    if (operational && downloads) for (const [format, file] of [['json', 'download/all.min.json'], ['csv', 'download/all.csv'], ['ndjson', 'download/all.ndjson']]) {
      const path = '/api/v1/download/' + format, expected = catalog[file]; const item = { format, status: 'FAIL' }; transfer.push(item);
      try {
        const started = performance.now(), head = await fetcher(path, 120000, { method: 'HEAD' }); const h = await checkHead(head, version, expected); item.head_ms = performance.now() - started; const headWithinBudget = item.head_ms <= headLimit;
        const began = performance.now(), rssBefore = process.memoryUsage().rss, res = await fetcher(path, downloadLimit); checkStatus(res, 200); const headersMs = performance.now() - began; const result = await readBounded(res, 128 * 1024 * 1024, true); const ms = performance.now() - began;
        assert(res.headers.get('x-tenrusl-data-version') === version && result.sha256 === expected && res.headers.get('content-digest') === digest(expected) && res.headers.get('repr-digest') === digest(expected) && res.headers.get('etag') === h.etag, 'GET/HEAD integrity mismatch');
        if (h.bytes !== null) assert(Number(h.bytes) === result.bytes, 'HEAD size mismatch');
        assert(meta.distribution.some(x => x.path === file && x.bytes === result.bytes), 'download inventory size mismatch'); assert(ms <= downloadLimit, 'download latency budget exceeded');
        Object.assign(item, { bytes: result.bytes, sha256: result.sha256, ms, headers_ms: headersMs, bytes_per_second: result.bytes * 1000 / Math.max(1, ms), client_rss_before_bytes: rssBefore, client_rss_after_bytes: process.memoryUsage().rss, status: headWithinBudget ? 'PASS' : 'FAIL', ...(headWithinBudget ? {} : { error: 'head_latency_budget' }) }); if (!headWithinBudget) pass = false;
      } catch (error) { item.error = failureKind(error); pass = false; operational = false; break; }
    }
    sample(); const used = process.cpuUsage(cpu); return { schema: 2, status: pass ? 'PASS' : 'FAIL', version, pin, origin, scope: 'bounded client-side measurements; first-observed latency is not guaranteed cold start; CPU/RSS/loop delay are client only, not server resources', limits: { list_detail_p95_ms: p95Limit, search_p95_ms: searchP95Limit, head_ms: headLimit, download_ms: downloadLimit }, machine: { node: process.versions.node, platform: platform(), arch: arch(), cpu_count: cpus().length }, stages, downloads: { requested: downloads, results: transfer, ...(downloads && transfer.length < 3 ? { incomplete_reason: 'HTTP, transport or integrity failure; remaining transfers not run' } : {}) }, client: { rss_before_bytes: rss, rss_after_bytes: process.memoryUsage().rss, rss_sampled_peak_bytes: peakRss, event_loop_p99_ms: loop.count ? loop.percentile(99) / 1e6 : null, cpu_user_us: used.user, cpu_system_us: used.system } };
  } finally { clearInterval(sampler); loop.disable(); }
}
/** With no explicit origin, use a disposable loopback server over the existing
 * local snapshot. Never start a public server or approve/publish a candidate. */
export async function tenruslLoadLocal(options = {}) {
  const version = tenruslGateVersion(root, options.version);
  const dataDir = tenruslGatePath(root, `public/data/${version}`, true);
  assert(dataDir, 'local candidate missing; run npm run data:prepare-candidate first');
  const pin = sha(readFileSync(tenruslGatePath(dataDir, 'checksum.json')));
  if (process.env.TENRUSL_RELEASE_CHECKSUM_SHA256) assert(process.env.TENRUSL_RELEASE_CHECKSUM_SHA256 === pin, 'configured release pin mismatch');
  const { tenruslCreateConfig } = await import('../../src/core/config.ts');
  const { tenruslCreateNodeServer } = await import('../../adapters/node/index.ts');
  // Explicit test config; no .env, remote origin or public binding. The quota
  // is scoped to this disposable process, not to an existing deployment.
  const server = tenruslCreateNodeServer(tenruslCreateConfig({ environment: 'test', dataVersion: version, publicDir: tenruslGatePath(root, 'public'), dataDir, releaseChecksumSha256: pin, rateLimit: { enabled: true, maxRequests: 1000 } }, {}));
  try {
    server.listen(0, '127.0.0.1'); await once(server, 'listening');
    const origin = `http://127.0.0.1:${server.address().port}`;
    const report = await tenruslLoad({ ...options, origin, version, authorized: false });
    return { ...report, target: 'disposable-local-candidate', approval: 'not_attested' };
  } finally { if (server.listening) { const closed = new Promise(resolve => server.close(resolve)); server.closeAllConnections(); await closed; } }
}
if (tenruslGateMain(import.meta.url)) {
  let reportPath;
  try { const a = tenruslGateArgs(['origin', 'version', 'requests', 'concurrency', 'p95', 'search-p95', 'head-ms', 'download-ms', 'report'], ['authorize-load', 'downloads', 'self-test']); reportPath = a.report; if (reportPath) rmSync(reportPath, { force: true }); if (a['self-test']) assert(Object.keys(a).every(k => ['self-test', 'report'].includes(k)), 'self-test cannot be combined with remote load options'); const number = key => a[key] === undefined ? undefined : Number(a[key]); if (a['authorize-load'] && !a.origin) throw Error('--authorize-load requires explicit --origin'); const options = { origin: a.origin, version: a.version, authorized: a['authorize-load'], downloads: a.downloads, requests: number('requests'), concurrency: number('concurrency'), p95Limit: number('p95'), searchP95Limit: number('search-p95'), headLimit: number('head-ms'), downloadLimit: number('download-ms') }; const result = a['self-test'] ? await tenruslLoadSelfTest() : a.origin ? await tenruslLoad(options) : await tenruslLoadLocal(options); if (reportPath) { mkdirSync(dirname(reportPath), { recursive: true }); writeFileSync(reportPath, JSON.stringify(result, null, 2) + '\n'); } console.log(JSON.stringify(result, null, 2)); process.exitCode = result.status === 'PASS' ? 0 : 1; }
  catch (error) { if (reportPath) { mkdirSync(dirname(reportPath), { recursive: true }); writeFileSync(reportPath, JSON.stringify({ status: 'FAIL', error: failureKind(error) }, null, 2) + '\n'); } console.error('Load gate failed: ' + error.message + (error.cause?.code === 'ECONNREFUSED' ? ' (explicit origin unreachable; start the target server or omit --origin for a disposable local candidate)' : '')); process.exitCode = 1; }
}
