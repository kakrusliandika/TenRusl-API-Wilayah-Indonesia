import { test } from 'vitest';
import tenruslAssert from 'node:assert/strict';
import { TenRuslDataReader, tenruslParentParams } from '../../src/core/data-reader.ts';
import { tenruslCreateConfig } from '../../src/core/config.ts';
import { tenruslCreateFixture, TENRUSL_TEST_LEVELS, TENRUSL_TEST_VERSION } from '../../vitest.config.ts';
function tenruslSetup() { const tenruslFixture = tenruslCreateFixture(); return { ...tenruslFixture, tenruslReader: new TenRuslDataReader(tenruslCreateConfig({ environment: 'test', dataVersion: TENRUSL_TEST_VERSION }, {}), tenruslFixture.tenruslStorage) }; }
test('TenRusl all detail IDs resolve through parent indexes, including province', async () => {
  const { tenruslReader, tenruslRows, tenruslCalls } = tenruslSetup(); for (const tenruslLevel of TENRUSL_TEST_LEVELS) {
    for (const tenruslRow of tenruslRows[tenruslLevel]) {
      const tenruslDetail = await tenruslReader.readWilayahDetail(tenruslLevel, tenruslRow.id);
      tenruslAssert.equal(tenruslDetail.success, true);
      tenruslAssert.deepEqual(tenruslDetail.data, tenruslRow);
      const tenruslList = await tenruslReader.readWilayahList(tenruslLevel, tenruslParentParams(tenruslLevel, tenruslRow.id));
      tenruslAssert.deepEqual(tenruslList.data?.find(tenruslItem => tenruslItem.id === tenruslRow.id), tenruslRow);
    }
  } tenruslAssert.ok(tenruslCalls.every(tenruslKey => tenruslKey === 'checksum.json' || tenruslKey.endsWith('/index.json')));
});
test('TenRusl lightweight health and metadata without distribution scan', async () => { const { tenruslReader, tenruslCalls, tenruslFiles } = tenruslSetup(); tenruslAssert.equal((await tenruslReader.readMeta()).data?.stats.total, 9); tenruslAssert.equal((await tenruslReader.checkDataHealth()).healthy, true); tenruslAssert.ok(tenruslCalls.every(tenruslKey => ['checksum.json', 'meta.json', 'manifest.json', 'provinsi/index.json', 'search/catalog.json', 'search/6201/provinsi-0.json'].includes(tenruslKey))); tenruslFiles.delete('download/all.ndjson'); tenruslAssert.equal((await tenruslReader.checkDataHealth()).healthy, false); });
test('TenRusl missing detail, invalid parent and corrupted shard fail safely', async () => { const { tenruslReader, tenruslFiles } = tenruslSetup(); tenruslAssert.equal((await tenruslReader.readWilayahDetail('provinsi', '6299')).status, 404); tenruslAssert.equal((await tenruslReader.readWilayahList('kecamatan', { provinsi_id: '6202', kabupaten_id: '62011002' })).status, 400); tenruslReader.clearCache(); tenruslFiles.set('provinsi/index.json', 'not JSON /private/path'); const tenruslBad = await tenruslReader.readWilayahList('provinsi', {}); tenruslAssert.equal(tenruslBad.success, false); tenruslAssert.equal(tenruslBad.status, 503); tenruslAssert.doesNotMatch(JSON.stringify(tenruslBad), /private\/path/); });
test('TenRusl duplicate, foreign parent and missing source validation', async () => {
  for (const tenruslMode of ['duplicate', 'parent', 'missing']) {
    const { tenruslReader, tenruslFiles, tenruslRows } = tenruslSetup();
    const tenruslKey = 'kabupaten/6201/index.json';
    if (tenruslMode === 'duplicate')
      tenruslFiles.set(tenruslKey, JSON.stringify([tenruslRows.kabupaten[0], tenruslRows.kabupaten[0]]));
    else if (tenruslMode === 'parent')
      tenruslFiles.set(tenruslKey, JSON.stringify([tenruslRows.kabupaten[1]]));
    else
      tenruslFiles.delete(tenruslKey);
    const tenruslResult = await tenruslReader.readWilayahList('kabupaten', { provinsi_id: '6201' });
    tenruslAssert.equal(tenruslResult.success, false);
    tenruslAssert.ok([404, 503].includes(tenruslResult.status!));
  }
});
test('TenRusl metadata rejects invalid version or counts', async () => {
  for (const tenruslPatch of [{ version: 'v9.0.0' }, { stats: { provinsi: 2, kabupaten: 2, kecamatan: 2, kelurahan: 3, total: 99 } }]) {
    const { tenruslReader, tenruslFiles } = tenruslSetup();
    tenruslFiles.set('meta.json', JSON.stringify({ ...JSON.parse(tenruslFiles.get('meta.json')!), ...tenruslPatch }));
    tenruslAssert.equal((await tenruslReader.readMeta()).status, 503);
  }
});

