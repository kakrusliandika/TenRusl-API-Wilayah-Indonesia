import { test } from 'vitest';
import { readFileSync } from 'node:fs';
import tenruslAssert from 'node:assert/strict';
import { TenRuslSearchService } from '../../src/core/search.ts';
import { createHash } from 'node:crypto';
import { TenRuslDataReader, tenruslBuildSearchSignature, tenruslMayMatchSearchSignature } from '../../src/core/data-reader.ts';
import { tenruslCreateConfig } from '../../src/core/config.ts';
import { TENRUSL_TEST_VERSION, tenruslCreateFixture, tenruslRowsFixture } from '../../vitest.config.ts';
test('TenRusl exact ID, ranking, tie order and limit', () => { const tenruslRows = Object.values(tenruslRowsFixture()).flat(); const tenruslService = new TenRuslSearchService(); const tenruslExact = tenruslService.search(tenruslRows, '6201100220033004', 'all', 2); tenruslAssert.equal(tenruslExact.items[0].id, '6201100220033004'); tenruslAssert.equal(tenruslExact.items[0].path, '01.02.03.2004'); tenruslAssert.equal(tenruslExact.items[0].apiPath, '/api/v1/kelurahan/6201100220033004'); const tenruslA = tenruslService.search(tenruslRows, 'Uji', 'all', 3); tenruslAssert.equal(tenruslA.items.length, 3); tenruslAssert.equal(tenruslA.total, 9); tenruslAssert.equal(tenruslA.items[0].id, '6201'); tenruslAssert.deepEqual(tenruslA, tenruslService.search([...tenruslRows].reverse(), 'Uji', 'all', 3)); });
test('TenRusl Unicode and level/parent filters', () => { const tenruslService = new TenRuslSearchService(); const tenruslRows = Object.values(tenruslRowsFixture()).flat(); tenruslAssert.equal(tenruslService.search(tenruslRows, 'cafe\u0301', 'kelurahan', 1).items[0].id, '6201100220033005'); const tenruslResult = tenruslService.search(tenruslRows, 'Uji', 'kelurahan', 10, { parents: { provinsi_id: '6201' } }); tenruslAssert.equal(tenruslResult.total, 2); tenruslAssert.ok(tenruslResult.items.every(tenruslItem => tenruslItem.provinsi_id === '6201' && tenruslItem.level === 'kelurahan')); });
test('TenRusl query and resource budget fail closed', () => {
  const tenruslRows = Object.values(tenruslRowsFixture()).flat(); const tenruslService = new TenRuslSearchService(3, { maxRows: 2 }); tenruslAssert.throws(() => tenruslService.search(tenruslRows, 'Uji', 'all', 1)); tenruslAssert.throws(() => new TenRuslSearchService(3, { maxBytes: 10 }).search(tenruslRows, 'Uji', 'all', 1)); for (const tenruslQuery of ['', '\uFFFD', 'x'.repeat(101)])
    tenruslAssert.throws(() => new TenRuslSearchService().search(tenruslRows, tenruslQuery)); tenruslAssert.throws(() => new TenRuslSearchService().search(tenruslRows, 'Uji', 'all', 1, { parents: { provinsi_id: '6202', kabupaten_id: '62011002' } }));
});
test('TenRusl streaming search and direct parent shard, cancellation', async () => { const tenruslFixture = tenruslCreateFixture(); const tenruslReader = new TenRuslDataReader(tenruslCreateConfig({ environment: 'test', dataVersion: TENRUSL_TEST_VERSION }, {}), tenruslFixture.tenruslStorage); const tenruslSearch = new TenRuslSearchService(); const tenruslCold = await tenruslSearch.searchFromReader(tenruslReader, 'Uji', 'all', 3); tenruslAssert.equal(tenruslCold.cache, 'MISS'); tenruslAssert.equal(tenruslCold.total, 9); tenruslAssert.equal((await tenruslSearch.searchFromReader(tenruslReader, 'Uji', 'all', 3)).cache, 'HIT'); tenruslFixture.tenruslCalls.length = 0; const tenruslFiltered = await tenruslSearch.searchFromReader(tenruslReader, 'Uji', 'kelurahan', 3, { parents: { provinsi_id: '6201', kabupaten_id: '62011002', kecamatan_id: '620110022003' } }); tenruslAssert.equal(tenruslFiltered.total, 2); tenruslAssert.ok(!tenruslFixture.tenruslCalls.includes('download/all.ndjson')); const tenruslController = new AbortController(); tenruslController.abort(); await tenruslAssert.rejects(() => tenruslSearch.searchFromReader(tenruslReader, 'Uji', 'all', 3, { signal: tenruslController.signal })); });
test('TenRusl missing, truncated or duplicate search shard fails closed', async () => {
  for (const mode of ['missing', 'truncated', 'duplicate']) {
    const fixture = tenruslCreateFixture(); const key = 'search/6201/kelurahan-0.json';
    if (mode === 'missing') fixture.tenruslFiles.delete(key);
    else if (mode === 'truncated') fixture.tenruslFiles.set(key, '[');
    else {
      const rows = JSON.parse(fixture.tenruslFiles.get(key)!); rows[1] = rows[0];
      const content = JSON.stringify(rows) + '\n'; fixture.tenruslFiles.set(key, content);
      const meta = JSON.parse(fixture.tenruslFiles.get('meta.json')!); meta.search_shards.find((entry: { path: string }) => entry.path === key).bytes = Buffer.byteLength(content); fixture.tenruslFiles.set('meta.json', JSON.stringify(meta) + '\n');
      const checksums = JSON.parse(fixture.tenruslFiles.get('checksum.json')!); for (const k of [key, 'meta.json']) checksums[k] = createHash('sha256').update(fixture.tenruslFiles.get(k)!).digest('hex'); fixture.tenruslFiles.set('checksum.json', JSON.stringify(checksums));
    }
    const reader = new TenRuslDataReader(tenruslCreateConfig({ environment: 'test', dataVersion: TENRUSL_TEST_VERSION }, {}), fixture.tenruslStorage);
    await tenruslAssert.rejects(() => new TenRuslSearchService().searchFromReader(reader, 'Uji', 'all', 3));
  }
});
test('TenRusl empty dataset, no match and descending score', () => { const tenruslSearch = new TenRuslSearchService(); tenruslAssert.deepEqual(tenruslSearch.search([], 'Uji').items, []); const tenruslRows = Object.values(tenruslRowsFixture()).flat(); tenruslAssert.equal(tenruslSearch.search(tenruslRows, 'unmatched').total, 0); const tenruslItems = tenruslSearch.search(tenruslRows, 'UJI').items; tenruslAssert.ok(tenruslItems.every((tenruslItem, tenruslIndex) => tenruslIndex === 0 || tenruslItem.score <= tenruslItems[tenruslIndex - 1].score)); });

