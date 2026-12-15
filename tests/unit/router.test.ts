import { test } from 'vitest';
import { createHash } from 'node:crypto';
import { TENRUSL_META_BYTES } from '../../src/core/data-reader.ts';
import tenruslAssert from 'node:assert/strict';
import { TenRuslRouter } from '../../src/core/router.ts';
import { tenruslCreateConfig } from '../../src/core/config.ts';
import { TENRUSL_TEST_VERSION, tenruslCreateFixture } from '../../vitest.config.ts';
function tenruslSetup() { const tenruslFixture = tenruslCreateFixture(); const tenruslRouter = new TenRuslRouter(tenruslCreateConfig({ environment: 'test', dataVersion: TENRUSL_TEST_VERSION }, {}), tenruslFixture.tenruslStorage); return { ...tenruslFixture, tenruslRouter, tenruslRequest: (tenruslPath: string, tenruslMethod = 'GET', tenruslHeaders: Record<string, string> = {}) => tenruslRouter.handle({ method: tenruslMethod, url: '/api/v1' + tenruslPath, headers: tenruslHeaders }) }; }
test('TenRusl root, metadata and all ID/EN routes', async () => {
  const { tenruslRequest } = tenruslSetup(); for (const tenruslPath of ['', '/', '/meta']) {
    const tenruslResponse = await tenruslRequest(tenruslPath);
    tenruslAssert.equal(tenruslResponse.status, 200);
    tenruslAssert.equal(JSON.parse(String(tenruslResponse.body)).data.stats.total, 9);
  } for (const [tenruslIdName, tenruslEnName, tenruslId, tenruslIdQuery, tenruslEnQuery] of [['provinsi', 'provinces', '6201', '', ''], ['kabupaten', 'regencies', '62011002', '?provinsi_id=6201', '?province_id=6201'], ['kecamatan', 'districts', '620110022003', '?provinsi_id=6201&kabupaten_id=62011002', '?province_id=6201&regency_id=62011002'], ['kelurahan', 'villages', '6201100220033004', '?provinsi_id=6201&kabupaten_id=62011002&kecamatan_id=620110022003', '?province_id=6201&regency_id=62011002&district_id=620110022003']]) {
    for (const [tenruslName, tenruslQuery, tenruslLang] of [[tenruslIdName, tenruslIdQuery, 'id'], [tenruslEnName, tenruslEnQuery, 'en']]) {
      const tenruslList = await tenruslRequest('/' + tenruslName + tenruslQuery);
      tenruslAssert.equal(tenruslList.status, 200);
      tenruslAssert.ok(JSON.parse(String(tenruslList.body)).data.some((tenruslRow: {
        id: string;
      }) => tenruslRow.id === tenruslId));
      const tenruslDetail = await tenruslRequest('/' + tenruslName + '/' + tenruslId);
      tenruslAssert.equal(tenruslDetail.status, 200);
      tenruslAssert.equal(JSON.parse(String(tenruslDetail.body)).data.id, tenruslId);
      tenruslAssert.equal(tenruslDetail.headers['content-language'], tenruslLang);
    }
  }
});
for (const tenruslPath of ['/provinsi/xx01', '/kabupaten', '/kecamatan?provinsi_id=6202&kabupaten_id=62011002', '/kabupaten/62011002?provinsi_id=6202', '/provinsi?lang=id&lang=en', '/provinsi?lang=id&language=en', '/provinsi?lang=zz', '/provinsi?extra=x', '/provinsi/%2f01', '/provinsi/../meta', '/provinsi?lang=%ff', '/search?q=Uji&limit=999', '/search?q=Uji&limit=1.2', '/kabupaten?province_id=6201&provinsi_id=6201'])
  test(`TenRusl rejects ${tenruslPath}`, async () => { const tenruslResponse = await tenruslSetup().tenruslRequest(tenruslPath); tenruslAssert.equal(tenruslResponse.status, 400); tenruslAssert.equal(JSON.parse(String(tenruslResponse.body)).success, false); tenruslAssert.equal(tenruslResponse.headers['cache-control'], 'no-store'); });