import { createHash } from 'node:crypto';
const digest = (text: string) => createHash('sha256').update(text).digest('hex');
test('Pinned reader rejects forged catalog plus payload, incorrect release and missing pin trust', async () => {
  for (const mode of ['forged', 'wrong-version', 'wrong-pin']) {
    const f = tenruslCreateFixture(); let pin = digest(f.tenruslFiles.get('checksum.json')!);
    if (mode === 'forged') {
      const key = 'provinsi/index.json'; const changed = f.tenruslFiles.get(key)!.replace('UJI', 'BAD'); f.tenruslFiles.set(key, changed);
      const catalog = JSON.parse(f.tenruslFiles.get('checksum.json')!); catalog[key] = digest(changed); f.tenruslFiles.set('checksum.json', JSON.stringify(catalog));
    } else if (mode === 'wrong-pin') pin = '0'.repeat(64);
    const reader = new TenRuslDataReader(tenruslCreateConfig({ environment: 'test', dataVersion: mode === 'wrong-version' ? 'v9.0.0' : TENRUSL_TEST_VERSION, releaseChecksumSha256: pin }, {}), f.tenruslStorage);
    tenruslAssert.equal((await reader.readWilayahDetail('provinsi', '6201')).status, 503);
    tenruslAssert.equal((await reader.checkDataHealth()).healthy, false);
  }
});
test('Download rejects same-length corruption and truncation; verifies SHA-256 and handles cancellation', async () => {
  for (const mode of ['corrupt', 'truncate', 'valid', 'abort']) {
    const f = tenruslCreateFixture(); const key = 'download/all.csv'; const text = f.tenruslFiles.get(key)!;
    const reader = new TenRuslDataReader(tenruslCreateConfig({ environment: 'test', dataVersion: TENRUSL_TEST_VERSION, releaseChecksumSha256: digest(f.tenruslFiles.get('checksum.json')!) }, {}), f.tenruslStorage);
    if (mode === 'corrupt') f.tenruslFiles.set(key, 'X' + text.slice(1)); if (mode === 'truncate') f.tenruslFiles.set(key, text.slice(1));
    const controller = new AbortController(); const result = await reader.readDownloadFile('csv', { signal: controller.signal });
    if (mode === 'corrupt' || mode === 'truncate') { tenruslAssert.equal(result.status, 503); continue; }
    tenruslAssert.ok(result.success && result.data); tenruslAssert.equal(result.sha256, digest(text));
    if (mode === 'abort') { controller.abort(); await tenruslAssert.rejects(() => new Response(result.data).arrayBuffer()); }
    else tenruslAssert.equal(await new Response(result.data).text(), text);
  }
});
test('Second-pass mutation is rejected before a corrupt first block can be handed off', async () => {
  const f = tenruslCreateFixture(); const original = f.tenruslStorage.open!.bind(f.tenruslStorage); let opens = 0;
  f.tenruslStorage.open = async (key, signal) => { if (key === 'download/all.csv' && ++opens === 2) { const text = f.tenruslFiles.get(key)!; f.tenruslFiles.set(key, 'X' + text.slice(1)); } return original(key, signal); };
  const reader = new TenRuslDataReader(tenruslCreateConfig({ environment: 'test', dataVersion: TENRUSL_TEST_VERSION, releaseChecksumSha256: digest(f.tenruslFiles.get('checksum.json')!) }, {}), f.tenruslStorage);
  tenruslAssert.equal((await reader.readDownloadFile('csv')).status, 503); tenruslAssert.equal(opens, 2);
});

test('Later changed streaming block is never emitted after a valid first block', async () => {
  const f = tenruslCreateFixture(), key = 'download/all.csv', text = 'A'.repeat(256 * 1024) + 'B'.repeat(128);
  f.tenruslFiles.set(key, text);
  const meta = JSON.parse(f.tenruslFiles.get('meta.json')!); meta.distribution.find((entry: { path: string }) => entry.path === key).bytes = text.length;
  f.tenruslFiles.set('meta.json', JSON.stringify(meta) + '\n');
  const catalog = JSON.parse(f.tenruslFiles.get('checksum.json')!); catalog[key] = digest(text); catalog['meta.json'] = digest(f.tenruslFiles.get('meta.json')!); f.tenruslFiles.set('checksum.json', JSON.stringify(catalog));
  const original = f.tenruslStorage.open!.bind(f.tenruslStorage); let opens = 0;
  f.tenruslStorage.open = async (k, signal) => { if (k === key && ++opens === 2) f.tenruslFiles.set(key, text.slice(0, 256 * 1024) + 'C' + text.slice(256 * 1024 + 1)); return original(k, signal); };
  const reader = new TenRuslDataReader(tenruslCreateConfig({ environment: 'test', dataVersion: TENRUSL_TEST_VERSION, releaseChecksumSha256: digest(f.tenruslFiles.get('checksum.json')!) }, {}), f.tenruslStorage);
  const response = await reader.readDownloadFile('csv'); tenruslAssert.ok(response.success && response.data);
  const stream = response.data.getReader(); let delivered = 0;
  try { await tenruslAssert.rejects(async () => { while (true) { const chunk = await stream.read(); if (chunk.done) break; delivered += chunk.value.byteLength; } }); tenruslAssert.equal(delivered, 256 * 1024); } finally { stream.releaseLock(); }
});

