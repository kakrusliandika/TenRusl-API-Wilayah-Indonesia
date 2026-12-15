import { test } from 'vitest';
import tenruslAssert from 'node:assert/strict';
import { TenRuslSecurity, TenRuslRateLimiter, tenruslIsTrustedPeer, tenruslResolveClientIp, tenruslSanitizeId, tenruslEscapeHtml, tenruslValidateRequestHeaders } from '../../src/core/security.ts';
import { tenruslCreateConfig } from '../../src/core/config.ts';
import { TenRuslRouter } from '../../src/core/router.ts';
import { TENRUSL_TEST_VERSION, tenruslCreateFixture } from '../../vitest.config.ts';
test('TenRusl untrusted forwarded IP is ignored, trusted chain is walked', () => { tenruslAssert.equal(tenruslResolveClientIp({ 'x-forwarded-for': '8.8.8.8' }, '192.0.2.1', []), '192.0.2.1'); tenruslAssert.equal(tenruslResolveClientIp({ 'x-forwarded-for': '9.9.9.9, 203.0.113.9, 10.0.0.2' }, '10.0.0.1', ['10.0.0.0/8']), '203.0.113.9'); tenruslAssert.equal(tenruslResolveClientIp({ 'x-forwarded-for': '8.8.8.8' }, undefined, ['0.0.0.0/0']), undefined); tenruslAssert.ok(tenruslIsTrustedPeer('2001:db8::1', ['2001:db8::/32'])); tenruslAssert.ok(!tenruslIsTrustedPeer('2001:db9::1', ['2001:db8::/32'])); tenruslAssert.ok(tenruslIsTrustedPeer('::ffff:10.0.0.3', ['10.0.0.0/8'])); });
test('TenRusl rate limiter bounds active entries and expires', async () => { const tenruslLimiter = new TenRuslRateLimiter(1, 30, 1); tenruslAssert.ok(tenruslLimiter.check('192.0.2.1')); tenruslAssert.equal(tenruslLimiter.consume('192.0.2.1').allowed, false); tenruslAssert.equal(tenruslLimiter.consume('192.0.2.2').allowed, false); tenruslAssert.equal(tenruslLimiter.size, 1); await new Promise<void>(tenruslResolve => setTimeout(tenruslResolve, 60)); tenruslAssert.ok(tenruslLimiter.check('192.0.2.2')); tenruslAssert.equal(tenruslLimiter.size, 1); });
test('TenRusl CORS allowlist, methods, headers and credentials', async () => {
  const tenruslRouter = new TenRuslRouter(tenruslCreateConfig({ environment: 'test', dataVersion: TENRUSL_TEST_VERSION, cors: { origins: ['https://allowed.example'], credentials: true } }, {}), tenruslCreateFixture().tenruslStorage); for (const [tenruslOrigin, tenruslMethod, tenruslHeader, tenruslStatus] of [['https://allowed.example', 'GET', 'Accept-Language', 204], ['https://denied.example', 'GET', 'Accept-Language', 403], ['https://allowed.example', 'POST', 'Accept-Language', 403], ['https://allowed.example', 'GET', 'X-Unknown', 403]] as const) {
    const tenruslResponse = await tenruslRouter.handle({ method: 'OPTIONS', url: '/api/v1/meta', headers: { origin: tenruslOrigin, 'access-control-request-method': tenruslMethod, 'access-control-request-headers': tenruslHeader } });
    tenruslAssert.equal(tenruslResponse.status, tenruslStatus);
    tenruslAssert.match(tenruslResponse.headers.vary, /Access-Control-Request-Method/i);
    if (tenruslStatus === 204) {
      tenruslAssert.equal(tenruslResponse.body, null);
      tenruslAssert.equal(tenruslResponse.headers['access-control-allow-origin'], tenruslOrigin);
      tenruslAssert.equal(tenruslResponse.headers['access-control-allow-credentials'], 'true');
    }
  } const tenruslDenied = await tenruslRouter.handle({ method: 'GET', url: '/api/v1/meta', headers: { origin: 'https://denied.example' } }); tenruslAssert.equal(tenruslDenied.headers['access-control-allow-origin'], undefined);
});
test('TenRusl rate limit is enforced before storage, even with spoofed headers', async () => { const tenruslFixture = tenruslCreateFixture(); const tenruslRouter = new TenRuslRouter(tenruslCreateConfig({ environment: 'test', dataVersion: TENRUSL_TEST_VERSION, rateLimit: { enabled: true, maxRequests: 1, maxEntries: 1 } }, {}), tenruslFixture.tenruslStorage); const tenruslRequest = { method: 'GET', url: '/api/v1/meta', headers: {}, clientId: '192.0.2.1' }; tenruslAssert.equal((await tenruslRouter.handle(tenruslRequest)).status, 200); const tenruslReads = tenruslFixture.tenruslCalls.length; const tenruslDenied = await tenruslRouter.handle({ ...tenruslRequest, headers: { 'x-forwarded-for': '192.0.2.2' } }); tenruslAssert.equal(tenruslDenied.status, 429); tenruslAssert.ok(Number(tenruslDenied.headers['retry-after']) > 0); tenruslAssert.equal(tenruslFixture.tenruslCalls.length, tenruslReads); });
test('TenRusl security does not overwrite MIME, cache, ETag', () => { const tenruslConfig = tenruslCreateConfig({ customHeaders: { 'Content-Type': 'bad', 'Cache-Control': 'bad', 'ETag': 'bad', 'X-Test': 'ok' } }, {}); const tenruslResponse = new TenRuslSecurity(tenruslConfig).secureResponse({ method: 'GET', url: '/api/v1/download/csv', headers: {}, query: {} }, { status: 200, headers: { 'content-type': 'text/csv', 'cache-control': 'public, max-age=30', etag: '"actual"' }, body: 'csv' }); tenruslAssert.equal(tenruslResponse.headers['content-type'], 'text/csv'); tenruslAssert.equal(tenruslResponse.headers['cache-control'], 'public, max-age=30'); tenruslAssert.equal(tenruslResponse.headers.etag, '"actual"'); tenruslAssert.equal(tenruslResponse.headers['x-test'], 'ok'); tenruslAssert.equal(tenruslResponse.headers['x-content-type-options'], 'nosniff'); });
test('TenRusl validation and error redaction', async () => { tenruslAssert.throws(() => tenruslSanitizeId('xx01')); tenruslAssert.equal(tenruslEscapeHtml('<script>'), '&lt;script&gt;'); tenruslAssert.throws(() => tenruslValidateRequestHeaders({ 'x-test': 'a\r\nb' })); const tenruslFixture = tenruslCreateFixture(); tenruslFixture.tenruslFiles.set('provinsi/index.json', 'invalid /secret/internal'); const tenruslResponse = await new TenRuslRouter(tenruslCreateConfig({ environment: 'test', dataVersion: TENRUSL_TEST_VERSION }, {}), tenruslFixture.tenruslStorage).handle({ method: 'GET', url: '/api/v1/provinsi', headers: {} }); tenruslAssert.equal(tenruslResponse.status, 503); tenruslAssert.doesNotMatch(String(tenruslResponse.body), /secret|internal\/|stack/i); });