test('Exact official codes, BPS, alias, postal array, same name and Bloom filter', () => {
  const rows = Object.values(tenruslRowsFixture()).flat(); const search = new TenRuslSearchService();
  for (const q of ['01.02.03.2004', '0102032004', 'ALIAS UJI', '00123', '00124']) tenruslAssert.equal(search.search(rows, q, 'kelurahan', 1).items[0].id, '6201100220033004');
  const same = search.search(rows, 'UJI BARAT', 'all', 10); tenruslAssert.equal(same.total, 4); tenruslAssert.equal(new Set(same.items.map(x => x.id)).size, 4);
  const sig = tenruslBuildSearchSignature(tenruslRowsFixture().kelurahan); for (const q of ['ALIAS UJI', '00124', '6201100220033004']) tenruslAssert.ok(tenruslMayMatchSearchSignature(sig, q));
  tenruslAssert.equal(tenruslMayMatchSearchSignature(sig, 'zzzz-unmatched'), false);
});

test('Short query scoped results, normalized cache and deterministic ordering', async () => {
  const f = tenruslCreateFixture(); const reader = new TenRuslDataReader(tenruslCreateConfig({ environment: 'test', dataVersion: TENRUSL_TEST_VERSION }, {}), f.tenruslStorage);
  const service = new TenRuslSearchService(); const options = { parents: { provinsi_id: '6201' } };
  const first = await service.searchFromReader(reader, 'Uj', 'all', 10, options);
  tenruslAssert.ok(first.total > 0); tenruslAssert.ok(first.items.every(row => row.provinsi_id === '6201'));
  const second = await service.searchFromReader(reader, ' ＵＪ ', 'all', 10, options);
  tenruslAssert.deepEqual(second.items, first.items); tenruslAssert.equal(second.cache, 'HIT');
});