test('Legacy reader does not invent coverage or official lookup results', async () => {
  const { tenruslReader } = tenruslSetup(); for (const result of [await tenruslReader.readDataQuality(), await tenruslReader.readPostalLookup('00124'), await tenruslReader.readOfficialLookup('01'), await tenruslReader.readLocalUnits('rw', '6201100220033004', false)]) { tenruslAssert.equal(result.status, 503); tenruslAssert.equal(result.success, false); }
});

test('Canonical same-name regions retain distinct types and correct parent IDs', async () => {
  const { readFile } = await import('node:fs/promises'); const rows = JSON.parse(await readFile(new URL('../../data/kabupaten/6213.json', import.meta.url), 'utf8')) as { id: string; nama: string; jenis: string; provinsi_id: string }[];
  const bogor = rows.filter(r => r.nama === 'Bogor'); tenruslAssert.deepEqual(bogor.map(r => r.jenis).sort(), ['kabupaten', 'kota']); tenruslAssert.ok(bogor.every(r => r.id.length === 8 && r.provinsi_id === '6213' && r.id.startsWith(r.provinsi_id))); tenruslAssert.equal(new Set(bogor.map(r => r.id)).size, 2);
});

import * as readerTools from '../../src/core/data-reader.ts';
/** Local synthetic trust anchor, never a production attestation. */
function lookupFixture(mutate?: (files: Map<string, string>) => void) {
  const f = tenruslCreateFixture(), village = '6201100220033004', rwId = village + ':rw:001', rtId = rwId + ':rt:001', sourceId = 'official-' + 'a'.repeat(64);
  const put = (key: string, value: unknown) => f.tenruslFiles.set(key, JSON.stringify(value) + '\n');
  const key = 'kelurahan/6201/62011002/620110022003/index.json';
  const rows = JSON.parse(f.tenruslFiles.get(key)!);
  rows[0].rukun_warga = [{ id: rwId, kelurahan_id: village, nomor: '001', jenis: 'rw', nama: null, source_id: sourceId, rukun_tetangga: [{ id: rtId, rw_id: rwId, nomor: '001', jenis: 'rt', nama: null, source_id: sourceId }] }, { id: village + ':rw:002', kelurahan_id: village, nomor: '002', jenis: 'rw', nama: null, source_id: sourceId, rukun_tetangga: null }];
  put(key, rows); put('meta.json', { ...JSON.parse(f.tenruslFiles.get('meta.json')!), lookup_version: 1 });
  put('lookup/official/0102.json', [{ code: '01.02', id: '62011002', level: 'kabupaten' }]);
  put('lookup/postal/001.json', [{ code: '00123', id: village, source_id: sourceId }]);
  put('lookup/local/620110022003.json', [{ id: village, status: 'verified', source_id: sourceId }]);
  put('lookup/coverage.json', { lookup_version: 1, coverage: {}, stats: f.tenruslCounts, official_verification: 'pending' });
  put('lookup/openapi.json', { openapi: '3.1.0', paths: {} });
  put('tree.json', []);
  mutate?.(f.tenruslFiles);
  put('checksum.json', Object.fromEntries([...f.tenruslFiles].filter(([key]) => key !== 'checksum.json').map(([key, text]) => [key, digest(text)])));
  const config = tenruslCreateConfig({ environment: 'test', dataVersion: TENRUSL_TEST_VERSION, releaseChecksumSha256: digest(f.tenruslFiles.get('checksum.json')!) }, {});
  return { ...f, config, village, rwId, rtId, sourceId, reader: new TenRuslDataReader(config, f.tenruslStorage) };
}
test('Pinned lookup returns canonical identity, verified-field-only postal and reviewed local units', async () => {
  const { reader, village, rwId, rtId, sourceId } = lookupFixture();
  const official = await reader.readOfficialLookup('01.02'); tenruslAssert.equal(official.success, true); tenruslAssert.deepEqual(official.data, { status: 'unverified', scope: 'canonical_snapshot', region: (await reader.readWilayahDetail('kabupaten', '62011002')).data });
  tenruslAssert.equal((await reader.readOfficialLookup('99.99')).status, 404); tenruslAssert.equal((await reader.readOfficialLookup('bad')).status, 400);
  const postal = await reader.readPostalLookup('00123'); tenruslAssert.equal(postal.success, true); tenruslAssert.deepEqual(postal.data, { kode_pos: '00123', scope: 'reviewed_field_attestations_only', coverage: 'partial_or_unknown', total: 1, matches: [{ kelurahan_id: village, source_id: sourceId, status: 'verified' }] });
  tenruslAssert.equal((await reader.readPostalLookup('99999')).success, true); tenruslAssert.equal((await reader.readPostalLookup('x')).status, 400);
  for (const [kind, id, detail] of [['rw', village, false], ['rw', rwId, true], ['rt', rwId, false], ['rt', rtId, true]] as const) { const res = await reader.readLocalUnits(kind, id, detail); tenruslAssert.equal(res.success, true); tenruslAssert.equal((res.data as { status: string }).status, 'verified'); }
  tenruslAssert.equal((await reader.readLocalUnits('rw', village + ':rw:999', true)).status, 404); tenruslAssert.equal((await reader.readLocalUnits('rt', rwId + ':rt:999', true)).status, 404);
  tenruslAssert.equal((await reader.readLocalUnits('rt', village + ':rw:002:rt:001', true)).status, 503); tenruslAssert.deepEqual((await reader.readLocalUnits('rt', village + ':rw:002', false)).data, { status: 'not_available', source_id: sourceId, items: null });
  tenruslAssert.equal((await reader.readLocalUnits('rw', village + ':rt:001', true)).status, 400);
  tenruslAssert.equal((await reader.readLocalUnits('rw', '6201100220033999', false)).status, 404);
  tenruslAssert.deepEqual((await reader.readLocalUnits('rw', '6201100220033005', false)).data, { status: 'not_available', source_id: null, items: null });
  tenruslAssert.equal((await reader.readDataQuality()).success, true); tenruslAssert.equal((await reader.readOpenApi()).success, true);
});
test('Pinned lookup rejects malformed and conflicting indexes even when their hashes match', async () => {
  for (const bad of [null, {}, [{ code: '01.02', level: 'wrong', id: '62011002' }], [{ code: '01.02', level: 'kabupaten', id: '62021003' }]]) {
    const { reader } = lookupFixture(files => files.set('lookup/official/0102.json', JSON.stringify(bad))); tenruslAssert.equal((await reader.readOfficialLookup('01.02')).status, 503);
  }
  for (const bad of [null, {}, [{ code: '00123', id: '6201100220033004', source_id: 'unreviewed' }]]) {
    const { reader } = lookupFixture(files => files.set('lookup/postal/001.json', JSON.stringify(bad))); tenruslAssert.equal((await reader.readPostalLookup('00123')).status, 503);
  }
  const badLocal = lookupFixture(files => files.set('lookup/local/620110022003.json', JSON.stringify([{ id: '6201100220033004', status: 'not_applicable', source_id: 'official-' + 'a'.repeat(64) }]))); tenruslAssert.equal((await badLocal.reader.readLocalUnits('rw', badLocal.village, false)).status, 503);
  const badDocs = lookupFixture(files => { files.set('lookup/coverage.json', '{"official_verification":"approved"}'); files.set('lookup/openapi.json', '{"openapi":"2.0"}'); }); tenruslAssert.equal((await badDocs.reader.readDataQuality()).status, 503); tenruslAssert.equal((await badDocs.reader.readOpenApi()).status, 503);
  const absent = lookupFixture(files => files.delete('lookup/coverage.json')); tenruslAssert.equal((await absent.reader.readDataQuality()).status, 503);
});
test('Standalone reader helpers resolve safe relative paths and warm only valid parent shards', async () => {
  const { reader, config, tenruslStorage, tenruslFiles } = lookupFixture();
  tenruslAssert.deepEqual(readerTools.tenruslResolveWilayahListPath(config, 'kabupaten', { provinsi_id: '6201' }), { found: true, path: 'kabupaten/6201/index.json' });
  tenruslAssert.equal(readerTools.tenruslResolveWilayahListPath(config, 'kabupaten', { provinsi_id: '6201', foreign: 'x' }).found, false);
  tenruslAssert.equal(readerTools.tenruslResolveWilayahDetailPath(config, 'kecamatan', 'invalid').found, false);
  tenruslAssert.equal(readerTools.tenruslResolveWilayahDetailPath(config, 'kecamatan', '620110022003').path, 'kecamatan/6201/62011002/index.json');
  tenruslAssert.equal((await readerTools.tenruslReadMeta(config, tenruslStorage)).success, true); tenruslAssert.equal((await readerTools.tenruslReadManifest(config, tenruslStorage)).success, true); tenruslAssert.deepEqual((await readerTools.tenruslReadTree(config, tenruslStorage)).data, []);
  tenruslAssert.equal((await readerTools.tenruslCheckDataHealth(config, tenruslStorage)).healthy, true); tenruslAssert.equal(await reader.warmCache(), 3);
  const download = await readerTools.tenruslReadDownloadFile(config, 'csv', tenruslStorage); tenruslAssert.equal(download.success, true); tenruslAssert.equal(await new Response(download.data!).text(), tenruslFiles.get('download/all.csv'));
  reader.clearCache(); tenruslFiles.delete('provinsi/index.json'); tenruslAssert.equal(await reader.warmCache(), 0);
});

