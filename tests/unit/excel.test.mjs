import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { inflateRawSync } from 'node:zlib';
import { parseReleaseCsv, scopedRows, makeWorkbook, loadRelease } from '../../frontend/assets/js/excel.js';
const header = 'id,nama,nama_singkat_lain,level,kode_lokal,kode_kemendagri,kode_bps,provinsi_id,luas_wilayah_m2,ibu_kota,logo,tahun_berdiri,tahun_resmi,dasar_hukum,jenis,kabupaten_id,kecamatan_id,kelurahan_id,kode_pos,rukun_warga';
const keys = header.split(',');
const ids = ['6201', '62011001', '620110012001', '6201100120013001'];
const levels = ['provinsi', 'kabupaten', 'kecamatan', 'kelurahan'];
const csvCell = x => `"${String(x ?? '').replaceAll('"', '""')}"`;
const csv = [header, ...levels.map((level, i) => { const row = { id: ids[i], nama: i === 3 ? '=TEST, "&<>"' : 'Wilayah', level, kode_lokal: '0001', kode_pos: '00123', provinsi_id: ids[0], kabupaten_id: i >= 1 ? ids[1] : '', kecamatan_id: i >= 2 ? ids[2] : '', kelurahan_id: i >= 3 ? ids[3] : '' }; return keys.map(k => csvCell(row[k])).join(','); })].join('\r\n') + '\r\n';
const stats = Object.fromEntries(levels.map(l => [l, 1]));
function unzip(buffer) { const files = new Map(); let p = 0; while (buffer.readUInt32LE(p) === 0x04034b50) { const method = buffer.readUInt16LE(p + 8), packed = buffer.readUInt32LE(p + 18), size = buffer.readUInt32LE(p + 22), nameLen = buffer.readUInt16LE(p + 26), extra = buffer.readUInt16LE(p + 28); const start = p + 30 + nameLen + extra, name = buffer.subarray(p + 30, p + 30 + nameLen).toString(); const body = buffer.subarray(start, start + packed), data = method === 8 ? inflateRawSync(body) : body; assert.equal(data.length, size); files.set(name, data.toString()); p = start + packed; } assert.equal(buffer.readUInt32LE(p), 0x02014b50); return files; }
test('scoped export preserves all levels, codes, escaping and text-only cells', async () => { const groups = parseReleaseCsv(csv, stats); for (const [i, id] of ids.entries()) { const scope = scopedRows(groups, id, 'all'); assert.equal(Object.values(scope).flat().length, 4 - i); const file = await makeWorkbook(scope, { version: 'v0.0.0-fixture.1' }); const entries = unzip(Buffer.from(await file.arrayBuffer())); assert.equal(entries.size, 5 + 4 - i); const xml = [...entries.values()].join(''); assert.match(xml, /00123/); assert.match(xml, /=TEST, &quot;&amp;&lt;&gt;&quot;/); assert.doesNotMatch(xml, /<f(?:\s|>)/); assert.match(xml, /t="inlineStr"/); } assert.throws(() => scopedRows(groups, '9999', 'all')); await assert.rejects(() => makeWorkbook(scopedRows(groups, ids[3], 'provinsi'), {})); });
test('CSV rejects malformed schema, missing parents, duplicates and mismatched counts', () => { assert.throws(() => parseReleaseCsv(csv.replace('id,nama', 'bad,nama'), stats)); assert.throws(() => parseReleaseCsv(csv.replace('6201100120013001', '6201100120023001'), stats)); assert.throws(() => parseReleaseCsv(csv + csv.split('\r\n')[1] + '\r\n', stats)); assert.throws(() => parseReleaseCsv(csv, { ...stats, kelurahan: 2 })); assert.throws(() => parseReleaseCsv(csv + '"unterminated', stats)); });
test('release download validates complete bytes, version and SHA-256 before CSV parsing', async () => { const originalFetch = globalThis.fetch, originalLocation = globalThis.location; globalThis.location = { origin: 'https://fixture.example' }; const version = 'v0.0.0-fixture.1', bytes = Buffer.from(csv), digest = 'sha-256=:' + createHash('sha256').update(bytes).digest('base64') + ':'; try { for (const mode of ['valid', 'short', 'wrong-digest', 'wrong-version', 'http-error']) { globalThis.fetch = async url => String(url).includes('/meta?') ? Response.json({ success: true, data: { version, stats, distribution: [{ path: 'download/all.csv', bytes: bytes.length }] } }, { headers: { 'x-tenrusl-data-version': version } }) : new Response(mode === 'short' ? bytes.subarray(0, -1) : bytes, { status: mode === 'http-error' ? 503 : 200, headers: { 'content-type': 'text/csv', 'x-tenrusl-data-version': mode === 'wrong-version' ? 'v1.0.0' : version, 'content-digest': mode === 'wrong-digest' ? 'sha-256=:' + Buffer.alloc(32).toString('base64') + ':' : digest } }); if (mode === 'valid') assert.equal((await loadRelease('id', new AbortController().signal)).groups.kelurahan.length, 1); else await assert.rejects(() => loadRelease('id', new AbortController().signal), mode); } } finally { globalThis.fetch = originalFetch; if (originalLocation === undefined) delete globalThis.location; else globalThis.location = originalLocation; } });

