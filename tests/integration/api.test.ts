import { test } from 'vitest';
import { createHash } from 'node:crypto';
import tenruslAssert from 'node:assert/strict';
import { writeFile, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { tenruslCreateNodeServer } from '../../adapters/node/index.ts';
import { TenRuslRouter } from '../../src/core/router.ts';
import { TENRUSL_DATA_VERSION, tenruslCreateConfig } from '../../src/core/config.ts';
import { TENRUSL_FRONTEND_FILES, TENRUSL_FRONTEND_ROUTES } from '../../src/core/frontend-inventory.ts';
import { tenruslCreateFixture, TENRUSL_TEST_VERSION } from '../../vitest.config.ts';
import { tenruslWithServer } from '../helpers/http.ts';
test('TenRusl real HTTP endpoint matrix and English aliases', async () => {
  await tenruslWithServer(async (tenruslOrigin) => {
    const tenruslPaths = ['', '/', '/meta', '/health', '/provinsi', '/provinces', '/provinsi/6201', '/provinces/6201', '/kabupaten?provinsi_id=6201', '/regencies?province_id=6201', '/kabupaten/62011002', '/regencies/62011002', '/kecamatan?provinsi_id=6201&kabupaten_id=62011002', '/districts?province_id=6201&regency_id=62011002', '/kecamatan/620110022003', '/districts/620110022003', '/kelurahan?provinsi_id=6201&kabupaten_id=62011002&kecamatan_id=620110022003', '/villages?province_id=6201&regency_id=62011002&district_id=620110022003', '/kelurahan/6201100220033004', '/villages/6201100220033004', '/search?q=Uji&limit=2', '/download/json', '/download/csv', '/download/ndjson']; for (const tenruslPath of tenruslPaths) {
      const tenruslUrl = tenruslOrigin + '/api/v1' + tenruslPath;
      const tenruslGet = await fetch(tenruslUrl);
      tenruslAssert.equal(tenruslGet.status, 200, tenruslPath);
      if (tenruslPath.startsWith('/download/'))
        tenruslAssert.ok((await tenruslGet.arrayBuffer()).byteLength > 0);
      else
        tenruslAssert.equal((await tenruslGet.json()).success, true);
      const tenruslHead = await fetch(tenruslUrl, { method: 'HEAD' });
      tenruslAssert.equal(tenruslHead.status, 200, tenruslPath);
      tenruslAssert.equal(await tenruslHead.text(), '');
    } const tenruslSearch = await fetch(tenruslOrigin + '/api/v1/search?q=6201100220033004&limit=1'); tenruslAssert.equal((await tenruslSearch.json()).data[0].apiPath, '/api/v1/kelurahan/6201100220033004');
  });
});
test('TenRusl actual HTTP negative cases and safe contract', async () => {
  await tenruslWithServer(async (tenruslOrigin) => {
    for (const [tenruslPath, tenruslStatus] of [['/provinsi/xx6201', 400], ['/provinsi/6299', 404], ['/unknown', 404], ['/provinsi?lang=en&lang=id', 400], ['/search?q=Uji&limit=999', 400], ['/kabupaten/62011002?provinsi_id=6202', 400]] as const) {
      const tenruslResponse = await fetch(tenruslOrigin + '/api/v1' + tenruslPath);
      tenruslAssert.equal(tenruslResponse.status, tenruslStatus);
      tenruslAssert.equal(tenruslResponse.headers.get('cache-control'), 'no-store');
      const tenruslError = await tenruslResponse.json();
      tenruslAssert.equal(tenruslError.success, false);
      tenruslAssert.equal(typeof tenruslError.error.code, 'string');
      tenruslAssert.doesNotMatch(JSON.stringify(tenruslError), /node_modules|stack|\/tmp\//);
    } const tenruslMethod = await fetch(tenruslOrigin + '/api/v1/meta', { method: 'POST' }); tenruslAssert.equal(tenruslMethod.status, 405);
  });
});
test('TenRusl bounded local concurrency smoke: 128 requests, 16 concurrent', async () => {
  await tenruslWithServer(async (tenruslOrigin) => {
    for (let tenruslBatch = 0; tenruslBatch < 8; tenruslBatch++) {
      const tenruslResults = await Promise.all(Array.from({ length: 16 }, async () => { const tenruslResponse = await fetch(tenruslOrigin + '/api/v1/provinsi/6201'); tenruslAssert.equal(tenruslResponse.status, 200); return (await tenruslResponse.json()).data.id; }));
      tenruslAssert.ok(tenruslResults.every(tenruslId => tenruslId === '6201'));
    } tenruslAssert.equal((await fetch(tenruslOrigin + '/api/v1/health')).status, 200);
  });
});
test('TenRusl legacy handleRequest query contract and explicit cache flag', async () => { const tenruslRouter = new TenRuslRouter(tenruslCreateConfig({ environment: 'test', dataVersion: TENRUSL_TEST_VERSION }, {}), tenruslCreateFixture().tenruslStorage); const tenruslResponse = await tenruslRouter.handleRequest('GET', '/api/v1/kabupaten', {}, { provinsi_id: '6201', lang: 'en' }); tenruslAssert.equal(tenruslResponse.status, 200); tenruslAssert.equal(tenruslResponse.headers['content-language'], 'en'); tenruslAssert.equal(JSON.parse(String(tenruslResponse.body)).data[0].id, '62011002'); });
const releaseTest = process.env.TENRUSL_RELEASE_TEST === '1' ? test : test.skip;
releaseTest('TenRusl published release HTTP and bounded performance measurement', async () => {
  const version = process.env.TENRUSL_DATA_VERSION ?? TENRUSL_DATA_VERSION;
  const publicDir = new URL('../../public/', import.meta.url);
  const { fileURLToPath } = await import('node:url');
  const dataDir = fileURLToPath(new URL(`data/${version}/`, publicDir));
  const meta = JSON.parse(await readFile(join(dataDir, 'meta.json'), 'utf8'));
  const candidatePin = createHash('sha256').update(await readFile(join(dataDir, 'checksum.json'))).digest('hex');
  if (process.env.TENRUSL_RELEASE_CHECKSUM_SHA256) tenruslAssert.equal(candidatePin, process.env.TENRUSL_RELEASE_CHECKSUM_SHA256);
  const server = tenruslCreateNodeServer(tenruslCreateConfig({ environment: 'test', dataVersion: version, publicDir: fileURLToPath(publicDir), dataDir, releaseChecksumSha256: candidatePin, rateLimit: { enabled: false } }, {}));
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
  const request = async (path: string) => { const start = performance.now(); let response: Response; try { response = await fetch(origin + path, { signal: AbortSignal.timeout(10000) }); } catch (error) { throw new Error(`Release HTTP request failed: ${path}`, { cause: error }); } tenruslAssert.equal(response.status, 200, path); const body = await response.json(); tenruslAssert.equal(body.success, true, path); return { ms: performance.now() - start, body }; };
  try {
    const cold = await request('/provinsi/6201');
    const warm = await request('/provinsi/6201');
    tenruslAssert.equal(cold.body.data.id, '6201');
    tenruslAssert.deepEqual((await request('/meta')).body.data.stats, meta.stats);
    await request('/health');
    const bogor = (await request('/regencies?province_id=6213')).body.data.filter((row: { nama: string }) => row.nama === 'Bogor');
    tenruslAssert.equal(bogor.length, 2); tenruslAssert.deepEqual(bogor.map((row: { jenis: string }) => row.jenis).sort(), ['kabupaten', 'kota']);
    tenruslAssert.equal(new Set(bogor.map((row: { id: string }) => row.id)).size, 2);
    const versions = (await request('/versions')).body.data.versions; tenruslAssert.ok(versions.some((row: { version: string; checksum_sha256: string }) => row.version === version && row.checksum_sha256 === candidatePin));
    const diy = await request('/kelurahan?provinsi_id=6215&kabupaten_id=62151001&kecamatan_id=621510012001');
    tenruslAssert.ok(diy.body.data.length > 0);
    const found = await request('/search?q=6201100120013001'); tenruslAssert.ok(found.body.data.some((row: { id: string }) => row.id === '6201100120013001'));
    const times: number[] = []; const cpu = process.cpuUsage(); const rss = process.memoryUsage().rss; const start = performance.now();
    for (let batch = 0; batch < 8; batch++)for (const result of await Promise.all(Array.from({ length: 16 }, () => request('/provinsi/6201')))) times.push(result.ms);
    times.sort((a, b) => a - b); const elapsed = performance.now() - start; const used = process.cpuUsage(cpu);
    const percentile = (p: number) => times[Math.ceil(times.length * p) - 1];
    const report = { scope: 'local warm GET detail, same-process server and client', requests: times.length, concurrency: 16, cold_ms: cold.ms, warm_ms: warm.ms, p50_ms: percentile(.5), p95_ms: percentile(.95), p99_ms: percentile(.99), requests_per_second: times.length * 1000 / elapsed, error_rate: 0, rss_before_bytes: rss, rss_after_bytes: process.memoryUsage().rss, cpu_user_us: used.user, cpu_system_us: used.system };
    console.log('TenRusl PERFORMANCE ' + JSON.stringify(report));
    if (process.env.TENRUSL_PERF_REPORT) await writeFile(process.env.TENRUSL_PERF_REPORT, JSON.stringify(report, null, 2) + '\n');
  } finally { server.closeAllConnections(); await new Promise<void>(resolve => server.close(() => resolve())); }
});

test('Native HTTP direct dataset rejection and corrupted download integrity', async () => {
  await tenruslWithServer(async (origin, dataDir) => {
    const raw = await fetch(origin + `/data/${TENRUSL_TEST_VERSION}/download/all.csv`); tenruslAssert.equal(raw.status, 404); await raw.arrayBuffer();
    const url = origin + '/api/v1/download/csv'; const valid = await fetch(url); tenruslAssert.equal(valid.status, 200);
    const bytes = Buffer.from(await valid.arrayBuffer()); tenruslAssert.equal(valid.headers.get('content-digest'), 'sha-256=:' + createHash('sha256').update(bytes).digest('base64') + ':');
    bytes[0] ^= 1; await writeFile(join(dataDir, 'download/all.csv'), bytes);
    const bad = await fetch(url); tenruslAssert.equal(bad.status, 503); tenruslAssert.equal(bad.headers.get('cache-control'), 'no-store');
  });
});

test('Native HTTP Arabic negotiation and cache variant', async () => {
  await tenruslWithServer(async (origin) => {
    const ar = await fetch(origin + '/api/v1/provinces?lang=ar', { headers: { 'accept-language': 'en' } }); const en = await fetch(origin + '/api/v1/provinces?lang=en');
    tenruslAssert.equal(ar.status, 200); tenruslAssert.equal(ar.headers.get('content-language'), 'ar'); tenruslAssert.notEqual(ar.headers.get('etag'), en.headers.get('etag')); tenruslAssert.deepEqual((await ar.json()).data, (await en.json()).data);
    const bad = await fetch(origin + '/api/v1/provinsi/xx?lang=ar'); tenruslAssert.equal(bad.status, 400); tenruslAssert.match((await bad.json()).error.message, /[\u0600-\u06ff]/u);
  });
});


test('TenRusl portal 28 routes, exact static inventory, MIME and actual 404', async () => {
  await tenruslWithServer(async origin => {
    for (const [route, key] of Object.entries(TENRUSL_FRONTEND_ROUTES)) { const r = await fetch(origin + route); tenruslAssert.equal(r.status, key === '404.html' ? 404 : 200, route); tenruslAssert.match(r.headers.get('content-type') ?? '', /text\/html/); tenruslAssert.match(r.headers.get('content-security-policy') ?? '', /script-src 'self'/); const html = await r.text(); for (const lang of ['id', 'en', 'ar']) tenruslAssert.ok(html.includes(`data-locale-panel="${lang}"`)); const h = await fetch(origin + route, { method: 'HEAD' }); tenruslAssert.equal(h.status, r.status); tenruslAssert.equal(await h.text(), ''); }
    for (const key of TENRUSL_FRONTEND_FILES.filter(key => !key.endsWith('.html'))) { const r = await fetch(origin + '/' + key); tenruslAssert.equal(r.status, 200, key); tenruslAssert.equal(await r.text(), await readFile(new URL('../../public/' + key, import.meta.url), 'utf8')); }
    const missing = await fetch(origin + '/unknown-document'); tenruslAssert.equal(missing.status, 404); tenruslAssert.match(missing.headers.get('content-type') ?? '', /text\/html/); await missing.body?.cancel();
    for (const route of ['/assets/unlisted.js', '/.env', '/data/registry/ids.json', '/api/v1/not-found']) { const r = await fetch(origin + route); tenruslAssert.equal(r.status, 404); tenruslAssert.match(r.headers.get('content-type') ?? '', /application\/json/); await r.body?.cancel(); }
  });
});

test('Legacy release returns honest extension availability and validates malformed extension queries', async () => {
  await tenruslWithServer(async origin => {
    const base = origin + '/api/v1';
    for (const path of ['/kode-pos?kode_pos=00124', '/lookup?kode_kemendagri=01', '/rukun-warga?kelurahan_id=6201100220033004', '/rukun-tetangga?rw_id=6201100220033004:rw:001', '/data-quality', '/versions', '/openapi.json']) {
      const res = await fetch(base + path); tenruslAssert.equal(res.status, 503, path); tenruslAssert.equal((await res.json()).success, false);
    }
    for (const path of ['/kode-pos?kode_pos=1234', '/kode-pos', '/lookup', '/rukun-warga', '/rukun-tetangga', '/data-quality?extra=1', '/versions?extra=1', '/openapi.json?extra=1']) {
      const res = await fetch(base + path); tenruslAssert.equal(res.status, 400, path); await res.body?.cancel();
    }
    for (const [format, file] of [['json', 'all.min.json'], ['csv', 'all.csv'], ['ndjson', 'all.ndjson']]) {
      const res = await fetch(base + '/download/' + format); const data = Buffer.from(await res.arrayBuffer()); const original = tenruslCreateFixture().tenruslFiles.get('download/' + file)!;
      tenruslAssert.equal(res.status, 200); tenruslAssert.equal(data.toString(), original); tenruslAssert.equal(res.headers.get('content-digest'), 'sha-256=:' + createHash('sha256').update(data).digest('base64') + ':');
    }
  });
});

test('Pinned HEAD avoids payload opens for all formats; unpinned HEAD retains preflight; origin errors fail closed', async () => {
  for (const pinned of [true, false]) {
    const f = tenruslCreateFixture(), pin = createHash('sha256').update(f.tenruslFiles.get('checksum.json')!).digest('hex');
    const router = new TenRuslRouter(tenruslCreateConfig({ environment: 'test', dataVersion: TENRUSL_TEST_VERSION, ...(pinned ? { releaseChecksumSha256: pin } : {}) }, {}), f.tenruslStorage);
    for (const [format, key] of [['json', 'download/all.min.json'], ['csv', 'download/all.csv'], ['ndjson', 'download/all.ndjson']]) {
      f.tenruslCalls.length = 0; const url = '/api/v1/download/' + format, expected = f.tenruslFiles.get(key)!;
      const head = await router.handleRequest('HEAD', url); tenruslAssert.equal(head.status, 200); tenruslAssert.equal(head.body, null); tenruslAssert.equal(head.headers['content-digest'], undefined); tenruslAssert.equal(f.tenruslCalls.filter(k => k === key).length, pinned ? 0 : 2);
      const get = await router.fetch(new Request('https://example.invalid' + url)); tenruslAssert.equal(get.status, 200); tenruslAssert.equal(await get.text(), expected); tenruslAssert.equal(get.headers.get('repr-digest'), head.headers['repr-digest']); tenruslAssert.equal(get.headers.get('content-digest'), head.headers['repr-digest']); tenruslAssert.equal(get.headers.get('content-type'), head.headers['content-type']);
    }
    f.tenruslFiles.delete('download/all.csv'); tenruslAssert.equal((await router.handleRequest('HEAD', '/api/v1/download/csv')).status, 503);
    if (pinned) { f.tenruslStorage.exists = async () => { throw new Error('origin unavailable'); }; tenruslAssert.equal((await router.handleRequest('HEAD', '/api/v1/download/csv')).status, 503); }
  }
});

test('Router never returns a successful complete body when a later block changes; abort releases lease', async () => {
  const f = tenruslCreateFixture(), key = 'download/all.csv', text = 'A'.repeat(256 * 1024) + 'B'.repeat(64);
  f.tenruslFiles.set(key, text); const meta = JSON.parse(f.tenruslFiles.get('meta.json')!); meta.distribution.find((e: { path: string }) => e.path === key).bytes = text.length; f.tenruslFiles.set('meta.json', JSON.stringify(meta));
  const checks = JSON.parse(f.tenruslFiles.get('checksum.json')!); for (const k of [key, 'meta.json']) checks[k] = createHash('sha256').update(f.tenruslFiles.get(k)!).digest('hex'); f.tenruslFiles.set('checksum.json', JSON.stringify(checks));
  const pin = createHash('sha256').update(f.tenruslFiles.get('checksum.json')!).digest('hex'), open = f.tenruslStorage.open!; let opens = 0;
  f.tenruslStorage.open = async (k, signal) => { if (k === key && ++opens === 2) f.tenruslFiles.set(key, text.slice(0, -1) + 'C'); return open(k, signal); };
  const router = new TenRuslRouter(tenruslCreateConfig({ environment: 'test', dataVersion: TENRUSL_TEST_VERSION, releaseChecksumSha256: pin, traffic: { downloadConcurrency: 1 } }, {}), f.tenruslStorage), url = 'https://example.invalid/api/v1/download/csv';
  const get = await router.fetch(new Request(url)); tenruslAssert.equal(get.status, 200); await tenruslAssert.rejects(() => get.arrayBuffer());
  f.tenruslFiles.set(key, text); const controller = new AbortController(); const active = await router.fetch(new Request(url, { signal: controller.signal })); tenruslAssert.equal(active.status, 200); controller.abort(); await tenruslAssert.rejects(() => active.arrayBuffer());
  const retry = await router.fetch(new Request(url)); tenruslAssert.equal(retry.status, 200); tenruslAssert.equal(await retry.text(), text);
});