import { TenRuslRouter } from '../../src/core/router.ts';

test('Pinned HTTP extensions preserve raw OpenAPI, version pin and reviewed-only local semantics', async () => {
  const fixture = lookupFixture(); const router = new TenRuslRouter(fixture.config, fixture.tenruslStorage);
  const request = (path: string) => router.handle({ method: 'GET', url: '/api/v1' + path, headers: {} });
  for (const path of ['/lookup?kode_kemendagri=01.02', '/kode-pos?kode_pos=00123', '/rukun-warga?kelurahan_id=' + fixture.village, '/rukun-warga/' + fixture.rwId, '/rukun-tetangga?rw_id=' + fixture.rwId, '/rukun-tetangga/' + fixture.rtId, '/data-quality', '/versions']) {
    const result = await request(path); tenruslAssert.equal(result.status, 200, path); tenruslAssert.equal(JSON.parse(String(result.body)).success, true, path);
  }
  const openapi = await request('/openapi.json'); tenruslAssert.equal(openapi.status, 200); tenruslAssert.deepEqual(JSON.parse(String(openapi.body)), { openapi: '3.1.0', paths: {} });
  const version = JSON.parse(String((await request('/versions')).body)); tenruslAssert.equal(version.data.versions[0].checksum_sha256, fixture.config.releaseChecksumSha256);
  tenruslAssert.equal((await request('/lookup?kode_kemendagri=99.99')).status, 404);
});

