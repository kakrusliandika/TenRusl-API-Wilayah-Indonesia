import { test } from 'vitest';
import { createHash } from 'node:crypto';
import tenruslAssert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { TenRuslRouter } from '../../src/core/router.ts';
import { tenruslCreateConfig } from '../../src/core/config.ts';
import { TENRUSL_TEST_VERSION, tenruslCreateFixture } from '../../vitest.config.ts';
test('TenRusl provider-only smoke without filesystem dataset', async () => { const tenruslFixture = tenruslCreateFixture(); const tenruslRouter = new TenRuslRouter(tenruslCreateConfig({ environment: 'test', dataVersion: TENRUSL_TEST_VERSION, dataDir: './does-not-exist-tenrusl-fixture' }, {}), tenruslFixture.tenruslStorage); const tenruslResponse = await tenruslRouter.fetch(new Request('https://tenrusl.example/api/v1/provinsi/6201')); tenruslAssert.equal(tenruslResponse.status, 200); tenruslAssert.equal((await tenruslResponse.json()).data.id, '6201'); tenruslAssert.deepEqual(tenruslFixture.tenruslCalls, ['checksum.json', 'provinsi/index.json']); });
test('TenRusl runtime storage/cache/search are platform-independent', async () => {
  for (const tenruslFile of ['cache.ts', 'data-reader.ts', 'search.ts', 'router.ts']) {
    const tenruslCode = await readFile(new URL('../../src/core/' + tenruslFile, import.meta.url), 'utf8');
    tenruslAssert.doesNotMatch(tenruslCode, /(?:from\s*|import\s*\()\s*['"](?:node:)?(?:fs|path)(?:\/[^'"]*)?['"]/);
    tenruslAssert.doesNotMatch(tenruslCode, /\bprocess\s*\./);
  }
});

import { tenruslCloudflareFetch, type TenRuslWorkerEnv } from '../../adapters/cloudflare-worker/index.ts';
test('Worker binding routes only validated distribution keys to a fixed HTTPS origin', async () => {
  const f = tenruslCreateFixture(), prefix = `data/${TENRUSL_TEST_VERSION}/`, origin = 'https://distribution.example.invalid';
  const paths = ['download/all.min.json', 'download/all.csv', 'download/all.ndjson'];
  const pin = createHash('sha256').update(f.tenruslFiles.get('checksum.json')!).digest('hex');
  const snapshot = JSON.stringify({ version: TENRUSL_TEST_VERSION, origin, checksum_sha256: pin, entries: paths.map(path => ({ path, bytes: Buffer.byteLength(f.tenruslFiles.get(path)!), sha256: createHash('sha256').update(f.tenruslFiles.get(path)!).digest('hex') })) });
  const calls: string[] = [];
  const env: TenRuslWorkerEnv = {
    TENRUSL_ASSET_ORIGIN: origin, TENRUSL_RELEASE_CHECKSUM_SHA256: pin, TENRUSL_DATA_VERSION: TENRUSL_TEST_VERSION, ASSETS: {
      async fetch(request) {
        const key = new URL(request.url).pathname.slice(1); calls.push('local:' + key);
        const data = key === 'distribution-routing.json' ? snapshot : key.startsWith(prefix) && !key.slice(prefix.length).startsWith('download/') ? f.tenruslFiles.get(key.slice(prefix.length)) : undefined;
        return data === undefined ? new Response(null, { status: 404 }) : new Response(request.method === 'HEAD' ? null : data, { headers: { 'content-type': 'application/json', 'content-length': String(Buffer.byteLength(data)) } });
      }
    }
  };
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async (input, init) => {
      const url = new URL(String(input)); tenruslAssert.equal(url.origin, origin); tenruslAssert.equal(init?.redirect, 'error');
      const key = url.pathname.slice(prefix.length + 1); calls.push('remote:' + key); tenruslAssert.ok(paths.includes(key));
      const data = f.tenruslFiles.get(key)!; return new Response(init?.method === 'HEAD' ? null : data, { headers: { 'content-type': 'application/octet-stream', 'content-length': String(Buffer.byteLength(data)) } });
    };
    const request = (path: string, method = 'GET') => tenruslCloudflareFetch(new Request('https://worker.example.invalid' + path, { method, headers: { 'cf-connecting-ip': '192.0.2.1' } }), env);
    tenruslAssert.equal((await request('/api/v1/provinsi/6201')).status, 200);
    tenruslAssert.equal((await request('/api/v1/health')).status, 200);
    const response = await request('/api/v1/download/csv'); tenruslAssert.equal(response.status, 200); tenruslAssert.equal(await response.text(), f.tenruslFiles.get('download/all.csv'));
    tenruslAssert.equal((await request('/api/v1/download/json', 'HEAD')).body, null);
    tenruslAssert.equal((await request('/' + prefix + 'download/all.csv')).status, 404);
    tenruslAssert.equal((await request('/distribution-routing.json')).status, 404);
    tenruslAssert.ok(calls.includes('remote:download/all.csv'));
    tenruslAssert.ok(!calls.some(x => x.startsWith('remote:') && !paths.includes(x.slice(7))));
    // Negative controls: edge must fail closed before any storage or origin access.
    const beforeInvalidPin = calls.length;
    const missingPin = { ...env, TENRUSL_RELEASE_CHECKSUM_SHA256: undefined };
    const malformedPin = { ...env, TENRUSL_RELEASE_CHECKSUM_SHA256: 'not-a-sha256' };
    for (const rejectedEnv of [missingPin, malformedPin, { ...env, TENRUSL_DATA_VERSION: undefined }, { ...env, TENRUSL_DATA_DIR: "./public/data" }]) {
      const rejected = await tenruslCloudflareFetch(new Request('https://worker.example.invalid/api/v1/provinsi/6201'), rejectedEnv);
      tenruslAssert.equal(rejected.status, 503);
    }
    tenruslAssert.equal(calls.length, beforeInvalidPin);
    // A syntactically valid but incorrect trust anchor must also be rejected.
    const wrongPin = { ...env, TENRUSL_RELEASE_CHECKSUM_SHA256: pin === '0'.repeat(64) ? '1'.repeat(64) : '0'.repeat(64) };
    const remoteBefore = calls.filter(x => x.startsWith('remote:')).length;
    tenruslAssert.equal((await tenruslCloudflareFetch(new Request('https://worker.example.invalid/api/v1/provinsi/6201'), wrongPin)).status, 503);
    tenruslAssert.equal(calls.filter(x => x.startsWith('remote:')).length, remoteBefore);
    const invalidEnv = { ...env, TENRUSL_ASSET_ORIGIN: 'https://other.example.invalid' };
    tenruslAssert.equal((await tenruslCloudflareFetch(new Request('https://worker.example.invalid/api/v1/download/csv'), invalidEnv)).status, 503);
  } finally { globalThis.fetch = original; }
});