import { tenruslBuildFrontendCsp } from '../../src/core/security.ts';
import { readFile } from 'node:fs/promises';
test('Canonical sanitizer, wildcard trusted proxy rejection and weighted budget', async () => {
  for (const id of ['6201', '62011002', '620110022003', '6201100220033004']) tenruslAssert.equal(tenruslSanitizeId(id), id);
  for (const id of ['01', '0102032004', '62011000', '6201100220032001']) tenruslAssert.throws(() => tenruslSanitizeId(id));
  tenruslAssert.equal(tenruslIsTrustedPeer('192.0.2.1', ['0.0.0.0/0']), false);
  const fixture = tenruslCreateFixture(); const router = new TenRuslRouter(tenruslCreateConfig({ environment: 'test', dataVersion: TENRUSL_TEST_VERSION, rateLimit: { enabled: true, maxRequests: 26 } }, {}), fixture.tenruslStorage);
  const request = (url: string) => router.fetch(new Request('https://example.invalid/api/v1' + url), '192.0.2.10');
  for (const path of ['/search?q=Uji', '/download/csv', '/provinsi']) { const r = await request(path); tenruslAssert.equal(r.status, 200); await r.arrayBuffer(); }
  tenruslAssert.equal((await request('/health')).status, 429);
});
test('CSP permits only local frontend assets, hashes reviewed inline fixture and forbids inline attributes', async () => {
  const html = await readFile(new URL('../../public/index.html', import.meta.url), 'utf8'); const csp = await tenruslBuildFrontendCsp(html);
  tenruslAssert.match(csp, /script-src 'self'/); tenruslAssert.match(csp, /style-src 'self'/); const fixture = await tenruslBuildFrontendCsp('<script>const x=1;</script><style>body{margin:0}</style>'); tenruslAssert.match(fixture, /script-src [^;]*'sha256-/); tenruslAssert.match(fixture, /style-src [^;]*'sha256-/); tenruslAssert.match(csp, /script-src-attr 'none'/); tenruslAssert.match(csp, /style-src-attr 'none'/); tenruslAssert.doesNotMatch(csp, /unsafe-inline|unsafe-eval/);
});

