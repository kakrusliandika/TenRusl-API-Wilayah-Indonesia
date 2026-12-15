import { test } from 'vitest';
import tenruslAssert from 'node:assert/strict';
import { TenRuslLRUCache, tenruslCacheKey } from '../../src/core/cache.ts';
import { TenRuslDataReader } from '../../src/core/data-reader.ts';
import { TenRuslRouter } from '../../src/core/router.ts';
import { tenruslCreateConfig } from '../../src/core/config.ts';
import { tenruslCreateFixture, TENRUSL_TEST_VERSION } from '../../vitest.config.ts';
test('TenRusl LRU eviction, serialized byte budget and immutable cache data', () => {
  const tenruslCache = new TenRuslLRUCache<{
    name: string;
  }>({ maxSize: 2, maxBytes: 1024 }); tenruslCache.set('a', { name: 'a' }); tenruslCache.set('b', { name: 'b' }); tenruslCache.get('a')!.data.name = 'mutated'; tenruslCache.set('c', { name: 'c' }); tenruslAssert.equal(tenruslCache.get('b'), null); tenruslAssert.equal(tenruslCache.get('a')?.data.name, 'a'); tenruslAssert.ok(tenruslCache.getStats().bytes <= 1024); tenruslAssert.equal(tenruslCache.set('big', { name: 'x'.repeat(2048) }), false);
});
test('TenRusl byte-based eviction even before count limit', () => { const tenruslCache = new TenRuslLRUCache<string>({ maxSize: 100, maxBytes: 600 }); tenruslAssert.ok(tenruslCache.set('a', 'a'.repeat(100))); tenruslAssert.ok(tenruslCache.set('b', 'b'.repeat(100))); tenruslAssert.equal(tenruslCache.size(), 1); tenruslAssert.ok(tenruslCache.getStats().evictions > 0); });
test('TenRusl expiry, disabled and zero TTL', async () => { const tenruslCache = new TenRuslLRUCache<string>({ ttl: 1 }); tenruslCache.set('a', 'a'); await new Promise<void>(tenruslResolve => setTimeout(tenruslResolve, 1100)); tenruslAssert.equal(tenruslCache.get('a'), null); tenruslAssert.equal(tenruslCache.set('b', 'b', 0), false); const tenruslDisabled = new TenRuslLRUCache<string>({ enabled: false }); tenruslAssert.equal((await tenruslDisabled.getOrLoad('a', async () => 'a')).cache, 'BYPASS'); tenruslAssert.equal(tenruslDisabled.size(), 0); });
test('TenRusl cache key includes version, representation, language and avoids collision', () => {
  const tenruslVariant = { version: 'v1', representation: 'json', language: 'id' }; const tenruslKey = tenruslCacheKey('region', { a: '1', b: '2' }, {}, tenruslVariant); tenruslAssert.equal(tenruslKey, tenruslCacheKey('region', { b: '2', a: '1' }, {}, tenruslVariant)); for (const tenruslPatch of [{ version: 'v2' }, { representation: 'csv' }, { language: 'en' }])
    tenruslAssert.notEqual(tenruslKey, tenruslCacheKey('region', { a: '1', b: '2' }, {}, { ...tenruslVariant, ...tenruslPatch })); tenruslAssert.notEqual(tenruslCacheKey('a:b', {}, {}), tenruslCacheKey('a', { b: '' }, {}));
});
test('TenRusl concurrent single-flight, MISS/HIT/BYPASS and clear during load', async () => { const tenruslCache = new TenRuslLRUCache<number>(); let tenruslLoads = 0; let tenruslRelease!: (tenruslValue: number) => void; const tenruslLoader = () => { tenruslLoads++; return new Promise<number>(tenruslResolve => { tenruslRelease = tenruslResolve; }); }; const tenruslA = tenruslCache.getOrLoad('a', tenruslLoader); const tenruslB = tenruslCache.getOrLoad('a', tenruslLoader); await Promise.resolve(); tenruslRelease(7); const tenruslResults = await Promise.all([tenruslA, tenruslB]); tenruslAssert.equal(tenruslLoads, 1); tenruslAssert.deepEqual(tenruslResults.map(tenruslItem => tenruslItem.cache), ['MISS', 'MISS']); tenruslAssert.equal((await tenruslCache.getOrLoad('a', async () => 99)).cache, 'HIT'); tenruslAssert.equal((await tenruslCache.getOrLoad('a', async () => 99, { bypass: true })).cache, 'BYPASS'); tenruslAssert.equal(tenruslCache.get('a')?.data, 7); const tenruslPending = tenruslCache.getOrLoad('b', tenruslLoader); await Promise.resolve(); tenruslCache.clear(); tenruslRelease(8); await tenruslPending.catch(() => undefined); tenruslAssert.equal(tenruslCache.get('b'), null); });
test('TenRusl reader deduplicates parallel index reads and honors bypass', async () => { const tenruslFixture = tenruslCreateFixture(); const tenruslReader = new TenRuslDataReader(tenruslCreateConfig({ environment: 'test', dataVersion: TENRUSL_TEST_VERSION }, {}), tenruslFixture.tenruslStorage); const tenruslReads = await Promise.all(Array.from({ length: 8 }, () => tenruslReader.readWilayahDetail('provinsi', '6201'))); tenruslAssert.ok(tenruslReads.every(tenruslItem => tenruslItem.success && tenruslItem.cache === 'MISS')); tenruslAssert.equal(tenruslFixture.tenruslCalls.length, 2); tenruslAssert.equal((await tenruslReader.readWilayahDetail('provinsi', '6201')).cache, 'HIT'); tenruslAssert.equal((await tenruslReader.readWilayahDetail('provinsi', '6201', { bypass: true })).cache, 'BYPASS'); tenruslAssert.equal(tenruslFixture.tenruslCalls.length, 4); });
test('TenRusl router conditional GET and explicit bypass', async () => {
  const tenruslRouter = new TenRuslRouter(tenruslCreateConfig({ environment: 'test', dataVersion: TENRUSL_TEST_VERSION }, {}), tenruslCreateFixture().tenruslStorage); const tenruslFirst = await tenruslRouter.handleRequest('GET', '/api/v1/provinsi/6201'); const tenruslHit = await tenruslRouter.handleRequest('GET', '/api/v1/provinsi/6201'); tenruslAssert.equal(JSON.parse(String(tenruslFirst.body)).meta.cache, 'MISS'); tenruslAssert.equal(JSON.parse(String(tenruslHit.body)).meta.cache, 'HIT'); tenruslAssert.equal(tenruslFirst.headers.etag, tenruslHit.headers.etag); const tenruslConditional = await tenruslRouter.handleRequest('GET', '/api/v1/provinsi/6201', { 'if-none-match': tenruslFirst.headers.etag }); tenruslAssert.equal(tenruslConditional.status, 304); tenruslAssert.equal(tenruslConditional.body, null); for (const tenruslQuery of ['?cache=false', '?no-cache']) {
    const tenruslBypass = await tenruslRouter.handleRequest('GET', '/api/v1/provinsi/6201' + tenruslQuery);
    tenruslAssert.equal(JSON.parse(String(tenruslBypass.body)).meta.cache, 'BYPASS');
    tenruslAssert.equal(tenruslBypass.headers['cache-control'], 'no-store');
  }
});
// Preserve ordinary regression assertions; revalidation must not disable ETag.
for (const tenruslDirective of ['no-cache', 'max-age=0'])
  test(`TenRusl regression: conditional GET revalidates ${tenruslDirective}`, async () => { const tenruslRouter = new TenRuslRouter(tenruslCreateConfig({ environment: 'test', dataVersion: TENRUSL_TEST_VERSION }, {}), tenruslCreateFixture().tenruslStorage); const tenruslFirst = await tenruslRouter.handleRequest('GET', '/api/v1/provinsi/6201'); tenruslAssert.ok(tenruslFirst.headers.etag); const tenruslResponse = await tenruslRouter.handleRequest('GET', '/api/v1/provinsi/6201', { 'cache-control': tenruslDirective, 'if-none-match': tenruslFirst.headers.etag }); tenruslAssert.equal(tenruslResponse.status, 304, 'Revalidation must not be conflated with no-store'); tenruslAssert.equal(tenruslResponse.body, null); });