test('TenRusl 404, 405, OPTIONS no I/O and health degraded 503', async () => { const tenruslFixture = tenruslSetup(); const { tenruslRequest } = tenruslFixture; tenruslAssert.equal((await tenruslRequest('/unknown')).status, 404); tenruslAssert.equal((await tenruslRequest('/provinsi/6299')).status, 404); const tenruslBefore = tenruslFixture.tenruslCalls.length; const tenruslMethod = await tenruslRequest('/meta', 'POST'); tenruslAssert.equal(tenruslMethod.status, 405); tenruslAssert.match(tenruslMethod.headers.allow, /GET/); const tenruslPreflight = await tenruslRequest('/meta', 'OPTIONS', { origin: 'https://example.com', 'access-control-request-method': 'GET' }); tenruslAssert.equal(tenruslPreflight.status, 204); tenruslAssert.equal(tenruslPreflight.body, null); tenruslAssert.equal(tenruslFixture.tenruslCalls.length, tenruslBefore); tenruslAssert.equal((await tenruslRequest('/health')).status, 200); tenruslFixture.tenruslFiles.delete('download/all.csv'); const tenruslHealth = await tenruslRequest('/health'); tenruslAssert.equal(tenruslHealth.status, 503); tenruslAssert.equal(JSON.parse(String(tenruslHealth.body)).data.status, 'degraded'); });
test('TenRusl query language priority and official name unchanged', async () => { const { tenruslRequest } = tenruslSetup(); const tenruslId = await tenruslRequest('/provinsi/6201?lang=id', 'GET', { 'accept-language': 'en' }); const tenruslEn = await tenruslRequest('/provinsi/6201?language=en', 'GET', { 'accept-language': 'id' }); tenruslAssert.equal(tenruslId.headers['content-language'], 'id'); tenruslAssert.equal(tenruslEn.headers['content-language'], 'en'); tenruslAssert.deepEqual(JSON.parse(String(tenruslId.body)).data, JSON.parse(String(tenruslEn.body)).data); tenruslAssert.notEqual(tenruslId.headers.etag, tenruslEn.headers.etag); });
test('TenRusl unsupported methods and missing search query', async () => {
  const { tenruslRequest } = tenruslSetup(); for (const tenruslMethod of ['POST', 'PUT', 'PATCH', 'DELETE'])
    tenruslAssert.equal((await tenruslRequest('/meta', tenruslMethod)).status, 405); tenruslAssert.equal((await tenruslRequest('/search')).status, 400); tenruslAssert.equal((await tenruslRequest('/provinsi/6201/')).status, 200);
});

test('Download formats, HEAD, search and legacy ID rejection', async () => {
  const f = tenruslSetup(); for (const format of ['json', 'csv', 'ndjson']) {
    const r = await f.tenruslRouter.fetch(new Request('https://example.invalid/api/v1/download/' + format)); tenruslAssert.equal(r.status, 200);
    tenruslAssert.equal(await r.text(), f.tenruslFiles.get('download/all.' + (format === 'json' ? 'min.json' : format)));
    const head = await f.tenruslRouter.fetch(new Request('https://example.invalid/api/v1/download/' + format, { method: 'HEAD' })); tenruslAssert.equal(head.status, 200); tenruslAssert.equal(head.body, null);
  }
  const search = await f.tenruslRequest('/search?q=00124&level=kelurahan'); tenruslAssert.equal(search.status, 200); tenruslAssert.equal(JSON.parse(String(search.body)).data[0].id, '6201100220033004');
  tenruslAssert.equal((await f.tenruslRequest('/provinsi/01')).status, 400);
});