test('All scopes and levels, Unicode, ZIP store fallback and leading zeroes', async () => {
  const original = globalThis.CompressionStream; const groups = parseReleaseCsv(csv.replace('Wilayah', 'Wilayah 日本 العربية'), stats);
  try {
    globalThis.CompressionStream = undefined;
    for (const scope of ['', ...ids]) for (const level of ['all', ...levels]) {
      const rows = scopedRows(groups, scope, level), n = Object.values(rows).flat().length;
      if (!n) { await assert.rejects(() => makeWorkbook(rows, {}), /No matching/); continue; }
      const blob = await makeWorkbook(rows, { version: 'v0.0.0-fixture.1' }), buffer = Buffer.from(await blob.arrayBuffer());
      assert.equal(buffer.readUInt16LE(8), 0); const entries = unzip(buffer); assert.equal(entries.size, 5 + Object.values(rows).filter(r => r.length).length);
      const xml = [...entries.values()].join(''); assert.doesNotMatch(xml, /<f(?:\s|>)/); assert.match(xml, /t="inlineStr"/); assert.match(xml, /0001/);
      if (!scope && ['all', 'provinsi'].includes(level)) assert.match(xml, /日本 العربية/);
    }
  } finally { globalThis.CompressionStream = original; }
});

test('Release freshness rejects stale versions, stats, verification and same-version digest changes', async () => {
  const { checkRelease } = await import('../../frontend/assets/js/excel.js'); const oldFetch = globalThis.fetch, oldLocation = globalThis.location;
  globalThis.location = { origin: 'https://fixture.example' }; const version = 'v0.0.0-fixture.1', bytes = Buffer.from(csv), hex = createHash('sha256').update(bytes).digest('hex'), digest = 'sha-256=:' + Buffer.from(hex, 'hex').toString('base64') + ':';
  const release = { version, stats, expected: bytes.length, verification: 'pending', digest: hex }; let mode = 'valid';
  try {
    globalThis.fetch = async (url, options) => {
      assert.match(String(url), /cache=0/); if (options.method === 'HEAD') return new Response(null, { headers: { 'x-tenrusl-data-version': version, 'repr-digest': mode === 'digest' ? `sha-256=:${Buffer.alloc(32).toString('base64')}:` : digest } });
      const v = mode === 'version' ? 'v0.0.0-fixture.2' : version; return Response.json({ success: true, data: { version: v, stats: mode === 'stats' ? { ...stats, kelurahan: 2 } : stats, official_verification: mode === 'approval' ? 'approved' : 'pending', distribution: [{ path: 'download/all.csv', bytes: bytes.length }] } }, { headers: { 'x-tenrusl-data-version': v } });
    };
    await checkRelease(release, 'id', new AbortController().signal); for (mode of ['version', 'stats', 'approval', 'digest']) await assert.rejects(() => checkRelease(release, 'id', new AbortController().signal), { code: 'STALE_RELEASE' });
  } finally { globalThis.fetch = oldFetch; if (oldLocation === undefined) delete globalThis.location; else globalThis.location = oldLocation; }
});

test('Cancellation interrupts generation and blocked transfer; oversize rejected before CSV allocation', async () => {
  const groups = parseReleaseCsv(csv, stats), large = { ...groups, kelurahan: Array.from({ length: 16384 }, () => groups.kelurahan[0]) };
  const controller = new AbortController(), pending = makeWorkbook(large, { version: 'fixture' }, { signal: controller.signal }); setTimeout(() => controller.abort(), 0); await assert.rejects(() => pending, { name: 'AbortError' });
  const original = globalThis.fetch, oldLocation = globalThis.location; globalThis.location = { origin: 'https://fixture.example' }; const version = 'v0.0.0-fixture.1'; let oversize = true, cancelled = false, downloadStarted;
  const started = new Promise(resolve => { downloadStarted = resolve; });
  try {
    globalThis.fetch = async url => String(url).includes('/meta?') ? Response.json({ success: true, data: { version, stats, distribution: [{ path: 'download/all.csv', bytes: oversize ? 33 * 1024 * 1024 : Buffer.byteLength(csv) }] } }, { headers: { 'x-tenrusl-data-version': version } }) : new Response(new ReadableStream({ start() { downloadStarted(); }, cancel() { cancelled = true; } }, { highWaterMark: 0 }), { headers: { 'x-tenrusl-data-version': version, 'content-type': 'text/csv', 'content-digest': 'sha-256=:' + Buffer.alloc(32).toString('base64') + ':' } });
    await assert.rejects(() => loadRelease('id', new AbortController().signal), { code: 'INVALID_METADATA' }); oversize = false; const transfer = new AbortController(); const request = loadRelease('id', transfer.signal); await started; transfer.abort(); await assert.rejects(() => request, { name: 'AbortError' }); assert.equal(cancelled, true);
  } finally { globalThis.fetch = original; if (oldLocation === undefined) delete globalThis.location; else globalThis.location = oldLocation; }
});

test('Insecure browser context fails before network access', async () => {
  const old = Object.getOwnPropertyDescriptor(globalThis, 'isSecureContext'), fetch = globalThis.fetch; let called = false;
  try {
    Object.defineProperty(globalThis, 'isSecureContext', { configurable: true, value: false }); globalThis.fetch = async () => { called = true; throw Error('must not fetch'); };
    await assert.rejects(() => loadRelease('id', new AbortController().signal), { code: 'SECURE_CONTEXT_REQUIRED' }); assert.equal(called, false);
  } finally { globalThis.fetch = fetch; if (old) Object.defineProperty(globalThis, 'isSecureContext', old); else Reflect.deleteProperty(globalThis, 'isSecureContext'); }
});