test('Reader search deadline rejects a slow storage provider without partial success', async () => {
  const f = tenruslCreateFixture(); const open = f.tenruslStorage.open!.bind(f.tenruslStorage);
  f.tenruslStorage.open = async (key, signal) => { await new Promise<void>(resolve => setTimeout(resolve, 50)); signal?.throwIfAborted(); return open(key, signal); };
  const reader = new TenRuslDataReader(tenruslCreateConfig({ environment: 'test', dataVersion: TENRUSL_TEST_VERSION }, {}), f.tenruslStorage);
  await tenruslAssert.rejects(() => new TenRuslSearchService(50, { timeoutMs: 5 }).searchFromReader(reader, 'Uji', 'all', 3));
});

test('Short-query ranking remains stable on input permutations and scoped Unicode normalization', () => {
  const rows = Object.values(tenruslRowsFixture()).flat(); const service = new TenRuslSearchService();
  for (const q of ['U', 'uj', 'ＵＪＩ', 'cafe\u0301']) { const a = service.search(rows, q, 'all', 5); const b = service.search([...rows].reverse(), q, 'all', 5); tenruslAssert.deepEqual(a, b); }
});

test('Actual canonical Bogor names stay distinct by ID and administrative type', () => {
  const rows = JSON.parse(readFileSync(new URL('../../data/kabupaten/6213.json', import.meta.url), 'utf8'));
  const search = new TenRuslSearchService(); const result = search.search(rows, 'Bogor', 'kabupaten', 10, { parents: { provinsi_id: '6213' } });
  const bogor = result.items.filter(r => r.nama === 'Bogor'); tenruslAssert.equal(bogor.length, 2); tenruslAssert.equal(new Set(bogor.map(r => r.id)).size, 2); tenruslAssert.deepEqual(bogor.map(r => r.jenis).sort(), ['kabupaten', 'kota']);
  tenruslAssert.deepEqual(result, search.search([...rows].reverse(), 'Bogor', 'kabupaten', 10, { parents: { provinsi_id: '6213' } }));
});

test('Search ranking, invalid budgets and direct-index resource limits are deterministic', async () => {
  const rows = Object.values(tenruslRowsFixture()).flat(), search = new TenRuslSearchService();
  for (const [query, score] of [['6201100220033004', 300], ['UJI DESA', 200], ['UJI DE', 160], ['6201100220033', 140], ['DESA', 120], ['DESA ALIAS', 80], ['0022003', 60]] as const) {
    const result = search.search([rows.find(r => r.id === '6201100220033004')!], query); tenruslAssert.equal(result.items[0]?.score, score, query);
  }
  for (const budget of [{ maxRows: 0 }, { maxBytes: 0 }, { timeoutMs: 0 }, { maxConcurrent: 9 }, { maxQueryLength: 1025 }]) tenruslAssert.throws(() => new TenRuslSearchService(50, budget));
  tenruslAssert.throws(() => search.search([rows[0], rows[0]], 'uji'));
  tenruslAssert.throws(() => search.search(rows, 'uji', 'all', 1, { parents: { provinsi_id: 'invalid' } }));
  const f = tenruslCreateFixture(), reader = new TenRuslDataReader(tenruslCreateConfig({ environment: 'test', dataVersion: TENRUSL_TEST_VERSION }, {}), f.tenruslStorage);
  for (const budget of [{ maxRows: 1 }, { maxBytes: 1 }]) await tenruslAssert.rejects(() => new TenRuslSearchService(50, budget).searchFromReader(reader, 'uji', 'provinsi'));
  await tenruslAssert.rejects(() => search.searchFromReader(reader, 'uji', 'kabupaten', 3, { parents: { provinsi_id: '6299' } }));
  f.tenruslFiles.delete('meta.json'); reader.clearCache(); await tenruslAssert.rejects(() => search.searchFromReader(reader, 'uji', 'all', 3));
});