test('Metadata schema fails closed for invalid counts, search catalog and inventory despite matching hashes', async () => {
  const mutateCases: [string, (meta: Record<string, unknown>) => void][] = [
    ['stats', m => { m.stats = null; }], ['negative count', m => { (m.stats as Record<string, unknown>).provinsi = -1; }], ['fractional count', m => { (m.stats as Record<string, unknown>).provinsi = 1.5; }], ['string count', m => { (m.stats as Record<string, unknown>).provinsi = '2'; }], ['total', m => { (m.stats as Record<string, unknown>).total = 10; }], ['search shards', m => { m.search_shards = null; }], ['distribution', m => { m.distribution = null; }], ['catalog', m => { m.search_catalog = null; }], ['path', m => { m.search_catalog = { path: 'other.json', bytes: 10 }; }], ['fractional bytes', m => { m.search_catalog = { path: 'search/catalog.json', bytes: 1.5 }; }], ['zero bytes', m => { m.search_catalog = { path: 'search/catalog.json', bytes: 0 }; }], ['large bytes', m => { m.search_catalog = { path: 'search/catalog.json', bytes: 2 * 1024 * 1024 + 1 }; }], ['empty shards', m => { m.search_shards = []; }], ['duplicate distribution', m => { m.distribution = [{ path: 'a', bytes: 1 }, { path: 'a', bytes: 1 }]; }], ['invalid distribution path', m => { m.distribution = [{ path: 1, bytes: 1 }]; }], ['invalid distribution size', m => { m.distribution = [{ path: 'a', bytes: 0 }]; }], ['null distribution entry', m => { m.distribution = [null]; }]
  ];
  for (const [name, mutate] of mutateCases) {
    const { reader } = lookupFixture(files => { const meta = JSON.parse(files.get('meta.json')!); mutate(meta); files.set('meta.json', JSON.stringify(meta)); });
    const result = await reader.readMeta(); tenruslAssert.equal(result.status, 503, name); tenruslAssert.equal(result.success, false, name);
  }
});

test('Pinned inventory distinguishes absent regions from missing required shards and invalid parent parameters', async () => {
  const missing = lookupFixture(files => files.delete('kabupaten/6201/index.json'));
  tenruslAssert.equal((await missing.reader.readWilayahList('kabupaten', { provinsi_id: '6201' })).status, 503);
  tenruslAssert.equal((await missing.reader.readWilayahList('kabupaten', { provinsi_id: '6299' })).status, 404);
  const root = lookupFixture(files => files.delete('provinsi/index.json'));
  tenruslAssert.equal((await root.reader.readWilayahList('provinsi', {})).status, 503);
  for (const invalid of [[], {}, null]) {
    const fixture = lookupFixture(files => files.set('provinsi/index.json', JSON.stringify(invalid)));
    tenruslAssert.equal((await fixture.reader.readWilayahList('provinsi', {})).status, 503);
  }
  const { reader } = lookupFixture();
  tenruslAssert.equal((await reader.readWilayahList('provinsi', {}, { cache: 'maybe' })).status, 400);
  tenruslAssert.equal((await reader.readWilayahList('kabupaten', {})).status, 400);
  tenruslAssert.equal((await reader.readWilayahList('kecamatan', { provinsi_id: '6202', kabupaten_id: '62011002' })).status, 400);
  tenruslAssert.equal((await reader.readDistribution('other.json' as 'tree.json')).status, 400);
  tenruslAssert.throws(() => readerTools.tenruslLevelDepth('unknown' as 'provinsi'));
  tenruslAssert.equal(await missing.reader.warmCache(), 2);
});