test('Wide search costs ten units; scoped short search costs five; instance quotas are independent', async () => {
  const make = () => new TenRuslRouter(tenruslCreateConfig({ environment: 'test', dataVersion: TENRUSL_TEST_VERSION, rateLimit: { enabled: true, maxRequests: 15 } }, {}), tenruslCreateFixture().tenruslStorage);
  const a = make(), b = make(); const req = (r: TenRuslRouter, path: string) => r.fetch(new Request('https://example.invalid/api/v1' + path), '192.0.2.3');
  for (const path of ['/search?q=Uj', '/search?q=Uj&provinsi_id=6201']) { const response = await req(a, path); tenruslAssert.equal(response.status, 200); await response.arrayBuffer(); }
  tenruslAssert.equal((await req(a, '/provinsi')).status, 429);
  tenruslAssert.equal((await req(b, '/provinsi')).status, 200);
});

import { tenruslLeaseStream, tenruslRequestDeadline } from '../../src/core/platform.ts';
test('Shared traffic admission: bound downloads, release on cancel, and no spoofed quota escape', async () => {
  const config = tenruslCreateConfig({ environment: 'test', dataVersion: TENRUSL_TEST_VERSION, traffic: { downloadConcurrency: 1 } }, {});
  const router = new TenRuslRouter(config, tenruslCreateFixture().tenruslStorage);
  const req = () => router.fetch(new Request('https://example.invalid/api/v1/download/csv'), '192.0.2.3');
  const first = await req(); tenruslAssert.equal(first.status, 200);
  const denied = await req(); tenruslAssert.equal(denied.status, 503);
  await first.body?.cancel();
  const next = await req(); tenruslAssert.equal(next.status, 200); await next.arrayBuffer();
  const last = await req(); tenruslAssert.equal(last.status, 200); await last.body?.cancel();
});
test('Lease stream releases on abort, EOF, and repeated cancellation', async () => {
  let released = 0, cancelled = 0;
  const controller = new AbortController();
  const stream = tenruslLeaseStream(new ReadableStream<Uint8Array>({ cancel() { cancelled++; } }, { highWaterMark: 0 }), tenruslRequestDeadline(controller.signal, 1000), () => { released++; });
  const reader = stream.getReader(); controller.abort(); await tenruslAssert.rejects(() => reader.read());
  await new Promise<void>(resolve => setTimeout(resolve, 0)); tenruslAssert.equal(released, 1); tenruslAssert.equal(cancelled, 1);
  const done = tenruslLeaseStream(new ReadableStream<Uint8Array>({ start(output) { output.close(); } }), new AbortController().signal, () => { released++; });
  tenruslAssert.equal((await done.getReader().read()).done, true); tenruslAssert.equal(released, 2);
});

