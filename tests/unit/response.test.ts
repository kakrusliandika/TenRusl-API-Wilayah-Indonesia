import { test } from 'vitest';
import tenruslAssert from 'node:assert/strict';
import { tenruslBuildHttpResponse, tenruslBuildSuccessResponse, tenruslBuildStreamingResponse, tenruslBuildDownloadMetadataResponse, tenruslFinalizeHttpResponse, tenruslErrorResponse, tenruslToHttpFetchResponse } from '../../src/core/response.ts';
import { tenruslCreateConfig } from '../../src/core/config.ts';
import type { TenRuslApiResponseMeta, TenRuslRequest } from '../../src/core/types.ts';
import { TENRUSL_TEST_VERSION } from '../../vitest.config.ts';
const tenruslConfig = tenruslCreateConfig({ environment: 'test', dataVersion: TENRUSL_TEST_VERSION }, {});
const tenruslRequest: TenRuslRequest = { method: 'GET', url: '/api/v1/provinsi/6201', headers: {}, query: {} };
const tenruslMeta: TenRuslApiResponseMeta = { app: 'TenRusl', prefix: 'TenRusl', version: '1.0.1', data_version: TENRUSL_TEST_VERSION, endpoint: '/api/v1/provinsi/6201', language: 'id', cache: 'MISS', source: 'fixture' };
const tenruslBuild = (tenruslPatch: Partial<TenRuslApiResponseMeta> = {}) => tenruslBuildHttpResponse(tenruslBuildSuccessResponse({ id: '6201' }, { ...tenruslMeta, ...tenruslPatch }), tenruslConfig);
test('TenRusl first GET ETag, weak comparison, wildcard and HEAD', async () => {
  const tenruslFirst = await tenruslFinalizeHttpResponse(tenruslRequest, tenruslBuild()); tenruslAssert.match(tenruslFirst.headers.etag, /^W\/"/); for (const tenruslTag of [tenruslFirst.headers.etag, tenruslFirst.headers.etag.replace('W/', ''), '"other", ' + tenruslFirst.headers.etag, '*']) {
    const tenruslResult = await tenruslFinalizeHttpResponse({ ...tenruslRequest, headers: { 'If-None-Match': tenruslTag } }, tenruslBuild({ cache: 'HIT' }));
    tenruslAssert.equal(tenruslResult.status, 304);
    tenruslAssert.equal(tenruslResult.body, null);
    tenruslAssert.equal(tenruslToHttpFetchResponse(tenruslResult).body, null);
  } const tenruslHead = await tenruslFinalizeHttpResponse({ ...tenruslRequest, method: 'HEAD' }, tenruslBuild()); tenruslAssert.equal(tenruslHead.body, null); tenruslAssert.equal(tenruslHead.headers.etag, tenruslFirst.headers.etag);
});
test('TenRusl language variants and nonmatching ETag', async () => { const tenruslId = await tenruslFinalizeHttpResponse(tenruslRequest, tenruslBuild()); const tenruslEn = await tenruslFinalizeHttpResponse({ ...tenruslRequest, headers: { 'If-None-Match': tenruslId.headers.etag } }, tenruslBuild({ language: 'en' })); tenruslAssert.equal(tenruslEn.status, 200); tenruslAssert.notEqual(tenruslEn.headers.etag, tenruslId.headers.etag); tenruslAssert.equal(tenruslEn.headers['content-language'], 'en'); tenruslAssert.match(tenruslEn.headers.vary, /Accept-Language/i); });
test('TenRusl 204/304 serialization and streaming HEAD cancellation', async () => {
  for (const tenruslStatus of [204, 304]) {
    const tenruslResult = await tenruslFinalizeHttpResponse(tenruslRequest, { status: tenruslStatus, headers: { 'content-type': 'application/json', 'content-length': '4' }, body: 'test' });
    tenruslAssert.equal(tenruslResult.body, null);
    tenruslAssert.equal(tenruslResult.headers['content-length'], undefined);
    tenruslAssert.equal(tenruslToHttpFetchResponse(tenruslResult).body, null);
  } let tenruslCanceled = false; const tenruslStream = new ReadableStream<Uint8Array>({ cancel() { tenruslCanceled = true; } }); const tenruslHead = await tenruslFinalizeHttpResponse({ ...tenruslRequest, method: 'HEAD' }, tenruslBuildStreamingResponse(tenruslStream, 'text/csv', tenruslConfig)); tenruslAssert.equal(tenruslHead.body, null); tenruslAssert.ok(tenruslCanceled);
});
test('TenRusl CSV/NDJSON MIME and download header, no fabricated ETag', async () => {
  for (const [tenruslFormat, tenruslMime] of [['csv', 'text/csv'], ['ndjson', 'application/x-ndjson']]) {
    const tenruslResponse = await tenruslFinalizeHttpResponse(tenruslRequest, tenruslBuildStreamingResponse(new Response('payload').body!, tenruslMime, tenruslConfig, { filename: `all.${tenruslFormat}` }));
    tenruslAssert.equal(tenruslResponse.headers['content-type'], tenruslMime);
    tenruslAssert.equal(tenruslResponse.headers['content-disposition'], `attachment; filename="all.${tenruslFormat}"`);
    tenruslAssert.equal(tenruslResponse.headers.etag, undefined);
    tenruslAssert.equal(await tenruslToHttpFetchResponse(tenruslResponse).text(), 'payload');
  }
});
test('TenRusl localized safe errors and health/no-store policy', async () => { const tenruslId = tenruslErrorResponse(new Error('/private/secret'), tenruslConfig, 'id'); const tenruslEn = tenruslErrorResponse(new Error('/private/secret'), tenruslConfig, 'en'); tenruslAssert.equal(tenruslEn.status, 500); tenruslAssert.notEqual(tenruslId.body, tenruslEn.body); tenruslAssert.doesNotMatch(String(tenruslEn.body), /private|secret/); tenruslAssert.equal(tenruslEn.headers['content-language'], 'en'); tenruslAssert.equal(tenruslEn.headers['cache-control'], 'no-store'); const tenruslHealth = await tenruslFinalizeHttpResponse(tenruslRequest, tenruslBuildHttpResponse(tenruslBuildSuccessResponse({}, tenruslMeta), tenruslConfig, { kind: 'health' })); tenruslAssert.equal(tenruslHealth.headers['cache-control'], 'no-store'); tenruslAssert.equal(tenruslHealth.headers.etag, undefined); });