test('Lookup validation rejects duplicate, foreign and malformed rows instead of trusting a valid catalog digest', async () => {
  const goodOfficial = { code: '01.02', id: '62011002', level: 'kabupaten' }, source = 'official-' + 'a'.repeat(64), goodPostal = { code: '00123', id: '6201100220033004', source_id: source }, goodLocal = { id: '6201100220033004', status: 'verified', source_id: source };
  const official = [null, { ...goodOfficial, code: 1 }, { ...goodOfficial, id: 1 }, { ...goodOfficial, code: '01.02.03' }, { ...goodOfficial, id: 'invalid' }, { ...goodOfficial, code: '02.03' }, goodOfficial];
  for (const row of official) { const { reader } = lookupFixture(f => f.set('lookup/official/0102.json', JSON.stringify([goodOfficial, row]))); tenruslAssert.equal((await reader.readOfficialLookup('01.02')).status, 503); }
  const postal = [null, { ...goodPostal, code: 1 }, { ...goodPostal, code: 'abcde' }, { ...goodPostal, code: '99999' }, { ...goodPostal, id: 1 }, { ...goodPostal, id: 'invalid' }, { ...goodPostal, source_id: 1 }, goodPostal];
  for (const row of postal) { const { reader } = lookupFixture(f => f.set('lookup/postal/001.json', JSON.stringify([goodPostal, row]))); tenruslAssert.equal((await reader.readPostalLookup('00123')).status, 503); }
  const local = [null, { ...goodLocal, id: 1 }, { ...goodLocal, id: 'invalid' }, { ...goodLocal, id: '6202100320043001' }, { ...goodLocal, status: 'pending' }, { ...goodLocal, source_id: 1 }, { ...goodLocal, source_id: 'unknown' }, goodLocal];
  for (const row of local) { const { reader, village } = lookupFixture(f => f.set('lookup/local/620110022003.json', JSON.stringify([goodLocal, row]))); tenruslAssert.equal((await reader.readLocalUnits('rw', village, false)).status, 503); }
});

test('Local units distinguish unverified, not applicable, missing coverage and reviewed records', async () => {
  const unknown = lookupFixture(f => f.delete('lookup/local/620110022003.json'));
  tenruslAssert.deepEqual((await unknown.reader.readLocalUnits('rw', unknown.village, false)).data, { status: 'unverified', source_id: null, items: null });
  tenruslAssert.equal((await unknown.reader.readLocalUnits('rw', unknown.rwId, true)).status, 503);
  tenruslAssert.equal((await unknown.reader.readLocalUnits('rt', unknown.rwId, false)).status, 503);
  const absentId = '6201100220033005';
  const notApplicable = lookupFixture(f => f.set('lookup/local/620110022003.json', JSON.stringify([{ id: absentId, status: 'not_applicable', source_id: 'official-' + 'a'.repeat(64) }])));
  tenruslAssert.equal((await notApplicable.reader.readLocalUnits('rw', absentId, false)).success, true);
  tenruslAssert.equal((await notApplicable.reader.readLocalUnits('rw', absentId + ':rw:001', true)).status, 404);
  const mismatch = lookupFixture(f => f.set('lookup/local/620110022003.json', JSON.stringify([{ id: absentId, status: 'verified', source_id: 'official-' + 'a'.repeat(64) }])));
  tenruslAssert.equal((await mismatch.reader.readLocalUnits('rw', absentId, false)).status, 503);
  for (const id of ['bad', '6201100220033004:rw:000', '6201100220033004:rw:001:xx:001', '6201100220033004:rw:001:rt:!invalid']) tenruslAssert.equal((await unknown.reader.readLocalUnits('rt', id, true)).status, 400, id);
});