// Exercise the exported platform pipeline, not only the router's separate HTTP path.
import * as platform from '../../src/core/platform.ts';
import * as errors from '../../src/core/errors.ts';
import type { TenRuslRequest, TenRuslResponse } from '../../src/core/types.ts';
const requestInput = (url = '/api/v1/meta', method = 'GET', headers: TenRuslRequest['headers'] = {}): TenRuslRequest => ({ url, method, headers, query: {} });
test('Platform normalizes actual Fetch input, rejects malformed URLs and header injection', async () => {
  const raw = platform.tenruslNormalizeRequest(requestInput('/api/v1/meta?lang=en', 'get', { 'X-Test': ['a', 'b'], 'x-test': 'c', unused: undefined }));
  tenruslAssert.equal(raw.method, 'GET'); tenruslAssert.equal(raw.query.lang, 'en'); tenruslAssert.equal(raw.headers['x-test'], 'a, b, c');
  const fetchRequest = platform.tenruslFromFetchRequest(new Request('https://example.invalid/?cache=false', { headers: { 'Accept-Language': 'ar' } }), 'peer');
  tenruslAssert.equal(fetchRequest.clientId, 'peer'); tenruslAssert.equal(fetchRequest.headers['accept-language'], 'ar'); tenruslAssert.equal(fetchRequest.query.cache, 'false');
  for (const url of ['/a%2fb', '/a%5cb', '/../a', '/a\\b', '/a b', '/a%00b', '/a%25b', 'http://[', 'ftp://example.invalid/', 'https://user@example.invalid/', '/a#fragment', '/a?q=%zz', '/' + 'a'.repeat(16384)]) tenruslAssert.throws(() => platform.tenruslNormalizeRequest(requestInput(url)), errors.TenRuslError, url.slice(0, 80));
  for (const headers of [{ 'bad header': 'x' }, { 'x-test': 'a\r\nb' }]) tenruslAssert.throws(() => platform.tenruslNormalizeHeaders(headers), errors.TenRuslError);
});
test('Platform response finalization handles conditional HEAD, language variance and error policy', async () => {
  const raw: TenRuslResponse = { status: 200, headers: { 'cache-control': 'public, max-age=60', 'content-language': 'en', 'content-type': 'application/json', 'vary': 'Origin' }, body: '{}' };
  const first = await platform.tenruslFinalizeResponse(requestInput(), raw); tenruslAssert.ok(first.headers.etag); tenruslAssert.equal(first.headers.vary, 'Origin, Accept-Language');
  for (const vary of ['*', 'accept-language']) { const r = await platform.tenruslFinalizeResponse(requestInput(), { ...raw, headers: { ...raw.headers, vary } }); tenruslAssert.equal(r.headers.vary, vary); }
  const hit = await platform.tenruslFinalizeResponse(requestInput('/', 'HEAD', { 'if-none-match': first.headers.etag }), { ...raw, headers: { ...raw.headers, 'content-length': '2', 'transfer-encoding': 'chunked' } }); tenruslAssert.equal(hit.status, 304); tenruslAssert.equal(hit.body, ''); tenruslAssert.equal(hit.headers['content-length'], undefined);
  const err = await platform.tenruslFinalizeResponse(requestInput(), { status: 503, headers: { etag: '"x"' }, body: '{}' }); tenruslAssert.equal(err.headers['cache-control'], 'no-store'); tenruslAssert.equal(err.headers.etag, undefined);
  for (const status of [204, 205, 304]) { const res = platform.tenruslToFetchResponse({ status, headers: { 'content-length': '2', 'transfer-encoding': 'chunked' }, body: '{}' }); tenruslAssert.equal(res.body, null); tenruslAssert.equal(res.headers.has('transfer-encoding'), false); }
  tenruslAssert.equal(await platform.tenruslToFetchResponse(raw).text(), '{}'); tenruslAssert.equal(platform.tenruslToFetchResponse(raw, 'HEAD').body, null);
});
test('Platform pipeline applies security before handler, enforces limiter and redacts failures', async () => {
  const storage = tenruslCreateFixture().tenruslStorage;
  const config = tenruslCreateConfig({ environment: 'test', rateLimit: { enabled: true } }, {});
  const context = { storage, config }; let handlers = 0, limited = 0;
  const handler = async (): Promise<TenRuslResponse> => { handlers++; return { status: 200, headers: { 'cache-control': 'public, max-age=30' }, body: '{}' }; };
  tenruslAssert.throws(() => platform.tenruslCreateRequestPipeline({ context, handler }), /Rate limiting/);
  const pipeline = platform.tenruslCreateRequestPipeline({ context, handler, security: async (req) => req.url.includes('denied') ? { status: 403, headers: {}, body: '{}' } : null, rateLimit: async (req) => { limited++; return req.url.includes('limited') ? { status: 429, headers: {}, body: '{}' } : null; }, secureResponse: (_req, res) => ({ ...res, headers: { ...res.headers, 'x-test-policy': 'yes' } }) });
  tenruslAssert.equal((await pipeline(requestInput('/denied'))).status, 403); tenruslAssert.equal(limited, 0);
  tenruslAssert.equal((await pipeline(requestInput('/limited'))).status, 429); tenruslAssert.equal(handlers, 0);
  const ok = await pipeline(requestInput('/?cache=false')); tenruslAssert.equal(ok.status, 200); tenruslAssert.equal(ok.headers['cache-control'], 'no-store'); tenruslAssert.equal(ok.headers['x-test-policy'], 'yes');
  for (const [url, method, status] of [['/', 'POST', 405], ['/?lang=xx', 'GET', 400], ['/?cache=wrong', 'GET', 400]] as const) { const res = await pipeline(requestInput(url, method)); tenruslAssert.equal(res.status, status); tenruslAssert.equal(JSON.parse(res.body).success, false); if (status === 405) tenruslAssert.ok(res.headers.allow); }
  const off = { ...context, config: tenruslCreateConfig({ environment: 'test', cache: { enabled: false }, rateLimit: { enabled: false } }, {}) };
  const failed = platform.tenruslCreateRequestPipeline({ context: off, handler: async () => { throw Error('internal fixture path'); } });
  const error = await failed(requestInput('/?lang=ar')); tenruslAssert.equal(error.status, 500); tenruslAssert.equal(error.headers['content-language'], 'ar'); tenruslAssert.doesNotMatch(error.body, /internal fixture path/);
  const broken = platform.tenruslCreateRequestPipeline({ context: off, handler, secureResponse: () => { throw Error('fixture'); } });
  tenruslAssert.equal((await broken(requestInput())).status, 500); tenruslAssert.equal((await broken(requestInput('/', 'HEAD'))).body, '');
});
test('Platform runtime overrides preserve edge boundary and combined deadline propagates abort', () => {
  for (const name of ['cloudflare-worker', 'cloudflare-pages', 'netlify', 'vercel'] as const) tenruslAssert.deepEqual(platform.tenruslGetPlatformConfigOverride(name), { environment: 'edge' });
  for (const name of ['node', 'bun', 'deno', 'unknown'] as const) tenruslAssert.deepEqual(platform.tenruslGetPlatformConfigOverride(name), {});
  tenruslAssert.ok(['node', 'bun', 'deno', 'netlify', 'vercel', 'cloudflare-worker', 'unknown'].includes(platform.tenruslDetectPlatform()));
  const controller = new AbortController(); const signal = platform.tenruslRequestDeadline(controller.signal, 5000); controller.abort(); tenruslAssert.equal(signal.aborted, true); tenruslAssert.equal(platform.tenruslRequestDeadline(undefined, 5000).aborted, false);
});
test('Public error factories have stable codes, safe fields and no private diagnostics', () => {
  const cases = [
    [errors.tenruslCreateMissingParameterError('q'), 400, 'MISSING_PARAMETER'],
    [errors.tenruslCreateInvalidParameterError('private input', 'q', 'fixture'), 400, 'INVALID_PARAMETER'],
    [errors.tenruslCreateInvalidIdError('provinsi', 'fixture'), 400, 'INVALID_PARAMETER'],
    [errors.tenruslCreateParentMismatchError('child', 'provinsi_id'), 400, 'INVALID_PARAMETER'],
    [errors.tenruslCreateNotFoundError('PROVINSI', 'fixture'), 404, 'NOT_FOUND'],
    [new errors.TenRuslMethodNotAllowedError('POST'), 405, 'METHOD_NOT_ALLOWED'],
    [new errors.TenRuslRateLimitError(10, 1000), 429, 'RATE_LIMITED'],
    [new errors.TenRuslInternalError('private input'), 500, 'INTERNAL_ERROR']
  ] as const;
  for (const [err, status, code] of cases) { tenruslAssert.equal(errors.tenruslGetStatusCodeFromError(err), status); const body = errors.tenruslSanitizeError(err, 'en'); tenruslAssert.equal(body.code, code); tenruslAssert.doesNotMatch(JSON.stringify(body), /private input|fixture/); tenruslAssert.equal(errors.tenruslFormatErrorForLogging(err), `[TenRuslError] ${code} (${status})`); }
  tenruslAssert.equal(errors.tenruslSanitizeError(new Error('hidden')).code, 'INTERNAL_ERROR'); tenruslAssert.equal(errors.tenruslGetStatusCodeFromError(null), 500); tenruslAssert.equal(errors.tenruslFormatErrorForLogging(null), '[TenRuslError] INTERNAL_ERROR (500)');
  tenruslAssert.equal(new errors.TenRuslValidationError('hidden', 'bad field').toApiError().field, undefined);
  tenruslAssert.equal(new errors.TenRuslError('hidden', 'SERVICE_UNAVAILABLE', 400, undefined, 'q').toApiError().field, undefined);
});