test('HTTP method rejection does not consume storage or return cacheable private data', async () => {
  const f = tenruslCreateFixture(); const router = new TenRuslRouter(tenruslCreateConfig({ environment: 'test', dataVersion: TENRUSL_TEST_VERSION }, {}), f.tenruslStorage);
  for (const method of ['POST', 'PUT', 'DELETE', 'PATCH', 'TRACE']) { const res = await router.handle({ method, url: '/api/v1/meta', headers: {} }); tenruslAssert.equal(res.status, 405); tenruslAssert.equal(res.headers['cache-control'], 'no-store'); }
  tenruslAssert.equal(f.tenruslCalls.length, 0);
});

test('Weighted rate limit rejects over-budget cost without consuming remaining units', () => {
  const limiter = new TenRuslRateLimiter(20, 60000, 2); const ip = '192.0.2.10';
  tenruslAssert.equal(limiter.consume(ip, 10).remaining, 10); tenruslAssert.equal(limiter.consume(ip, 11).allowed, false); tenruslAssert.equal(limiter.getRemaining(ip), 10);
  tenruslAssert.equal(limiter.consume(ip, 10).allowed, true); tenruslAssert.equal(limiter.consume(ip, 1).allowed, false); limiter.destroy(); tenruslAssert.equal(limiter.size, 0);
});

import { tenruslGetCorsHeaders, tenruslGetHstsHeader, tenruslIsOriginAllowed, tenruslExtractIpAddress, tenruslSanitizeString, tenruslIsSafeMethod } from '../../src/core/security.ts';
import type { TenRuslHeaders, TenRuslRequest } from '../../src/core/types.ts';

test('Proxy boundary rejects malformed peers, CIDRs and forwarded chains', () => {
  for (const peer of ['', '192.0.2.999', '01.2.3.4', '::invalid', '1::2::3', 'fe80::1%eth0', '1'.repeat(65)]) {
    tenruslAssert.equal(tenruslIsTrustedPeer(peer, ['192.0.2.0/24']), false, peer);
    tenruslAssert.equal(tenruslExtractIpAddress({}, peer), 'unknown', peer);
  }
  for (const cidr of ['192.0.2.0', '192.0.2.0/33', '192.0.2.0/24/1', 'bad/24', '2001:db8::/32', '192.0.2.0/xx'])
    tenruslAssert.equal(tenruslIsTrustedPeer('192.0.2.1', [cidr]), false, cidr);
  tenruslAssert.equal(tenruslIsTrustedPeer('2001:db8:0:1:2:3:4:5', ['2001:db8::/32']), true);
  tenruslAssert.equal(tenruslIsTrustedPeer('::1', ['::1/128']), true);
  const peer = '10.0.0.1', cidrs = ['10.0.0.0/8'];
  for (const chain of ['', 'bad', '1'.repeat(2049), Array(33).fill('10.0.0.2').join(',')])
    tenruslAssert.equal(tenruslResolveClientIp({ 'x-forwarded-for': chain }, peer, cidrs), peer);
  tenruslAssert.equal(tenruslResolveClientIp({ 'x-forwarded-for': '10.0.0.3, 10.0.0.2' }, peer, cidrs), '10.0.0.3');
  tenruslAssert.equal(tenruslSanitizeString('a\x00b\x7fc'), 'abc');
  tenruslAssert.equal(tenruslIsSafeMethod('head'), true);
  tenruslAssert.equal(tenruslIsSafeMethod('post'), false);
  tenruslAssert.equal(tenruslEscapeHtml('&<>"\''), '&amp;&lt;&gt;&quot;&#39;');
});