test('Read-only providers, stream byte limits and incremental SHA-256 preserve integrity boundaries', async () => {
  const fixture = lookupFixture();
  const readOnly = { read: fixture.tenruslStorage.read, exists: fixture.tenruslStorage.exists };
  const reader = new TenRuslDataReader(fixture.config, readOnly);
  tenruslAssert.equal((await reader.readMeta()).success, true);
  tenruslAssert.equal((await reader.readDownloadFile('csv')).status, 503);
  tenruslAssert.equal((await reader.readDownloadFile('xml' as 'csv')).status, 400);
  const missing = new TenRuslDataReader(fixture.config, { ...readOnly, async read() { return null; } });
  tenruslAssert.equal((await missing.readMeta()).status, 503);
  const huge = new TenRuslDataReader(fixture.config, { ...readOnly, async read() { return { bytes: new Uint8Array(16 * 1024 * 1024 + 1) }; } });
  tenruslAssert.equal((await huge.readMeta()).status, 503);
  const badChunk = new ReadableStream<Uint8Array>({ start(c) { c.enqueue('invalid' as unknown as Uint8Array); c.close(); } });
  await tenruslAssert.rejects(() => readerTools.tenruslStreamChunks(badChunk, 1024).next());
  const tooLarge = new ReadableStream<Uint8Array>({ start(c) { c.enqueue(new Uint8Array(1024 * 1024 + 1)); c.close(); } });
  await tenruslAssert.rejects(() => readerTools.tenruslStreamChunks(tooLarge, 2 * 1024 * 1024).next());
  const overBudget = new ReadableStream<Uint8Array>({ start(c) { c.enqueue(new Uint8Array(10)); c.close(); } });
  await tenruslAssert.rejects(() => readerTools.tenruslStreamChunks(overBudget, 9).next());
  for (const size of [0, 1, 55, 56, 63, 64, 65, 127, 128, 129]) {
    const bytes = Uint8Array.from({ length: size }, (_, i) => i % 251), hash = readerTools.tenruslCreatePortableSha256();
    hash.update(bytes.subarray(0, 1)); hash.update(bytes.subarray(1)); tenruslAssert.equal(hash.finish(), createHash('sha256').update(bytes).digest('hex'), String(size));
    tenruslAssert.throws(() => hash.finish()); tenruslAssert.throws(() => hash.update(bytes));
  }
});

test('Search catalog rejects invalid structure and shard descriptors before returning results', async () => {
  const cases: [string, (catalog: Record<string, unknown>, meta: Record<string, unknown>) => void][] = [
    ['schema', c => { c.schema_version = 1; }], ['filter', c => { c.filter = 'other'; }], ['entries', c => { c.entries = null; }], ['missing entry', c => { (c.entries as unknown[]).pop(); }],
    ['path type', c => { (c.entries as Record<string, unknown>[])[0].path = 1; }], ['foreign path', c => { (c.entries as Record<string, unknown>[])[0].path = 'search/9999/provinsi-0.json'; }], ['count type', c => { (c.entries as Record<string, unknown>[])[0].rows = '1'; }], ['fractional rows', c => { (c.entries as Record<string, unknown>[])[0].rows = 1.5; }], ['zero rows', c => { (c.entries as Record<string, unknown>[])[0].rows = 0; }], ['row overflow', c => { (c.entries as Record<string, unknown>[])[0].rows = 10001; }], ['signature type', c => { (c.entries as Record<string, unknown>[])[0].signature = null; }], ['signature length', c => { (c.entries as Record<string, unknown>[])[0].signature = 'bad'; }], ['count mismatch', c => { (c.entries as Record<string, unknown>[])[0].rows = 2; }], ['invalid shard path', (c, m) => { (c.entries as Record<string, unknown>[])[0].path = 'bad.json'; (m.search_shards as Record<string, unknown>[])[0].path = 'bad.json'; }], ['zero bytes', (_c, m) => { (m.search_shards as Record<string, unknown>[])[0].bytes = 0; }], ['fractional bytes', (_c, m) => { (m.search_shards as Record<string, unknown>[])[0].bytes = 1.5; }], ['oversized shard', (_c, m) => { (m.search_shards as Record<string, unknown>[])[0].bytes = 500 * 1024 + 1; }]
  ];
  for (const [name, mutate] of cases) {
    const { reader } = lookupFixture(files => { const c = JSON.parse(files.get('search/catalog.json')!), m = JSON.parse(files.get('meta.json')!); mutate(c, m); const catalog = JSON.stringify(c); m.search_catalog.bytes = Buffer.byteLength(catalog); files.set('search/catalog.json', catalog); files.set('meta.json', JSON.stringify(m)); });
    await tenruslAssert.rejects(() => reader.iterateSearchBatches().next(), name);
  }
  const fixture = lookupFixture();
  await tenruslAssert.rejects(() => fixture.reader.iterateSearchBatches(undefined, 1).next());
  await tenruslAssert.rejects(async () => { for await (const batch of fixture.reader.iterateSearchBatches(undefined, 64 * 1024 * 1024, 1)) { tenruslAssert.ok(batch.length); } });
  tenruslAssert.throws(() => fixture.reader.readAllForSearch('unknown'));
});

