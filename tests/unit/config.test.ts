import { test } from 'vitest';
import tenruslAssert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { tenruslCreateConfig, TENRUSL_DEFAULT_CONFIG, TENRUSL_VERSION, TENRUSL_DATA_VERSION } from '../../src/core/config.ts';
test('TenRusl defaults and immutable snapshots', () => { const tenruslConfig = tenruslCreateConfig({}, {}); tenruslAssert.equal(tenruslConfig.version, TENRUSL_VERSION); tenruslAssert.equal(tenruslConfig.dataVersion, TENRUSL_DATA_VERSION); tenruslAssert.equal(tenruslConfig.rateLimit.enabled, false); tenruslAssert.equal(tenruslConfig.cache.maxBytes, 33554432); tenruslAssert.equal(tenruslConfig.cache.maxSize, 1000); tenruslConfig.cache.ttl = 1; tenruslAssert.equal(TENRUSL_DEFAULT_CONFIG.cache.ttl, 3600); tenruslAssert.ok(Object.isFrozen(TENRUSL_DEFAULT_CONFIG.cache)); });
test('TenRusl production/edge and explicit overrides', () => { tenruslAssert.equal(tenruslCreateConfig({}, { NODE_ENV: 'production', TENRUSL_RELEASE_CHECKSUM_SHA256: 'a'.repeat(64) }).rateLimit.enabled, true); const tenruslConfig = tenruslCreateConfig({ cache: { ttl: 20 } }, { NODE_ENV: 'edge', TENRUSL_RELEASE_CHECKSUM_SHA256: 'b'.repeat(64), TENRUSL_CACHE_TTL: '10', TENRUSL_RATE_LIMIT_ENABLED: '1' }); tenruslAssert.equal(tenruslConfig.cache.ttl, 20); tenruslAssert.equal(tenruslConfig.cache.maxSize, 500); tenruslAssert.equal(tenruslConfig.rateLimit.enabled, true); });
test('TenRusl env numeric, bool, CORS and version synchronization', () => { const tenruslConfig = tenruslCreateConfig({}, { TENRUSL_CACHE_ENABLED: 'false', TENRUSL_CACHE_MAX_BYTES: '1024', TENRUSL_CACHE_MAX_SIZE: '10', TENRUSL_RATE_LIMIT_MAX_REQUESTS: '3', TENRUSL_CORS_ORIGINS: 'https://a.example, https://a.example,https://b.example', TENRUSL_DATA_VERSION: 'v2.0.0', TENRUSL_PUBLIC_DIR: './assets' }); tenruslAssert.equal(tenruslConfig.cache.enabled, false); tenruslAssert.equal(tenruslConfig.cache.maxBytes, 1024); tenruslAssert.equal(tenruslConfig.cache.maxSize, 10); tenruslAssert.equal(tenruslConfig.rateLimit.maxRequests, 3); tenruslAssert.deepEqual(tenruslConfig.cors.origins, ['https://a.example', 'https://b.example']); tenruslAssert.equal(tenruslConfig.dataDir, './assets/data/v2.0.0'); tenruslAssert.equal(tenruslConfig.customHeaders['X-TenRusl-Data-Version'], 'v2.0.0'); });
for (const [tenruslKey, tenruslValue] of [['TENRUSL_CACHE_ENABLED', 'maybe'], ['TENRUSL_CACHE_TTL', '-1'], ['TENRUSL_CACHE_TTL', '1.5'], ['TENRUSL_CACHE_MAX_BYTES', '0'], ['TENRUSL_CACHE_MAX_SIZE', '10001'], ['TENRUSL_RATE_LIMIT_MAX_ENTRIES', '1000001'], ['TENRUSL_RATE_LIMIT_WINDOW_MS', '999'], ['TENRUSL_MAX_SEARCH_RESULTS', '101'], ['TENRUSL_DATA_VERSION', '../bad'], ['NODE_ENV', 'unknown']])
  test(`TenRusl rejects ${tenruslKey}=${tenruslValue}`, () => tenruslAssert.throws(() => tenruslCreateConfig({}, { [tenruslKey]: tenruslValue })));