test('Verified digest headers, no-transform and stream failure are preserved', async () => {
  const digest = 'sha-256=:' + Buffer.alloc(32).toString('base64') + ':';
  const stream = new ReadableStream<Uint8Array>({ pull(controller) { controller.error(new Error('synthetic corruption')); } });
  const response = await tenruslFinalizeHttpResponse(tenruslRequest, tenruslBuildStreamingResponse(stream, 'text/csv', tenruslConfig, { contentDigest: digest }));
  tenruslAssert.equal(response.headers['content-digest'], digest); tenruslAssert.equal(response.headers['repr-digest'], digest);
  tenruslAssert.match(response.headers['cache-control'], /no-transform/);
  await tenruslAssert.rejects(() => tenruslToHttpFetchResponse(response).arrayBuffer());
  tenruslAssert.throws(() => tenruslBuildStreamingResponse(new Response('x').body!, 'text/csv', tenruslConfig, { contentDigest: 'invalid' }));
});

test('Arabic representation conditional response cannot reuse Indonesian ETag', async () => {
  const id = await tenruslFinalizeHttpResponse(tenruslRequest, tenruslBuild()); const ar = await tenruslFinalizeHttpResponse({ ...tenruslRequest, headers: { 'if-none-match': id.headers.etag } }, tenruslBuild({ language: 'ar' }));
  tenruslAssert.equal(ar.status, 200); tenruslAssert.equal(ar.headers['content-language'], 'ar'); tenruslAssert.notEqual(ar.headers.etag, id.headers.etag);
  const repeat = await tenruslFinalizeHttpResponse({ ...tenruslRequest, headers: { 'if-none-match': ar.headers.etag } }, tenruslBuild({ language: 'ar', cache: 'HIT' })); tenruslAssert.equal(repeat.status, 304); tenruslAssert.equal(repeat.body, null);
});