test('TenRusl cache update, deletion, async provider and statistics', async () => { const tenruslCache = new TenRuslLRUCache<number>({ maxSize: 2 }); tenruslCache.set('a', 1); tenruslCache.set('b', 2); tenruslCache.set('a', 3); tenruslAssert.equal(tenruslCache.size(), 2); tenruslAssert.equal(tenruslCache.get('a')?.data, 3); tenruslAssert.equal(tenruslCache.get('missing'), null); tenruslAssert.ok(tenruslCache.getStats().hits >= 1); tenruslAssert.ok(tenruslCache.getStats().misses >= 1); const tenruslProvider = tenruslCache.asProvider(); await tenruslProvider.delete('a'); tenruslAssert.equal(await tenruslProvider.get('a'), undefined); tenruslAssert.ok(tenruslCache.has('b')); tenruslCache.clear(); tenruslAssert.equal(tenruslCache.size(), 0); });

for (const tenruslDirective of ['no-cache', 'max-age=0', 'max-age="0"'])
  test(`TenRusl revalidation refreshes storage and preserves validators: ${tenruslDirective}`, async () => {
    const tenruslFixture = tenruslCreateFixture();
    const tenruslRouter = new TenRuslRouter(tenruslCreateConfig({ environment: 'test', dataVersion: TENRUSL_TEST_VERSION }, {}), tenruslFixture.tenruslStorage);
    const tenruslUrl = '/api/v1/provinsi/6201';
    const tenruslFirst = await tenruslRouter.handleRequest('GET', tenruslUrl);
    const tenruslBefore = tenruslFixture.tenruslCalls.length;
    const tenruslHead = await tenruslRouter.handleRequest('HEAD', tenruslUrl, { 'cache-control': tenruslDirective, 'if-none-match': tenruslFirst.headers.etag });
    tenruslAssert.equal(tenruslHead.status, 304);
    tenruslAssert.equal(tenruslHead.body, null);
    tenruslAssert.ok(tenruslFixture.tenruslCalls.length > tenruslBefore);
    const tenruslUnmatched = await tenruslRouter.handleRequest('GET', tenruslUrl, { 'cache-control': tenruslDirective, 'if-none-match': '"different"' });
    tenruslAssert.equal(tenruslUnmatched.status, 200);
    tenruslAssert.equal(tenruslUnmatched.headers.etag, tenruslFirst.headers.etag);
    tenruslAssert.equal(JSON.parse(String(tenruslUnmatched.body)).meta.cache, 'BYPASS');
    tenruslAssert.notEqual(tenruslUnmatched.headers['cache-control'], 'no-store');
  });