test('Corrupted equal-length download fails before 200; global OPTIONS is documented', async () => {
  const f = tenruslSetup(); const key = 'download/all.csv'; const original = f.tenruslFiles.get(key)!;
  f.tenruslFiles.set(key, (original[0] === 'X' ? 'Y' : 'X') + original.slice(1));
  const response = await f.tenruslRequest('/download/csv'); tenruslAssert.equal(response.status, 503); tenruslAssert.equal(response.headers['cache-control'], 'no-store');
  const preflight = await f.tenruslRequest('/unknown', 'OPTIONS', { origin: 'https://example.invalid', 'access-control-request-method': 'GET' });
  tenruslAssert.equal(preflight.status, 204); tenruslAssert.equal(preflight.body, null);
});

test('Arabic locale is negotiated with localized error and stable canonical names', async () => {
  const { tenruslRequest } = tenruslSetup(); const ar = await tenruslRequest('/provinsi/6201?lang=ar', 'GET', { 'accept-language': 'en' }); const id = await tenruslRequest('/provinsi/6201?lang=id');
  tenruslAssert.equal(ar.status, 200); tenruslAssert.equal(ar.headers['content-language'], 'ar'); tenruslAssert.deepEqual(JSON.parse(String(ar.body)).data, JSON.parse(String(id.body)).data); tenruslAssert.notEqual(ar.headers.etag, id.headers.etag); tenruslAssert.match(ar.headers.vary, /Accept-Language/i);
  const error = await tenruslRequest('/provinsi/xx01?lang=ar'); tenruslAssert.equal(error.status, 400); tenruslAssert.match(JSON.parse(String(error.body)).error.message, /[\u0600-\u06ff]/u);
});

test('Extension parsing rejects unknown parameters and duplicate locale aliases before data read', async () => {
  const f = tenruslSetup(); for (const path of ['/kode-pos?kode_pos=12345&unknown=x', '/lookup?kode_kemendagri=01&lang=ar&language=id', '/rukun-warga?extra=x', '/rukun-tetangga?extra=x', '/data-quality?extra=x', '/versions?extra=x', '/openapi.json?extra=x']) { const res = await f.tenruslRequest(path); tenruslAssert.equal(res.status, 400, path); tenruslAssert.equal(JSON.parse(String(res.body)).success, false); }
  tenruslAssert.equal(f.tenruslCalls.length, 0);
});

test('Cancelled request cannot poison subsequent metadata and JSON 404', async () => {
  const { tenruslRouter, tenruslRequest } = tenruslSetup(); const controller = new AbortController(); controller.abort();
  await tenruslAssert.rejects(() => tenruslRouter.handle({ method: 'GET', url: '/api/v1/provinsi', headers: {}, signal: controller.signal }));
  const meta = await tenruslRequest('/meta'); tenruslAssert.equal(meta.status, 200); tenruslAssert.equal(JSON.parse(String(meta.body)).data.version, TENRUSL_TEST_VERSION);
  const missing = await tenruslRequest('/not-a-route'); tenruslAssert.equal(missing.status, 404); tenruslAssert.equal(JSON.parse(String(missing.body)).success, false);
});

// Regression: accumulated government provenance grows beyond the old 64 KiB ceiling.
test('Pinned metadata accepts enriched provenance within the shared bound and rejects oversized input', async () => {
  for (const size of [110 * 1024, TENRUSL_META_BYTES + 1]) {
    const fixture = tenruslCreateFixture();
    const meta = JSON.parse(fixture.tenruslFiles.get('meta.json')!);
    meta.provenance = [{ id: 'synthetic-metadata-budget', scope: 'x'.repeat(size) }];
    const text = JSON.stringify(meta) + '\n';
    fixture.tenruslFiles.set('meta.json', text);
    const checks = JSON.parse(fixture.tenruslFiles.get('checksum.json')!);
    checks['meta.json'] = createHash('sha256').update(text).digest('hex');
    const catalog = JSON.stringify(checks) + '\n';
    fixture.tenruslFiles.set('checksum.json', catalog);
    const router = new TenRuslRouter(tenruslCreateConfig({ environment: 'test', dataVersion: TENRUSL_TEST_VERSION, releaseChecksumSha256: createHash('sha256').update(catalog).digest('hex') }, {}), fixture.tenruslStorage);
    const response = await router.handle({ method: 'GET', url: '/api/v1/meta', headers: {} });
    tenruslAssert.equal(response.status, Buffer.byteLength(text) <= TENRUSL_META_BYTES ? 200 : 503);
    if (response.status === 200) tenruslAssert.equal(JSON.parse(String(response.body)).data.version, TENRUSL_TEST_VERSION);
    else tenruslAssert.equal(response.headers['cache-control'], 'no-store');
  }
});