/** Reviewed fixture is synthetic and isolated; it does not attest to real Indonesian data. */
function reviewedLookupFixture(mutate?: (files: Map<string, string>) => void) {
  return lookupFixture(files => {
    const meta = JSON.parse(files.get('meta.json')!), report = JSON.parse(files.get('lookup/coverage.json')!);
    const proof = { schema_version: 1, scope: 'national_administrative_identity', version: TENRUSL_TEST_VERSION, canonical_inventory_sha256: 'b'.repeat(64), source_id: 'official-' + 'c'.repeat(64), evidence_sha256: 'd'.repeat(64), comparison_sha256: 'e'.repeat(64), reviewer: 'Synthetic fixture reviewer', reviewed_at: '2026-01-01', stats: meta.stats };
    const source = { id: proof.source_id, scope: { kind: 'national', codes: [] }, review_status: 'human_attested_integrity_verified', effective_date: '2025-01-01' };
    meta.official_verification = 'approved'; meta.official_review = proof; meta.provenance = [source];
    report.official_verification = 'approved'; report.official_review = proof; report.canonical_inventory_sha256 = proof.canonical_inventory_sha256; report.sources = [source];
    report.coverage = Object.fromEntries(TENRUSL_TEST_LEVELS.map(level => { const count = meta.stats[level]; return [level, { kode_kemendagri: { total: count, filled: count, verified: count, unverified: 0, not_available: 0, not_applicable: 0, null: 0, empty_array: 0 } }]; }));
    files.set('meta.json', JSON.stringify(meta)); files.set('lookup/coverage.json', JSON.stringify(report));
    files.set('manifest.json', JSON.stringify({ ...JSON.parse(files.get('manifest.json')!), official_verification: 'approved', official_review: proof }));
    mutate?.(files);
  });
}
test('Version-bound reviewed administrative identity is served only with consistent pinned evidence', async () => {
  const fixture = reviewedLookupFixture();
  tenruslAssert.equal((await fixture.reader.readMeta()).data?.official_verification, 'approved');
  tenruslAssert.equal((await fixture.reader.readDataQuality()).success, true);
  const lookup = await fixture.reader.readOfficialLookup('01.02'); tenruslAssert.equal(lookup.success, true); tenruslAssert.equal((lookup.data as { status: string }).status, 'verified');
  tenruslAssert.equal((await fixture.reader.checkDataHealth()).healthy, true);
  const unpinned = new TenRuslDataReader(tenruslCreateConfig({ environment: 'test', dataVersion: TENRUSL_TEST_VERSION }, {}), fixture.tenruslStorage);
  tenruslAssert.equal((await unpinned.readMeta()).status, 503);
});
test('Reviewed status cannot be forged by a string, stale proof, missing provenance or incompatible coverage', async () => {
  const mutations: [string, (meta: Record<string, any>, report: Record<string, any>) => void][] = [
    ['missing evidence', m => { delete m.official_review; }], ['unknown state', m => { m.official_verification = 'verified'; }],
    ['wrong version', m => { m.official_review.version = 'v1.0.1'; }], ['invalid digest', m => { m.official_review.evidence_sha256 = 'not-a-digest'; }],
    ['invalid review date', m => { m.official_review.reviewed_at = '2026-02-30'; }], ['missing source', m => { m.provenance = []; }],
    ['stats mismatch', (_m, r) => { r.stats.total = 1; }], ['coverage digest mismatch', (_m, r) => { r.canonical_inventory_sha256 = '0'.repeat(64); }],
    ['coverage proof mismatch', (_m, r) => { r.official_review.comparison_sha256 = '0'.repeat(64); }], ['pending report', (_m, r) => { r.official_verification = 'pending'; }],
    ['field count mismatch', (_m, r) => { r.coverage.provinsi.kode_kemendagri.verified = 0; }], ['pending with review', m => { m.official_verification = 'pending'; }]
  ];
  for (const [label, mutate] of mutations) {
    const { reader } = reviewedLookupFixture(files => { const meta = JSON.parse(files.get('meta.json')!), report = JSON.parse(files.get('lookup/coverage.json')!); mutate(meta, report); files.set('meta.json', JSON.stringify(meta)); files.set('lookup/coverage.json', JSON.stringify(report)); });
    tenruslAssert.equal((await reader.readMeta()).status, 503, label); tenruslAssert.equal((await reader.readDataQuality()).status, 503, label);
  }
  const missing = reviewedLookupFixture(files => files.delete('lookup/coverage.json')); tenruslAssert.equal((await missing.reader.readMeta()).status, 503);
  const pendingMismatch = lookupFixture(files => { const report = JSON.parse(files.get('lookup/coverage.json')!); report.stats.total = 0; files.set('lookup/coverage.json', JSON.stringify(report)); }); tenruslAssert.equal((await pendingMismatch.reader.readDataQuality()).status, 503);
  const manifestMismatch = reviewedLookupFixture(files => { const manifest = JSON.parse(files.get('manifest.json')!); delete manifest.official_review; files.set('manifest.json', JSON.stringify(manifest)); }); tenruslAssert.equal((await manifestMismatch.reader.checkDataHealth()).healthy, false);
});
