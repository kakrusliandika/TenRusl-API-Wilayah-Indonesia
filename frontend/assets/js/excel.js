/** Excel export from a complete, integrity-checked release CSV. No external dependencies. */
import { requestApi } from './api-client.js';
export const levels = ['provinsi', 'kabupaten', 'kecamatan', 'kelurahan'];
const columns = 'id,nama,nama_singkat_lain,level,kode_lokal,kode_kemendagri,kode_bps,provinsi_id,luas_wilayah_m2,ibu_kota,logo,tahun_berdiri,tahun_resmi,dasar_hukum,jenis,kabupaten_id,kecamatan_id,kelurahan_id,kode_pos,rukun_warga'.split(',');
const field = Object.fromEntries(columns.map((name, i) => [name, i]));
const maxBytes = 32 * 1024 * 1024;
const encoder = new TextEncoder();
const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
// Yield at bounded intervals so cancellation can be observed by the browser.
const pause = () => new Promise(resolve => setTimeout(resolve, 0));
async function checkpoint(signal) { signal?.throwIfAborted(); await pause(); signal?.throwIfAborted(); }
function* parseCsvSteps(text, stats) {
  const rows = []; let row = [], cell = '', state = 0;
  const endCell = () => { row.push(cell); cell = ''; state = 0; };
  const endRow = () => { endCell(); rows.push(row); row = []; if (rows.length > 200001) throw Error('CSV row limit'); };
  for (let i = 0; i < text.length; i++) {
    if (i % 65536 === 0) yield;
    const c = text[i];
    if (state === 2) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else state = 3; } else cell += c; continue; }
    if (c === ',') { endCell(); continue; }
    if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; endRow(); continue; }
    if (c === '"' && state === 0) { state = 2; continue; }
    if (state === 3 || c === '"') throw Error('Invalid CSV quoting');
    state = 1; cell += c;
  }
  if (state === 2) throw Error('Incomplete CSV');
  if (row.length || cell.length || state !== 0) endRow();
  if (rows.shift()?.join(',') !== columns.join(',')) throw Error('Unexpected CSV schema');
  const groups = Object.fromEntries(levels.map(l => [l, []])), ids = new Map();
  let checked = 0;
  for (const r of rows) {
    if (++checked % 1024 === 0) yield;
    const level = r[field.level], index = levels.indexOf(level), id = r[field.id];
    if (r.length !== columns.length || index < 0 || !new RegExp(`^\\d{${4 * (index + 1)}}$`).test(id) || !r[field.nama] || ids.has(id)) throw Error('Invalid region row');
    for (let j = 0; j < index; j++)if (r[field[levels[j] + '_id']] !== id.slice(0, (j + 1) * 4)) throw Error('Invalid region hierarchy');
    ids.set(id, r); groups[level].push(r);
  }
  for (const [i, l] of levels.entries()) {
    if (!Number.isSafeInteger(stats?.[l]) || stats[l] !== groups[l].length) throw Error('Release count mismatch');
    if (i) for (const r of groups[l]) { if (++checked % 1024 === 0) yield; if (!ids.has(r[field.id].slice(0, i * 4))) throw Error('Missing parent'); }
  }
  return groups;
}
export function parseReleaseCsv(text, stats) { const steps = parseCsvSteps(text, stats); for (; ;) { const result = steps.next(); if (result.done) return result.value; } }
async function parseCooperative(text, stats, signal) { const steps = parseCsvSteps(text, stats); let n = 0; for (; ;) { signal.throwIfAborted(); const result = steps.next(); if (result.done) return result.value; if (++n % 4 === 0) await checkpoint(signal); } }
export function scopedRows(groups, scope, level) {
  if (scope && !levels.some(l => groups[l].some(r => r[field.id] === scope))) throw Error('Unknown scope');
  if (level !== 'all' && !levels.includes(level)) throw Error('Unknown level');
  return Object.fromEntries(levels.filter(l => level === 'all' || l === level).map(l => [l, groups[l].filter(r => r[field.id].startsWith(scope))]));
}
const crcTable = Uint32Array.from({ length: 256 }, (_, n) => { for (let i = 0; i < 8; i++)n = (n >>> 1) ^ ((n & 1) ? 0xedb88320 : 0); return n >>> 0; });
// Read a stream with cancellation even when a test/provider does not observe fetch's signal.
async function consumeStream(stream, signal, onChunk) {
  const reader = stream.getReader(); const cancel = () => { void reader.cancel(signal?.reason).catch(() => { }); };
  signal?.addEventListener('abort', cancel, { once: true });
  try { signal?.throwIfAborted(); for (; ;) { const { done, value } = await reader.read(); signal?.throwIfAborted(); if (done) break; onChunk(value); } }
  finally { signal?.removeEventListener('abort', cancel); cancel(); reader.releaseLock(); }
}
// ZIP32 with optional native raw DEFLATE and a portable stored-entry fallback.
async function zip(entries, signal) {
  const parts = [], central = []; let offset = 0, centralSize = 0, unpacked = 0;
  for (const [name, xml] of entries) {
    signal?.throwIfAborted(); const key = encoder.encode(name), payload = []; let size = 0, c = 0xffffffff, n = 0, packed = 0, method = 0;
    const iterator = xml[Symbol.iterator]();
    async function nextChunk() {
      signal?.throwIfAborted(); const next = iterator.next(); if (next.done) return null;
      const bytes = encoder.encode(next.value); size += bytes.length; unpacked += bytes.length;
      if (size > 128 * 1024 * 1024 || unpacked > 256 * 1024 * 1024) throw Error('Workbook exceeds safe size');
      for (const x of bytes) c = (c >>> 8) ^ crcTable[(c ^ x) & 255];
      if (++n % 4 === 0) await checkpoint(signal); return bytes;
    }
    let compressor;
    if (typeof CompressionStream === 'function') { try { compressor = new CompressionStream('deflate-raw'); } catch {/* older browsers: use ZIP store */ } }
    if (compressor) {
      method = 8;
      // Stream XML directly into DEFLATE; do not retain a second uncompressed sheet in RAM.
      const input = new ReadableStream({ async pull(controller) { const bytes = await nextChunk(); if (bytes === null) controller.close(); else controller.enqueue(bytes); }, cancel() { iterator.return?.(); } }, { highWaterMark: 0 });
      await consumeStream(input.pipeThrough(compressor), signal, b => { packed += b.length; if (packed > 129 * 1024 * 1024) throw Error('Compressed entry exceeds safe size'); payload.push(b); });
    } else {
      for (; ;) { const bytes = await nextChunk(); if (bytes === null) break; payload.push(bytes); }
      packed = size;
    }
    const crc = (c ^ 0xffffffff) >>> 0;
    signal?.throwIfAborted();
    const local = new Uint8Array(30 + key.length), a = new DataView(local.buffer); a.setUint32(0, 0x04034b50, true); a.setUint16(4, 20, true); a.setUint16(8, method, true); a.setUint16(12, 33, true); a.setUint32(14, crc, true); a.setUint32(18, packed, true); a.setUint32(22, size, true); a.setUint16(26, key.length, true); local.set(key, 30);
    const dir = new Uint8Array(46 + key.length), b = new DataView(dir.buffer); b.setUint32(0, 0x02014b50, true); b.setUint16(4, 20, true); b.setUint16(6, 20, true); b.setUint16(10, method, true); b.setUint16(14, 33, true); b.setUint32(16, crc, true); b.setUint32(20, packed, true); b.setUint32(24, size, true); b.setUint16(28, key.length, true); b.setUint32(42, offset, true); dir.set(key, 46);
    parts.push(local, ...payload); central.push(dir); offset += local.length + packed; centralSize += dir.length;
  }
  const end = new Uint8Array(22), e = new DataView(end.buffer); e.setUint32(0, 0x06054b50, true); e.setUint16(8, central.length, true); e.setUint16(10, central.length, true); e.setUint32(12, centralSize, true); e.setUint32(16, offset, true);
  signal?.throwIfAborted(); return new Blob([...parts, ...central, end], { type: mime });
}
const xmlHeader = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const main = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
// Escape Excel's _xHHHH_ tokens and XML special characters. Every field is text,
// so leading zeroes and long codes survive and formulas are never executed.
function escapeXml(value) { const s = String(value); if (s.length > 32767 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/u.test(s)) throw Error('Invalid Excel cell'); return s.replace(/_x[0-9a-f]{4}_/gi, x => '_x005F_' + x.slice(1)).replace(/[&<>"'\r]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;', '\r': '&#13;' }[c])); }
function* sheet(rows, headers) {
  const last = String.fromCharCode(64 + headers.length); yield `${xmlHeader}<worksheet xmlns="${main}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetData>`;
  let chunk = '', index = 0;
  for (let pos = -1; pos < rows.length; pos++) { const row = pos < 0 ? headers : rows[pos]; index++; chunk += `<row r="${index}">`; for (let i = 0; i < row.length; i++) { if (row[i] === '') continue; chunk += `<c r="${String.fromCharCode(65 + i)}${index}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(row[i])}</t></is></c>`; } chunk += '</row>'; if (index % 256 === 0) { yield chunk; chunk = ''; } }
  yield chunk + `</sheetData><autoFilter ref="A1:${last}${index}"/></worksheet>`;
}
export async function makeWorkbook(groups, metadata, { signal } = {}) {
  signal?.throwIfAborted();
  const sheets = [['Metadata', Object.entries(metadata).map(([k, v]) => [k, String(v)]), ['field', 'value']], ...Object.entries(groups).filter(([, rows]) => rows.length).map(([l, rows]) => [l, rows, columns])];
  if (!sheets.slice(1).some(([, rows]) => rows.length)) throw Error('No matching region records');
  const entries = [['[Content_Types].xml', [`${xmlHeader}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`]], ['_rels/.rels', [`${xmlHeader}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`]], ['xl/workbook.xml', [`${xmlHeader}<workbook xmlns="${main}" xmlns:r="${rel}"><bookViews><workbookView/></bookViews><sheets>${sheets.map(([name], i) => `<sheet name="${escapeXml(name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`]], ['xl/_rels/workbook.xml.rels', [`${xmlHeader}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${rel}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}</Relationships>`]], ...sheets.map(([, rows, headers], i) => [`xl/worksheets/sheet${i + 1}.xml`, sheet(rows, headers)])];
  return zip(entries, signal);
}
class ExcelFailure extends Error { constructor(code, detail = '') { super(detail || code); this.code = code; } }
async function releaseMetadata(locale, signal) {
  const meta = await requestApi('/meta', { cache: '0' }, { locale, signal }); const data = meta.data, version = data?.version;
  const entries = Array.isArray(data?.distribution) ? data.distribution.filter(e => e?.path === 'download/all.csv') : []; const expected = entries[0]?.bytes;
  if (typeof version !== 'string' || !/^v[0-9]+\.[0-9]+\.[0-9]+(?:-[A-Za-z0-9.-]+)?$/.test(version) || meta.headers.get('x-tenrusl-data-version') !== version || entries.length !== 1 || !Number.isSafeInteger(expected) || expected < 1 || expected > maxBytes || !levels.every(l => Number.isSafeInteger(data.stats?.[l]) && data.stats[l] >= 0)) throw new ExcelFailure('INVALID_METADATA');
  return { version, expected, stats: data.stats, verification: data.official_verification ?? 'unknown' };
}
function sameRelease(a, b) { return a.version === b.version && a.expected === b.expected && a.verification === b.verification && levels.every(l => a.stats[l] === b.stats[l]); }
function digestHeader(hex) { return `sha-256=:${btoa(String.fromCharCode(...hex.match(/../g).map(x => parseInt(x, 16))))}:`; }
/** Fresh uncached metadata and optionally the current representation digest. */
export async function checkRelease(release, locale, signal, { digest = true } = {}) {
  const current = await releaseMetadata(locale, signal); if (!sameRelease(release, current)) throw new ExcelFailure('STALE_RELEASE');
  if (digest) { const head = await requestApi('/download/csv', { cache: '0' }, { locale, signal, method: 'HEAD', timeout: 120000 }); if (head.headers.get('x-tenrusl-data-version') !== release.version || head.headers.get('repr-digest') !== digestHeader(release.digest)) throw new ExcelFailure('STALE_RELEASE'); }
  signal.throwIfAborted(); return current;
}
export async function loadRelease(locale, signal) {
  signal.throwIfAborted(); if (globalThis.isSecureContext === false || !globalThis.crypto?.subtle) throw new ExcelFailure('SECURE_CONTEXT_REQUIRED');
  const info = await releaseMetadata(locale, signal), { version, expected } = info;
  const response = await fetch(`/api/v1/download/csv?lang=${encodeURIComponent(locale)}&cache=0`, { signal, redirect: 'error', credentials: 'same-origin', cache: 'no-store' });
  if (!response.ok || !response.body || response.headers.get('x-tenrusl-data-version') !== version || !/^text\/csv\b/i.test(response.headers.get('content-type') ?? '')) { void response.body?.cancel().catch(() => { }); throw new ExcelFailure(response.ok ? 'INVALID_DOWNLOAD' : 'HTTP_' + response.status); }
  const digest = response.headers.get('content-digest'); if (!/^sha-256=:[A-Za-z0-9+/]{43}=:$/.test(digest ?? '')) { void response.body.cancel().catch(() => { }); throw new ExcelFailure('DIGEST_MISSING'); }
  const bytes = new Uint8Array(expected); let offset = 0;
  await consumeStream(response.body, signal, value => { if (offset + value.length > expected) throw new ExcelFailure('RESPONSE_TOO_LARGE'); bytes.set(value, offset); offset += value.length; });
  if (offset !== expected) throw new ExcelFailure('INCOMPLETE_DOWNLOAD');
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)); signal.throwIfAborted(); if (`sha-256=:${btoa(String.fromCharCode(...hash))}:` !== digest) throw new ExcelFailure('DIGEST_MISMATCH');
  const groups = await parseCooperative(new TextDecoder('utf-8', { fatal: true }).decode(bytes), info.stats, signal);
  const release = { ...info, groups, digest: Array.from(hash, b => b.toString(16).padStart(2, '0')).join('') };
  await checkRelease(release, locale, signal, { digest: false }); return release;
}
// Map stable failure codes to localized UI keys; never display raw exception text.
export function excelErrorKey(code) {
  switch (code) {
    case 'SECURE_CONTEXT_REQUIRED': return 'excel_secure_context';
    case 'STALE_RELEASE': return 'excel_stale_release';
    case 'DIGEST_MISMATCH': case 'DIGEST_MISSING': return 'excel_integrity';
    case 'INCOMPLETE_DOWNLOAD': return 'excel_incomplete';
    case 'INVALID_RESPONSE': case 'INVALID_METADATA': case 'INVALID_DOWNLOAD': return 'excel_invalid_data';
    case 'RESPONSE_TOO_LARGE': return 'excel_limit';
    case 'TIMEOUT': return 'timeout';
    case 'CANCELLED': return 'cancelled';
    default: return 'excel_error';
  }
}
export function mountExcel({ tr, getLocale, getLiveVersion }) {
  const $ = s => document.querySelector(s), load = $('#excel-load'), save = $('#excel-save'), cancel = $('#excel-cancel'), status = $('#excel-status'), level = $('#excel-level'), selects = levels.map(l => $(`#excel-${l}`)); let release = null, active = null, lastMessage = null;
  const message = (key, detail = '') => { lastMessage = [key, detail]; status.textContent = tr(key) + (detail ? ` · ${detail}` : ''); };
  const scope = () => selects.map(s => s.value).filter(Boolean).at(-1) ?? '';
  const count = () => release ? Object.values(scopedRows(release.groups, scope(), level.value)).reduce((n, rows) => n + rows.length, 0) : 0;
  function controls() { load.disabled = !!active; cancel.disabled = !active; level.disabled = !!active || !release; selects.forEach((s, i) => s.disabled = !!active || !release || (i > 0 && !selects[i - 1].value)); save.disabled = !!active || !release || !count(); }
  function ready() { controls(); if (release) { const n = count(); message(n ? 'excel_ready' : 'not_available', `${n.toLocaleString(getLocale())} · ${release.version}`); } }
  function populate(from = 0) { for (let i = from; i < selects.length; i++) { const select = selects[i], parent = i ? selects[i - 1].value : ''; select.replaceChildren(new Option('—', '')); if (release && (!i || parent)) for (const r of release.groups[levels[i]]) if (r[field.id].startsWith(parent)) select.add(new Option(`${r[field.nama]} (${r[field.id]})`, r[field.id])); } controls(); }
  function invalidate() { release = null; populate(); }
  function errorMessage(e, controller) {
    const code = typeof e?.code === 'string' ? e.code : 'INVALID_RESPONSE';
    if (controller.signal.aborted) { const reason = controller.signal.reason; message(reason?.code === 'STALE_RELEASE' ? 'excel_stale_release' : reason?.name === 'TimeoutError' ? 'timeout' : 'cancelled'); return; }
    message(excelErrorKey(code), e?.status ? `HTTP ${e.status}` : code.startsWith('HTTP_') ? code.replace('_', ' ') : '');
  }
  function verifyLive() { const live = getLiveVersion?.(); if (release && live && live !== release.version) throw new ExcelFailure('STALE_RELEASE'); }
  document.addEventListener('tenrusl:locale', () => { if (lastMessage) { if (release && !active && ['excel_ready', 'not_available'].includes(lastMessage[0])) ready(); else message(...lastMessage); } });
  document.addEventListener('tenrusl:download-release', event => { if (release && (!event.detail?.version || event.detail.version !== release.version)) { active?.abort(new ExcelFailure('STALE_RELEASE')); invalidate(); message('excel_stale_release'); } });
  async function run(work, key) { if (active) return; const controller = new AbortController(); active = controller; controls(); message(key); const timer = setTimeout(() => controller.abort(new DOMException('Timeout', 'TimeoutError')), 180000); try { await work(controller.signal); } catch (e) { if (e?.code === 'STALE_RELEASE' || controller.signal.reason?.code === 'STALE_RELEASE') invalidate(); errorMessage(e, controller); } finally { clearTimeout(timer); active = null; controls(); } }
  load.addEventListener('click', () => { if (active) return; invalidate(); void run(async signal => { release = await loadRelease(getLocale(), signal); verifyLive(); populate(); message('excel_ready', `${count().toLocaleString(getLocale())} · ${release.version}`); }, 'excel_loading'); });
  cancel.addEventListener('click', () => active?.abort()); selects.forEach((s, i) => s.addEventListener('change', () => { populate(i + 1); ready(); })); level.addEventListener('change', ready);
  save.addEventListener('click', () => {
    if (!release || save.disabled || active) return; const snapshot = release, selected = scope(), chosen = level.value; void run(async signal => {
      verifyLive(); await checkRelease(snapshot, getLocale(), signal, { digest: false }); const blob = await makeWorkbook(scopedRows(snapshot.groups, selected, chosen), { version: snapshot.version, official_verification: snapshot.verification, source_csv_sha256: snapshot.digest, scope: selected || 'Indonesia', level: chosen, notice: 'Source CSV integrity checked; not independent official approval. Codes and all fields stored as text.' }, { signal });
      await checkRelease(snapshot, getLocale(), signal); verifyLive(); signal.throwIfAborted();
      const url = URL.createObjectURL(blob), link = document.createElement('a'); try { link.href = url; link.download = `wilayah-${snapshot.version}-${selected || 'indonesia'}-${chosen}.xlsx`; document.body.append(link); link.click(); message('excel_saved'); } finally { link.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); }
    }, 'excel_building');
  }); controls();
}