test('TenRusl explicit no-store still bypasses application cache and preserves no-store policy', async () => {
  const tenruslRouter = new TenRuslRouter(tenruslCreateConfig({ environment: 'test', dataVersion: TENRUSL_TEST_VERSION }, {}), tenruslCreateFixture().tenruslStorage);
  const tenruslResponse = await tenruslRouter.handleRequest('GET', '/api/v1/provinsi/6201', { 'cache-control': 'no-store' });
  tenruslAssert.equal(tenruslResponse.status, 200);
  tenruslAssert.equal(tenruslResponse.headers['cache-control'], 'no-store');
  tenruslAssert.equal(tenruslResponse.headers.etag, undefined);
});

import { createHash } from 'node:crypto';
test('Pinned catalog memoization and bypass detect mutation without contaminating cached data', async () => {
  const f = tenruslCreateFixture(); const pin = createHash('sha256').update(f.tenruslFiles.get('checksum.json')!).digest('hex');
  const reader = new TenRuslDataReader(tenruslCreateConfig({ environment: 'test', dataVersion: TENRUSL_TEST_VERSION, releaseChecksumSha256: pin }, {}), f.tenruslStorage);
  const results = await Promise.all(Array.from({ length: 8 }, () => reader.readWilayahDetail('provinsi', '6201')));
  tenruslAssert.ok(results.every(r => r.success)); tenruslAssert.equal(f.tenruslCalls.filter(k => k === 'checksum.json').length, 1);
  const original = f.tenruslFiles.get('checksum.json')!; f.tenruslFiles.set('checksum.json', original + ' ');
  tenruslAssert.equal((await reader.readWilayahDetail('provinsi', '6201', { bypass: true })).status, 503);
  tenruslAssert.equal((await reader.readWilayahDetail('provinsi', '6201')).success, true);
  reader.clearCache(); tenruslAssert.equal((await reader.readWilayahDetail('provinsi', '6201')).status, 503);
});