test('Search cache isolates parent scopes and limits while alias normalization preserves caller query', async () => {
  const f = tenruslCreateFixture(), reader = new TenRuslDataReader(tenruslCreateConfig({ environment: 'test', dataVersion: TENRUSL_TEST_VERSION }, {}), f.tenruslStorage), service = new TenRuslSearchService();
  const a = await service.searchFromReader(reader, 'Uji', 'all', 1, { parents: { provinsi_id: '6201' } });
  const b = await service.searchFromReader(reader, 'Uji', 'all', 1, { parents: { provinsi_id: '6202' } });
  tenruslAssert.equal(a.items[0].provinsi_id, '6201'); tenruslAssert.equal(b.items[0].provinsi_id, '6202'); tenruslAssert.equal(b.cache, 'MISS');
  const expanded = await service.searchFromReader(reader, 'Uji', 'all', 5, { parents: { provinsi_id: '6201' } });
  tenruslAssert.equal(expanded.total, a.total); tenruslAssert.ok(expanded.items.length > a.items.length);
  const normalized = await service.searchFromReader(reader, ' ＵＪＩ ', 'all', 5, { parents: { provinsi_id: '6201' } });
  tenruslAssert.equal(normalized.cache, 'HIT'); tenruslAssert.equal(normalized.query, 'ＵＪＩ'); tenruslAssert.deepEqual(normalized.items, expanded.items);
});

test('Cancellation during storage does not poison search cache or hold its admission slot', async () => {
  const f = tenruslCreateFixture(), open = f.tenruslStorage.open!.bind(f.tenruslStorage), controller = new AbortController();
  let entered!: () => void; const started = new Promise<void>(resolve => { entered = resolve; });
  f.tenruslStorage.open = async (key, signal) => { if (key === 'search/catalog.json') { entered(); await new Promise<void>((resolve, reject) => { if (signal?.aborted) { reject(signal.reason); return; } const timer = setTimeout(resolve, 200); signal?.addEventListener('abort', () => { clearTimeout(timer); reject(signal.reason); }, { once: true }); }); } return open(key, signal); };
  const reader = new TenRuslDataReader(tenruslCreateConfig({ environment: 'test', dataVersion: TENRUSL_TEST_VERSION }, {}), f.tenruslStorage), service = new TenRuslSearchService(50, { maxConcurrent: 1 });
  const pending = service.searchFromReader(reader, 'Uji', 'all', 3, { signal: controller.signal });
  const rejection = tenruslAssert.rejects(pending); await started; controller.abort(); await rejection;
  f.tenruslStorage.open = open;
  // The last subscriber cancellation aborts shared work; wait one turn for its finally.
  await new Promise<void>(resolve => setTimeout(resolve, 0));
  const next = await service.searchFromReader(reader, 'Uji', 'all', 3); tenruslAssert.equal(next.total, 9); tenruslAssert.equal(next.cache, 'MISS');
});