test('Header bounds apply before normalization and CORS rejects opaque origins', () => {
  const invalid: TenRuslHeaders[] = [Object.fromEntries(Array.from({ length: 101 }, (_, i) => [`x-${i}`, 'a']))];
  invalid.push({ ['x'.repeat(257)]: 'a' }, { 'x-test': Array(101).fill('x') }, { 'x-test': 'x'.repeat(16384) }, { 'x-a': 'x'.repeat(16000), 'x-b': 'x'.repeat(16000), 'x-c': 'x'.repeat(1000) }, { 'x-test': [123] as unknown as string[] }, { 'x-test': 'a\x01b' });
  for (const headers of invalid) tenruslAssert.throws(() => tenruslValidateRequestHeaders(headers));
  const accepted = tenruslValidateRequestHeaders({ 'X-Test': ['a', 'b'], 'x-test': 'c', 'x-unused': undefined });
  tenruslAssert.equal(accepted['x-test'], 'a, b, c');
  tenruslAssert.equal(accepted['x-unused'], undefined);
  const wildcard = tenruslCreateConfig({}, {}), disabled = tenruslCreateConfig({ cors: { enabled: false } }, {});
  for (const origin of ['null', 'ftp://example.invalid', 'https://example.invalid/path', 'x'.repeat(2049)]) tenruslAssert.equal(tenruslIsOriginAllowed(origin, wildcard), false);
  tenruslAssert.equal(tenruslIsOriginAllowed('https://example.invalid', disabled), false);
  tenruslAssert.deepEqual(tenruslGetCorsHeaders('https://example.invalid', disabled), {});
  tenruslAssert.equal(tenruslGetCorsHeaders(undefined, wildcard)['access-control-allow-origin'], '*');
  tenruslAssert.equal(tenruslGetCorsHeaders('', wildcard)['access-control-allow-origin'], undefined);
  tenruslAssert.deepEqual(tenruslGetHstsHeader(false), {});
  tenruslAssert.deepEqual(tenruslGetHstsHeader(true, 0), { 'strict-transport-security': 'max-age=0' });
  for (const age of [NaN, -1, 63072001, 1.5]) tenruslAssert.throws(() => tenruslGetHstsHeader(true, age));
});