test('Arabic cache keys isolate release and representation without collisions', () => {
  const cache = new TenRuslLRUCache<string>({ maxSize: 4, maxBytes: 4096 }); const key = (version: string, language: string) => tenruslCacheKey('lookup', { kode_pos: '00124' }, {}, { version, representation: 'json', language });
  for (const [v, l] of [['v1', 'ar'], ['v1', 'id'], ['v2', 'ar'], ['v2', 'id']]) tenruslAssert.ok(cache.set(key(v, l), v + l));
  for (const [v, l] of [['v1', 'ar'], ['v1', 'id'], ['v2', 'ar'], ['v2', 'id']]) tenruslAssert.equal(cache.get(key(v, l))?.data, v + l);
});

test('Oversized entries are not cached and aborted bypass does not invoke loader', async () => {
  const cache = new TenRuslLRUCache<string>({ maxSize: 2, maxBytes: 256 }); tenruslAssert.equal(cache.set('huge', 'a'.repeat(4096)), false); tenruslAssert.equal(cache.size(), 0);
  const controller = new AbortController(); controller.abort(); let calls = 0;
  await tenruslAssert.rejects(() => cache.getOrLoad('abort', async () => { calls++; return 'x'; }, { bypass: true, signal: controller.signal })); tenruslAssert.equal(calls, 0);
});