test('TenRusl rejects wildcard with credentials', () => tenruslAssert.throws(() => tenruslCreateConfig({ cors: { credentials: true, origins: ['*'] } }, {})));

import { TENRUSL_TEST_VERSION } from '../../vitest.config.ts';
import { tenruslRemoteAssets } from '../../adapters/cloudflare-worker/index.ts';
test('Canonical schema, distinct fixture version and production fail-closed policy', () => {
  tenruslAssert.equal(tenruslCreateConfig({}, {}).schemaVersion, 2);
  tenruslAssert.notEqual(TENRUSL_TEST_VERSION, TENRUSL_DATA_VERSION);
  tenruslAssert.equal(tenruslCreateConfig({ dataVersion: TENRUSL_TEST_VERSION }, {}).dataDir, `./public/data/${TENRUSL_TEST_VERSION}`);
  for (const environment of ['production', 'edge'] as const) tenruslAssert.throws(() => tenruslCreateConfig({ environment, releaseChecksumSha256: 'a'.repeat(64), rateLimit: { enabled: false } }, {}));
});
test('Distribution origin accepts only an HTTPS origin without credentials or path', () => {
  const credentialOrigin = new URL('https://example.invalid');
  credentialOrigin.username = 'synthetic-user';
  credentialOrigin.password = randomUUID();
  for (const value of [undefined, 'http://example.invalid', credentialOrigin.href, 'https://example.invalid/path', 'https://example.invalid/?a=1', 'https://example.invalid/#hash']) tenruslAssert.throws(() => tenruslRemoteAssets(value));
  tenruslAssert.equal(typeof tenruslRemoteAssets('https://example.invalid'), 'function');
});

test('Release pin is mandatory in production and edge, validated and propagated', () => {
  const pin = 'a'.repeat(64);
  for (const environment of ['production', 'edge'] as const) {
    tenruslAssert.throws(() => tenruslCreateConfig({ environment }, {}), /checksum/i);
    for (const invalid of ['A'.repeat(64), 'a'.repeat(63), '../bad', 'g'.repeat(64)]) tenruslAssert.throws(() => tenruslCreateConfig({ environment, releaseChecksumSha256: invalid }, {}));
    tenruslAssert.equal(tenruslCreateConfig({ environment }, { TENRUSL_RELEASE_CHECKSUM_SHA256: pin }).releaseChecksumSha256, pin);
  }
  tenruslAssert.equal(tenruslCreateConfig({ environment: 'test' }, {}).releaseChecksumSha256, undefined);
});

test('Traffic configuration precedence and invalid budget rejection', () => {
  const config = tenruslCreateConfig({ traffic: { searchConcurrency: 3 } }, { TENRUSL_SEARCH_CONCURRENCY: '1', TENRUSL_DOWNLOAD_CONCURRENCY: '1', TENRUSL_REQUEST_TIMEOUT_MS: '12000' });
  tenruslAssert.equal(config.traffic?.searchConcurrency, 3); tenruslAssert.equal(config.traffic?.downloadConcurrency, 1); tenruslAssert.equal(config.traffic?.requestTimeoutMs, 12000);
  for (const [key, value] of [['TENRUSL_SEARCH_CONCURRENCY', '0'], ['TENRUSL_DOWNLOAD_CONCURRENCY', '9'], ['TENRUSL_REQUEST_TIMEOUT_MS', '999'], ['TENRUSL_DOWNLOAD_TIMEOUT_MS', '300001'], ['TENRUSL_TRUSTED_PROXY_CIDRS', '0.0.0.0/0']]) tenruslAssert.throws(() => tenruslCreateConfig({}, { [key]: value }));
});