test('Legacy URL/query compatibility rejects disagreement and accepts matching query values', async () => {
  const { tenruslRouter, tenruslCalls } = tenruslSetup();
  for (const [url, query] of [['/api/v1/meta?lang=id', { lang: 'en' }], ['/api/v1/meta?lang=id&lang=id', { lang: 'id' }], ['/api/v1/meta#fragment', { lang: 'id' }]] as const) {
    const result = await tenruslRouter.handleRequest('GET', url, {}, query);
    tenruslAssert.equal(result.status, 400, url);
  }
  tenruslAssert.equal(tenruslCalls.length, 0);
  for (const url of ['/api/v1/meta?lang=en', '/api/v1/meta']) {
    const result = await tenruslRouter.handleRequest('GET', url, {}, { lang: 'en' });
    tenruslAssert.equal(result.status, 200); tenruslAssert.equal(result.headers['content-language'], 'en');
  }
  for (const value of ['false', '0', 'true', '1', '']) tenruslAssert.equal((await tenruslRouter.handleRequest('GET', '/api/v1/meta?no-cache=' + value)).status, 200);
  tenruslAssert.equal((await tenruslRouter.handleRequest('GET', '/api/v1/meta?no-cache=maybe')).status, 400);
  const controller = new AbortController(); controller.abort();
  await tenruslAssert.rejects(() => tenruslRouter.handleRequest('GET', '/api/v1/meta', {}, undefined, controller.signal));
});

test('Router rejects malformed transport inputs, unexpected paths and extension parents', async () => {
  const { tenruslRouter, tenruslRequest, tenruslCalls } = tenruslSetup();
  for (const [method, url] of [['G ET', '/api/v1/meta'], ['GET', '/'.padEnd(16385, 'a')], ['GET', '/outside']]) {
    const result = await tenruslRouter.handle({ method, url, headers: {} });
    tenruslAssert.equal(result.status, url === '/outside' ? 404 : 400);
  }
  for (const path of ['/lookup', '/rukun-warga', '/rukun-tetangga', '/rukun-warga/6201100220033004?kelurahan_id=6201100220033004', '/kecamatan/620110022003?kabupaten_id=invalid', '/health?extra=x']) tenruslAssert.equal((await tenruslRequest(path)).status, 400, path);
  for (const path of ['/download/xml', '/openapi.json/extra', '/provinsi/6201/extra']) tenruslAssert.equal((await tenruslRequest(path)).status, 404, path);
  tenruslAssert.equal(tenruslCalls.length, 0);
  const matching = await tenruslRequest('/kecamatan/620110022003?provinsi_id=6201&kabupaten_id=62011002');
  tenruslAssert.equal(matching.status, 200);
  const search = await tenruslRequest('/search?q=Uji&level=provinces&limit=1'); tenruslAssert.equal(search.status, 200); tenruslAssert.equal(JSON.parse(String(search.body)).data.length, 1);
});