import * as cacheTools from '../../src/core/cache.ts';
import { tenruslCacheControl, tenruslGetCacheControlHeader } from '../../src/core/utils/cache-control.ts';
import { tenruslGenerateETag, tenruslHasMatchingETag, tenruslRepresentationETag } from '../../src/core/utils/etag.ts';
test('Cache middleware, warming and compatibility keys share one bounded store', async () => {
  const cache = new TenRuslLRUCache<number>({ maxSize: 3 }); const ctx = { key: 'a', use: true }; let loads = 0;
  const middleware = cacheTools.tenruslCreateCacheMiddleware({ cache, keyGenerator: (c: typeof ctx) => c.key, condition: c => c.use });
  const loader = async () => ++loads;
  tenruslAssert.equal(await middleware(ctx, loader), 1); tenruslAssert.equal(await middleware(ctx, loader), 1); tenruslAssert.equal(loads, 1);
  ctx.use = false; tenruslAssert.equal(await middleware(ctx, loader), 2); tenruslAssert.equal(cache.get('a')?.data, 1);
  tenruslAssert.equal(await cacheTools.tenruslWarmCache(cache, ['b', 'c'], async key => key.length), 2); tenruslAssert.deepEqual(cache.keys(), ['a', 'b', 'c']);
  tenruslAssert.equal(await cacheTools.tenruslWarmCache(cache, ['d'], async () => 4, 0), 0);
  const memory = cacheTools.tenruslCreateCache(tenruslCreateConfig({ environment: 'test' }, {})); await memory.set('a', 1); tenruslAssert.equal((await memory.get('a'))?.data, 1); tenruslAssert.ok(await memory.delete('a')); await memory.clear(); memory.destroy();
  tenruslAssert.notEqual(cacheTools.tenruslWilayahCacheKey('provinsi'), cacheTools.tenruslWilayahDetailCacheKey('provinsi', '6201')); tenruslAssert.notEqual(cacheTools.tenruslSearchCacheKey('abc'), cacheTools.tenruslDownloadCacheKey('json'));
});
test('Cache validates byte/key/ETag limits and rejects excess single-flight work without stale values', async () => {
  for (const opts of [{ maxSize: 0 }, { maxBytes: 0 }, { ttl: -1 }, { maxInflight: 0 }, { maxWaiters: 0 }]) tenruslAssert.throws(() => new TenRuslLRUCache(opts), RangeError);
  const cache = new TenRuslLRUCache<number>({ maxInflight: 1, maxWaiters: 1 }); tenruslAssert.equal(cache.set('x'.repeat(4097), 1), false); tenruslAssert.equal(cache.set('x', 1, 10, 'x'.repeat(1025)), false); tenruslAssert.throws(() => cache.set('x', 1, -1), RangeError);
  let resolve!: (value: number) => void; const pending = cache.getOrLoad('x', () => new Promise<number>(r => { resolve = r; })); await Promise.resolve();
  await tenruslAssert.rejects(cache.getOrLoad('x', async () => 2)); await tenruslAssert.rejects(cache.getOrLoad('y', async () => 2)); await tenruslAssert.rejects(cache.getOrLoad('y', async () => 2, { bypass: true }));
  const rejected = tenruslAssert.rejects(pending); cache.set('x', 3); resolve(1); await rejected; tenruslAssert.equal(cache.get('x')?.data, 3);
  const controller = new AbortController(); controller.abort(); await tenruslAssert.rejects(cacheTools.tenruslAwaitSignal(Promise.resolve(1), controller.signal));
  tenruslAssert.equal(cacheTools.tenruslWantsForceCache({ 'Cache-Control': 'only-if-cached' }), true); tenruslAssert.equal(cacheTools.tenruslWantsForceCache({}), false); tenruslAssert.equal(cacheTools.tenruslGetMaxAge({ 'Cache-Control': 'max-age="42"' }), 42); for (const v of ['max-age', 'max-age=invalid', 'max-age=99999999999999999999']) tenruslAssert.equal(cacheTools.tenruslGetMaxAge({ 'Cache-Control': v }), null);
});
test('Cache policy and weak representation validators reject malformed boundary values', async () => {
  for (const kind of ['health', 'error'] as const) tenruslAssert.equal(tenruslCacheControl({ kind }), 'no-store');
  tenruslAssert.equal(tenruslCacheControl({ kind: 'data', enabled: false }), 'no-store'); tenruslAssert.equal(tenruslCacheControl({ kind: 'data', bypass: true }), 'no-store');
  tenruslAssert.equal(tenruslGetCacheControlHeader(10, false), 'private, max-age=10, must-revalidate');
  tenruslAssert.equal(tenruslCacheControl({ kind: 'download', clientTtl: 10, immutable: true }), 'public, max-age=10, s-maxage=10, immutable');
  tenruslAssert.equal(tenruslCacheControl({ kind: 'metadata', clientTtl: 0, edgeTtl: 1, immutable: true }), 'public, max-age=0, s-maxage=1, must-revalidate');
  for (const n of [-1, 1.5, 31536001, Infinity]) tenruslAssert.throws(() => tenruslCacheControl({ kind: 'data', clientTtl: n }), RangeError);
  const tag = tenruslGenerateETag({ id: 1 }); tenruslAssert.equal(tag, tenruslGenerateETag({ id: 1 })); tenruslAssert.notEqual(tag, tenruslGenerateETag(undefined)); tenruslAssert.equal(tenruslHasMatchingETag(tag.replace('W/', ''), tag), true); tenruslAssert.equal(tenruslHasMatchingETag('*', tag), true);
  for (const v of [undefined, 'bad', tag + ',bad', 'x'.repeat(16385)]) tenruslAssert.equal(tenruslHasMatchingETag(v, tag), false); tenruslAssert.equal(tenruslHasMatchingETag('*', 'invalid'), false);
  tenruslAssert.notEqual(await tenruslRepresentationETag('{}', 'id'), await tenruslRepresentationETag('{}', 'en'));
});