test('Security admission enforces lookup and search capacities and rejects malformed preflights and bodies', () => {
  const config = tenruslCreateConfig({ environment: 'test', traffic: { lookupConcurrency: 1, searchConcurrency: 1 }, cors: { origins: ['https://example.invalid'] } }, {});
  const security = new TenRuslSecurity(config);
  const req = (url: string, method = 'GET', headers: TenRuslHeaders = {}): TenRuslRequest => ({ url, method, headers, query: {} });
  for (const url of ['/api/v1/lookup', '/api/v1/search']) {
    const lease = security.acquire(req(url));
    tenruslAssert.throws(() => security.acquire(req(url)), /concurrency/i);
    lease.release(); lease.release(); security.acquire(req(url)).release();
  }
  security.acquire(req('/api/v1/health')).release();
  for (const headers of [{ 'transfer-encoding': 'chunked' }, { 'content-length': '1' }]) tenruslAssert.throws(() => security.gate(req('/api/v1/meta', 'GET', headers), 'id'));
  tenruslAssert.throws(() => security.gate({ ...req('/api/v1/meta'), body: 'unexpected' }, 'id'));
  tenruslAssert.equal(security.gate(req('/api/v1/meta', 'GET', { 'content-length': '0' }), 'id'), null);
  const base = { 'origin': 'https://example.invalid', 'access-control-request-method': 'GET' };
  for (const headers of [{ 'access-control-request-method': 'GET' }, { origin: base.origin }, { ...base, 'access-control-request-headers': 'Accept Language' }, { ...base, 'access-control-request-headers': Array(65).fill('Accept').join(',') }])
    tenruslAssert.equal(security.gate(req('/api/v1/meta', 'OPTIONS', headers), 'id')?.status, 403);
  tenruslAssert.equal(security.gate(req('/api/v1/meta', 'OPTIONS', {}), 'id')?.status, 204);
  const secured = security.secureResponse(req('/api/v1/meta', 'POST', { 'x-invalid': '\r\n' }), { status: 405, headers: { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET' }, body: null });
  tenruslAssert.equal(secured.headers['access-control-allow-origin'], undefined);
  tenruslAssert.equal(secured.headers['access-control-allow-methods'], undefined);
});

test('Rate limiter validates configuration, shares unknown identity and reports reset state', () => {
  for (const args of [[0, 1000, 1], [1000001, 1000, 1], [1, 86400001, 1], [1, 1000, 1000001]] as const) tenruslAssert.throws(() => new TenRuslRateLimiter(...args));
  const limiter = new TenRuslRateLimiter(2, 1000, 2);
  for (const cost of [0, 0.5, 3]) tenruslAssert.throws(() => limiter.consume('unknown', cost));
  tenruslAssert.equal(limiter.getRemaining('unknown'), 2);
  tenruslAssert.equal(limiter.getResetTime('unknown'), 0);
  tenruslAssert.equal(limiter.consume('bad').remaining, 1);
  tenruslAssert.equal(limiter.getRemaining('unknown'), 1);
  tenruslAssert.ok(limiter.getResetTime('unknown') > Date.now());
  tenruslAssert.equal(limiter.consume('also-invalid').remaining, 0);
  limiter.destroy(); tenruslAssert.equal(limiter.size, 0);
});

test('Empty preflight headers fail closed, and rejected preflight still consumes quota', async () => {
  const config = tenruslCreateConfig({ environment: 'test', dataVersion: TENRUSL_TEST_VERSION, rateLimit: { enabled: true, maxRequests: 4 }, cors: { origins: ['https://allowed.example'] } }, {});
  const f = tenruslCreateFixture(), router = new TenRuslRouter(config, f.tenruslStorage);
  for (const headers of [{ origin: '' }, { 'access-control-request-method': '' }, { 'access-control-request-headers': '' }, { origin: 'https://denied.example', 'access-control-request-method': 'HEAD' }]) {
    const r = await router.handle({ method: 'OPTIONS', url: '/api/v1/meta', headers, clientId: '192.0.2.2' }); tenruslAssert.equal(r.status, 403); tenruslAssert.equal(r.headers['access-control-allow-methods'], undefined); tenruslAssert.equal(r.headers['cache-control'], 'no-store');
  }
  const denied = await router.handle({ method: 'OPTIONS', url: '/api/v1/meta', headers: {}, clientId: '192.0.2.2' }); tenruslAssert.equal(denied.status, 429); tenruslAssert.equal(f.tenruslCalls.length, 0);
});

test('Saturation does not evict active quotas; canonical IPv6 and mapped IPv4 share identities', async () => {
  const limiter = new TenRuslRateLimiter(3, 60000, 2);
  tenruslAssert.equal(limiter.consume('2001:0db8:0:0:0:0:0:1', 2).remaining, 1);
  tenruslAssert.equal(limiter.consume('::ffff:192.0.2.1', 3).allowed, true);
  for (let i = 2; i < 100; i++)tenruslAssert.equal(limiter.consume(`192.0.2.${i}`).allowed, false);
  tenruslAssert.equal(limiter.size, 2); tenruslAssert.equal(limiter.consume('2001:db8::1').remaining, 0); tenruslAssert.equal(limiter.consume('192.0.2.1').allowed, false);
  for (const [peer, cidr, expected] of [['2001:db8:7fff::1', '2001:db8::/33', true], ['2001:db8:8000::1', '2001:db8::/33', false], ['192.0.2.1', '0.0.0.0/0', false], ['2001:db8::1', '::/0', false]] as const) tenruslAssert.equal(tenruslIsTrustedPeer(peer, [cidr]), expected);
  tenruslAssert.equal(tenruslResolveClientIp({ 'x-forwarded-for': '198.51.100.2, 2001:db8::2' }, '2001:db8::1', ['2001:db8::/32']), '198.51.100.2');
  const f = tenruslCreateFixture(), router = new TenRuslRouter(tenruslCreateConfig({ environment: 'test', dataVersion: TENRUSL_TEST_VERSION, rateLimit: { enabled: true, maxRequests: 5 } }, {}), f.tenruslStorage);
  const result = await Promise.all(Array.from({ length: 16 }, (_, i) => router.fetch(new Request('https://example.invalid/api/v1/meta', { headers: { 'x-forwarded-for': `198.51.100.${i + 1}`, 'cf-connecting-ip': `203.0.113.${i + 1}` } }), '192.0.2.3')));
  tenruslAssert.equal(result.filter(r => r.status === 200).length, 5); tenruslAssert.equal(result.filter(r => r.status === 429).length, 11); await Promise.all(result.map(r => r.arrayBuffer()));
});