test('Every invalid release version and duplicate proxy wildcard fails closed', () => {
  for (const value of ['', '../v1', 'v1/other', 'v1\\other', 'v1?x=1']) {
    if (value === '') continue; tenruslAssert.throws(() => tenruslCreateConfig({ dataVersion: value }, {}));
  }
  tenruslAssert.throws(() => tenruslCreateConfig({ environment: 'production', releaseChecksumSha256: 'a'.repeat(64), cors: { credentials: true, origins: ['*'] } }, {}));
});

test('Explicit candidate configuration keeps runtime headers and directory in sync', () => {
  const config = tenruslCreateConfig({ environment: 'test', dataVersion: TENRUSL_TEST_VERSION, publicDir: './isolated' }, {});
  tenruslAssert.equal(config.dataDir, `./isolated/data/${TENRUSL_TEST_VERSION}`);
  tenruslAssert.equal(config.customHeaders['X-TenRusl-Data-Version'], TENRUSL_TEST_VERSION);
  tenruslAssert.equal(config.customHeaders['X-TenRusl-Version'], TENRUSL_VERSION);
  tenruslAssert.equal(tenruslCreateConfig({}, {}).dataVersion, 'v1.0.1-canonical.5');
});

import { tenruslValidateAssetOrigin, tenruslValidateConfig } from '../../src/core/config.ts';

test('Configuration rejects invalid direct overrides and CIDR syntax without coercion', () => {
  const baseline = () => tenruslCreateConfig({ environment: 'test' }, {});
  for (const patch of [{ appName: '' }, { prefix: '\x01' }, { version: 'invalid' }, { dataVersion: 'v1.0.0-' + 'x'.repeat(81) }, { apiVersion: 'v2' }, { schemaVersion: 99 }, { environment: 'unknown' }, { allowedMethods: [] }, { allowedMethods: ['POST'] }, { maxQueryLength: 0 }]) {
    const config = Object.assign(baseline(), patch); tenruslAssert.throws(() => tenruslValidateConfig(config), JSON.stringify(patch));
  }
  for (const field of ['cache', 'cors', 'rateLimit'] as const) { const config = baseline(); Object.assign(config[field], { enabled: 'true' }); tenruslAssert.throws(() => tenruslValidateConfig(config)); }
  for (const cidr of ['bad', '192.0.2.1/33', '192.0.2.999/24', '01.2.3.4/24', '::1/129', '1::2::3/64']) tenruslAssert.throws(() => tenruslCreateConfig({ trustedProxyCidrs: [cidr] }, {}), cidr);
  tenruslAssert.deepEqual(tenruslCreateConfig({ trustedProxyCidrs: ['2001:db8::/32', '192.0.2.0/24'] }, {}).trustedProxyCidrs, ['2001:db8::/32', '192.0.2.0/24']);
  for (const origins of [['*', 'https://example.invalid'], ['ftp://example.invalid'], ['https://example.invalid/path']]) tenruslAssert.throws(() => tenruslCreateConfig({ cors: { origins } }, {}));
  tenruslAssert.throws(() => tenruslCreateConfig({ cors: { headers: ['Invalid Header'] } }, {}));
  tenruslAssert.deepEqual(tenruslCreateConfig({}, { TENRUSL_CORS_ORIGINS: '' }).cors.origins, []);
  tenruslAssert.throws(() => tenruslCreateConfig({}, { TENRUSL_CACHE_TTL: 1 }));
  tenruslAssert.throws(() => tenruslCreateConfig({}, { TENRUSL_CACHE_TTL: '9007199254740992' }));
});