test('Pinned HEAD cache and conditional GET cannot conceal mutated payload or catalog', async () => {
  const f = tenruslCreateFixture(), pin = createHash('sha256').update(f.tenruslFiles.get('checksum.json')!).digest('hex');
  const router = new TenRuslRouter(tenruslCreateConfig({ environment: 'test', dataVersion: TENRUSL_TEST_VERSION, releaseChecksumSha256: pin }, {}), f.tenruslStorage);
  const path = '/api/v1/download/csv', key = 'download/all.csv';
  const head = await router.handleRequest('HEAD', path); tenruslAssert.equal(head.status, 200); tenruslAssert.ok(head.headers.etag); tenruslAssert.equal(f.tenruslCalls.filter(k => k === key).length, 0);
  const head304 = await router.handleRequest('HEAD', path, { 'if-none-match': head.headers.etag }); tenruslAssert.equal(head304.status, 304); tenruslAssert.equal(head304.headers['repr-digest'], head.headers['repr-digest']);
  const get304 = await router.handleRequest('GET', path, { 'if-none-match': head.headers.etag }); tenruslAssert.equal(get304.status, 304); tenruslAssert.ok(f.tenruslCalls.filter(k => k === key).length >= 2); tenruslAssert.equal(get304.headers['content-digest'], undefined);
  const text = f.tenruslFiles.get(key)!; f.tenruslFiles.set(key, 'X' + text.slice(1));
  const corrupt = await router.handleRequest('GET', path, { 'if-none-match': head.headers.etag }); tenruslAssert.equal(corrupt.status, 503); tenruslAssert.equal(corrupt.headers['cache-control'], 'no-store'); tenruslAssert.equal(corrupt.headers['repr-digest'], undefined);
  f.tenruslFiles.set('checksum.json', '{}');
  const fresh = await router.handleRequest('HEAD', path, { 'cache-control': 'no-cache', 'if-none-match': head.headers.etag }); tenruslAssert.equal(fresh.status, 503); tenruslAssert.equal(fresh.headers.etag, undefined);
  const wrongVersion = new TenRuslRouter(tenruslCreateConfig({ environment: 'test', dataVersion: 'v0.0.0-fixture.2', releaseChecksumSha256: pin }, {}), tenruslCreateFixture().tenruslStorage);
  tenruslAssert.equal((await wrongVersion.handleRequest('HEAD', path)).status, 503);
});

test('Cache stampede: cancellation of one waiter does not poison surviving waiter', async () => {
  const cache = new TenRuslLRUCache<number>({ maxInflight: 1, maxWaiters: 32 }); let resolve!: (n: number) => void, loads = 0;
  const loader = () => { loads++; return new Promise<number>(r => { resolve = r; }); }; const controller = new AbortController();
  const first = cache.getOrLoad('release-a', loader, { signal: controller.signal }); const rest = Array.from({ length: 16 }, () => cache.getOrLoad('release-a', loader));
  await Promise.resolve(); const rejected = tenruslAssert.rejects(first); controller.abort(); resolve(7); await rejected; tenruslAssert.ok((await Promise.all(rest)).every(r => r.data === 7)); tenruslAssert.equal(loads, 1); tenruslAssert.equal(cache.get('release-a')?.data, 7); tenruslAssert.equal(cache.get('release-b'), null);
});