// Opt-in real candidate: compare the pruned runtime path to an exhaustive scan of
// the same independently pinned snapshot. Not a new government attestation.
const nationalSearchTest = process.env.TENRUSL_RELEASE_TEST === '1' ? test : test.skip;
nationalSearchTest('National search parity and cold/warm profiling, including wide search', async () => {
  const { TENRUSL_DATA_VERSION } = await import('../../src/core/config.ts');
  const { TenRuslLocalStorage } = await import('../../adapters/node/index.ts');
  const { fileURLToPath } = await import('node:url');
  const { join } = await import('node:path');
  const version = process.env.TENRUSL_DATA_VERSION ?? TENRUSL_DATA_VERSION;
  tenruslAssert.match(version, /^v\d+\.\d+\.\d+(?:-[A-Za-z0-9]+(?:[.-][A-Za-z0-9]+)*)?$/);
  const dataDir = fileURLToPath(new URL('../../public/data/' + version + '/', import.meta.url));
  const pin = createHash('sha256').update(readFileSync(join(dataDir, 'checksum.json'))).digest('hex');
  if (process.env.TENRUSL_RELEASE_CHECKSUM_SHA256) tenruslAssert.equal(pin, process.env.TENRUSL_RELEASE_CHECKSUM_SHA256);
  const checksum = JSON.parse(readFileSync(join(dataDir, 'checksum.json'), 'utf8'));
  const bytes = readFileSync(join(dataDir, 'download/all.min.json')); tenruslAssert.equal(createHash('sha256').update(bytes).digest('hex'), checksum['download/all.min.json']);
  const rows = Object.values(JSON.parse(bytes.toString('utf8')) as Record<string, unknown[]>).flat();
  const reader = new TenRuslDataReader(tenruslCreateConfig({ environment: 'test', dataVersion: version, dataDir, releaseChecksumSha256: pin }, {}), new TenRuslLocalStorage(dataDir));
  const service = new TenRuslSearchService();
  const queries = [{ q: 'Jakarta', level: 'all', parents: {} }, { q: 'ＢＯＧＯＲ', level: 'kabupaten', parents: { provinsi_id: '6213' } }, { q: 'a', level: 'all', parents: {} }];
  for (const { q, level, parents } of queries) {
    const start = performance.now(); const cold = await service.searchFromReader(reader, q, level, 10, { parents }); const coldMs = performance.now() - start;
    const warmStart = performance.now(); const warm = await service.searchFromReader(reader, q, level, 10, { parents }); const warmMs = performance.now() - warmStart;
    const exhaustive = service.search(rows, q, level, 10, { parents });
    tenruslAssert.equal(cold.total, exhaustive.total, q); tenruslAssert.deepEqual(cold.items, exhaustive.items, q); tenruslAssert.deepEqual(warm.items, cold.items); tenruslAssert.equal(warm.cache, 'HIT');
    console.log(`National search ${q}: matched=${cold.total}, cold=${coldMs.toFixed(1)}ms, warm=${warmMs.toFixed(1)}ms`);
  }
});


test('Bloom bit lookup matches independent decoded bytes across byte alignments and rejects noncanonical padding', () => {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = Uint8Array.from({ length: 4096 }, (_, i) => (i * 131 + (i >>> 3) * 17) & 255);
  const signature = Buffer.from(bytes).toString('base64');
  for (let i = 0; i < alphabet.length; i++)for (let j = 0; j < alphabet.length; j++)for (const k of [0, 17, 35]) {
    const q = alphabet[i] + alphabet[j] + alphabet[k]; let hash = 2166136261;
    for (const c of q) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
    const bit = (hash >>> 0) % 32768;
    tenruslAssert.equal(tenruslMayMatchSearchSignature(signature, q), Boolean(bytes[bit >>> 3] & (1 << (bit & 7))), q);
  }
  tenruslAssert.throws(() => tenruslMayMatchSearchSignature(signature.slice(0, -3) + 'B==', 'abc'));
});

test('Search shard I/O is bounded, ordered and checks aggregate budget before opening payloads', async () => {
  const f = tenruslCreateFixture(), open = f.tenruslStorage.open!.bind(f.tenruslStorage);
  let active = 0, peak = 0, reads = 0;
  f.tenruslStorage.open = async (key, signal) => {
    if (!/^search\/\d/.test(key)) return open(key, signal);
    reads++; active++; peak = Math.max(peak, active);
    try { await new Promise<void>(resolve => setTimeout(resolve, 10)); signal?.throwIfAborted(); return await open(key, signal); }
    finally { active--; }
  };
  const reader = new TenRuslDataReader(tenruslCreateConfig({ environment: 'test', dataVersion: TENRUSL_TEST_VERSION }, {}), f.tenruslStorage);
  await tenruslAssert.rejects(() => reader.iterateSearchBatches(undefined, 1).next()); tenruslAssert.equal(reads, 0);
  const ids: string[] = []; for await (const rows of reader.iterateSearchBatches()) ids.push(...rows.map(row => row.id));
  tenruslAssert.deepEqual(ids, Object.values(f.tenruslRows).flat().map(row => row.id)); tenruslAssert.equal(peak, 4); tenruslAssert.equal(active, 0);
  // Corruption in a window fails closed; no successful partial search result.
  f.tenruslFiles.set('search/6201/kelurahan-0.json', '[]');
  await tenruslAssert.rejects(() => new TenRuslSearchService().searchFromReader(reader, 'Uji', 'all', 3)); tenruslAssert.equal(active, 0);
});