import { tenruslBuildErrorResponse, tenruslBuildNotModifiedResponse, tenruslMergeVary } from '../../src/core/response.ts';

test('HTTP finalization removes forbidden body metadata and preserves semantic representation', async () => {
  const headers = { vary: ' , Accept-Encoding, accept-language' }; tenruslMergeVary(headers, 'Accept-Language', 'Origin'); tenruslAssert.equal(headers.vary, 'Accept-Encoding, Accept-Language, Origin');
  tenruslMergeVary(headers, '*'); tenruslAssert.equal(headers.vary, '*');
  const error = tenruslBuildHttpResponse(tenruslBuildErrorResponse(new Error('synthetic')), tenruslConfig);
  tenruslAssert.equal(error.status, 400); tenruslAssert.equal(error.headers['content-language'], undefined);
  const noContent = tenruslBuildHttpResponse(tenruslBuildSuccessResponse({}, tenruslMeta), tenruslConfig, { status: 205 }); tenruslAssert.equal(noContent.body, null);
  const tag = '"test"'; tenruslAssert.deepEqual(tenruslBuildNotModifiedResponse(tag, { 'X-Test': 'ok' }), { status: 304, headers: { 'x-test': 'ok', etag: tag }, body: null });
  const invalidFilename = new Response('fixture').body!; tenruslAssert.throws(() => tenruslBuildStreamingResponse(invalidFilename, 'text/csv', tenruslConfig, { filename: '../invalid.csv' })); await invalidFilename.cancel();
  const stream = tenruslBuildStreamingResponse(new Response('fixture').body!, 'text/csv', tenruslConfig, { etag: 'invalid' }); tenruslAssert.equal(stream.headers.etag, undefined);
  const noCache = await tenruslFinalizeHttpResponse(tenruslRequest, { status: 200, headers: { etag: tag }, body: 'fixture' }); tenruslAssert.equal(noCache.headers['cache-control'], 'no-store'); tenruslAssert.equal(noCache.headers.etag, undefined);
  const post = await tenruslFinalizeHttpResponse({ ...tenruslRequest, method: 'POST' }, tenruslBuild()); tenruslAssert.equal(post.headers.etag, undefined);
  const finalized = await tenruslFinalizeHttpResponse({ ...tenruslRequest, headers: { 'if-none-match': '*' } }, stream); tenruslAssert.equal(finalized.status, 304); tenruslAssert.equal(finalized.body, null);
});

test('Authenticated metadata-only response preserves representation digest for HEAD and 304, never content digest', async () => {
  const digest = 'sha-256=:' + Buffer.alloc(32, 1).toString('base64') + ':', etag = 'W/"sha256-fixture"';
  for (const method of ['HEAD', 'GET']) {
    const r = await tenruslFinalizeHttpResponse({ ...tenruslRequest, method, headers: { 'if-none-match': etag } }, (method === 'HEAD' ? tenruslBuildDownloadMetadataResponse('text/csv', tenruslConfig, { etag, contentDigest: digest, filename: 'all.csv' }) : tenruslBuildStreamingResponse(new ReadableStream<Uint8Array>({ start(c) { c.close(); } }), 'text/csv', tenruslConfig, { etag, contentDigest: digest, filename: 'all.csv' })));
    tenruslAssert.equal(r.status, 304); tenruslAssert.equal(r.body, null); tenruslAssert.equal(r.headers['repr-digest'], digest); tenruslAssert.equal(r.headers['content-digest'], undefined); tenruslAssert.equal(r.headers['content-type'], undefined);
  }
  const head = await tenruslFinalizeHttpResponse({ ...tenruslRequest, method: 'HEAD' }, tenruslBuildDownloadMetadataResponse('text/csv', tenruslConfig, { etag, contentDigest: digest, filename: 'all.csv' }));
  tenruslAssert.equal(head.status, 200); tenruslAssert.equal(head.body, null); tenruslAssert.equal(head.headers['content-digest'], undefined); tenruslAssert.equal(head.headers['repr-digest'], digest); tenruslAssert.equal(head.headers['content-type'], 'text/csv');
});