test('Immutable asset origin rejects invalid and noncanonical input and supports explicit default port', () => {
  for (const origin of [null, 123, 'x'.repeat(2049), ' https://example.invalid', 'https://example.invalid/\x01', 'invalid', 'https://example.invalid?', 'https://example.invalid#', 'https://example.invalid/path']) tenruslAssert.throws(() => tenruslValidateAssetOrigin(origin));
  tenruslAssert.equal(tenruslValidateAssetOrigin('https://example.invalid:443/'), 'https://example.invalid');
  tenruslAssert.equal(tenruslCreateConfig({}, { TENRUSL_ASSET_ORIGIN: 'https://example.invalid', TENRUSL_CORS_ENABLED: '0' }).cors.enabled, false);
});

import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { tenruslLoadLocalConfig, tenruslVerifyLocalRelease } from '../../adapters/node/index.ts';
import { TenRuslDataReader } from '../../src/core/data-reader.ts';
import { tenruslCreateFixture } from '../../vitest.config.ts';

test('Local startup configuration requires explicit production release, correct pin and safe origin', async () => {
  const root = await mkdtemp(join(tmpdir(), 'tenrusl-config-'));
  try {
    const fixture = tenruslCreateFixture(), catalog = fixture.tenruslFiles.get('checksum.json')!, pin = createHash('sha256').update(catalog).digest('hex');
    const env = { NODE_ENV: 'production', TENRUSL_DATA_VERSION: TENRUSL_TEST_VERSION, TENRUSL_RELEASE_CHECKSUM_SHA256: pin, TENRUSL_PUBLIC_DIR: root };
    const dir = join(root, 'data', TENRUSL_TEST_VERSION); await mkdir(dir, { recursive: true }); await writeFile(join(dir, 'checksum.json'), catalog);
    const development = tenruslLoadLocalConfig({ NODE_ENV: 'development', TENRUSL_DATA_VERSION: TENRUSL_TEST_VERSION, TENRUSL_PUBLIC_DIR: root, TENRUSL_RELEASE_CHECKSUM_SHA256: '' });
    tenruslAssert.equal(development.releaseChecksumSha256, undefined); tenruslAssert.doesNotThrow(() => tenruslVerifyLocalRelease(development));
    for (const mode of ['production', 'edge']) {
      const configured = { ...env, NODE_ENV: mode };
      tenruslAssert.doesNotThrow(() => tenruslVerifyLocalRelease(tenruslLoadLocalConfig(configured)));
      tenruslAssert.throws(() => tenruslLoadLocalConfig({ ...configured, TENRUSL_DATA_VERSION: undefined }), /Explicit TENRUSL_DATA_VERSION/);
      tenruslAssert.throws(() => tenruslLoadLocalConfig({ ...configured, TENRUSL_RELEASE_CHECKSUM_SHA256: '' }), /checksum/i);
      tenruslAssert.throws(() => tenruslVerifyLocalRelease(tenruslLoadLocalConfig({ ...configured, TENRUSL_RELEASE_CHECKSUM_SHA256: 'f'.repeat(64) })), /pin mismatch/);
      tenruslAssert.throws(() => tenruslVerifyLocalRelease(tenruslLoadLocalConfig({ ...configured, TENRUSL_DATA_VERSION: 'v1.0.1' })));
      tenruslAssert.throws(() => tenruslLoadLocalConfig({ ...configured, TENRUSL_ASSET_ORIGIN: 'http://example.invalid' }));
    }
    // A stale explicit directory with a valid catalog still must not serve a different version.
    const wrong = new TenRuslDataReader(tenruslCreateConfig({ environment: 'production', dataVersion: 'v1.0.1', releaseChecksumSha256: pin }, {}), fixture.tenruslStorage);
    tenruslAssert.equal((await wrong.readMeta()).status, 503);
    const valid = new TenRuslDataReader(tenruslCreateConfig({ environment: 'production', dataVersion: TENRUSL_TEST_VERSION, releaseChecksumSha256: pin }, {}), fixture.tenruslStorage);
    tenruslAssert.equal((await valid.readMeta()).success, true);
  } finally { await rm(root, { recursive: true, force: true }); }
});