test('Download checksum option rejects bad input and mismatch without sending data; logger cannot break error response', async () => {
  const fixture = tenruslCreateFixture(), config = tenruslCreateConfig({ environment: 'test', dataVersion: TENRUSL_TEST_VERSION }, {});
  tenruslAssert.throws(() => new TenRuslRouter(config, fixture.tenruslStorage, { downloadChecksums: { csv: 'invalid' } }));
  tenruslAssert.throws(() => new TenRuslRouter(config, fixture.tenruslStorage, { downloadChecksums: { xml: 'a'.repeat(64) } as never }));
  let logged = 0;
  const router = new TenRuslRouter(config, fixture.tenruslStorage, { downloadChecksums: { csv: 'a'.repeat(64) }, log() { logged++; throw new Error('synthetic logging failure'); } });
  const result = await router.handle({ method: 'GET', url: '/api/v1/download/csv', headers: {} });
  tenruslAssert.equal(result.status, 503); tenruslAssert.equal(typeof result.body, 'string'); tenruslAssert.equal(result.headers['cache-control'], 'no-store'); tenruslAssert.equal(logged, 1);
  const digest = createHash('sha256').update(fixture.tenruslFiles.get('download/all.csv')!).digest('hex');
  const valid = new TenRuslRouter(config, fixture.tenruslStorage, { downloadChecksums: { csv: digest } });
  const response = await valid.fetch(new Request('https://example.invalid/api/v1/download/csv'));
  tenruslAssert.equal(response.status, 200); tenruslAssert.equal(await response.text(), fixture.tenruslFiles.get('download/all.csv'));
});


test('Alias search contract reports returned and matched totals without inventing pagination', async () => {
  const { tenruslRequest } = tenruslSetup();
  const id = await tenruslRequest('/search?q=Uji&level=kelurahan&provinsi_id=6201&limit=1&lang=id');
  const en = await tenruslRequest('/search?q=Uji&level=villages&province_id=6201&limit=1&lang=en');
  for (const response of [id, en]) { tenruslAssert.equal(response.status, 200); const body = JSON.parse(String(response.body)); tenruslAssert.equal(body.success, true); tenruslAssert.equal(body.total, 1); tenruslAssert.equal(body.meta.matched_total, 2); tenruslAssert.equal(body.meta.data_version, TENRUSL_TEST_VERSION); }
  tenruslAssert.deepEqual(JSON.parse(String(id.body)).data, JSON.parse(String(en.body)).data);
  for (const path of ['/provinsi?page=1', '/provinsi?limit=1', '/search?q=Uji&offset=1', '/search?q=Uji&page=2']) { const response = await tenruslRequest(path); tenruslAssert.equal(response.status, 400, path); tenruslAssert.equal(JSON.parse(String(response.body)).success, false); }
  const empty = await tenruslRequest('/search?q=zzzznotfound'); tenruslAssert.equal(empty.status, 200); tenruslAssert.deepEqual(JSON.parse(String(empty.body)).data, []);
});

test('Unavailable lookup is not an empty reviewed result; method errors remain JSON and HEAD has no body', async () => {
  const { tenruslRequest } = tenruslSetup();
  for (const path of ['/lookup?kode_kemendagri=01', '/kode-pos?kode_pos=00124', '/data-quality', '/versions']) { const res = await tenruslRequest(path); tenruslAssert.equal(res.status, 503, path); tenruslAssert.equal(JSON.parse(String(res.body)).success, false); tenruslAssert.equal(res.headers['cache-control'], 'no-store'); }
  const method = await tenruslRequest('/meta', 'POST'); tenruslAssert.equal(method.status, 405); tenruslAssert.equal(JSON.parse(String(method.body)).success, false);
  for (const path of ['/provinsi?lang=zz', '/unknown', '/kode-pos?kode_pos=00124']) { const get = await tenruslRequest(path), head = await tenruslRequest(path, 'HEAD'); tenruslAssert.equal(head.status, get.status, path); tenruslAssert.equal(head.body, null, path); tenruslAssert.equal(head.headers['content-type'], get.headers['content-type']); }
});
