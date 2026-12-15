/** Same-origin, bounded JSON transport. Error payloads are data, never HTML. */
export class ApiError extends Error {
  constructor(message, status = 0, code = 'REQUEST_ERROR', info = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.url = info.url;
    this.headers = info.headers;
    this.body = info.body;
    this.bytes = info.bytes;
    this.durationMs = info.durationMs;
  }
}
export function apiUrl(endpoint, params = {}, locale = 'id') {
  if (typeof endpoint !== 'string' ||
    !(endpoint === '/' || endpoint === '/openapi.json' || /^\/[a-z0-9-]+(?:\/[a-zA-Z0-9._-]+)*$/.test(endpoint)) ||
    endpoint.split('/').some(x => x === '.' || x === '..')) throw new ApiError('Invalid API path');
  const url = new URL('/api/v1' + endpoint, location.origin);
  for (const [key, value] of Object.entries(params)) {
    if (!/^[a-z][a-z0-9_]*$/.test(key) || key === 'lang') throw new ApiError('Invalid query key');
    if (value !== '' && value !== null && value !== undefined) url.searchParams.set(key, String(value));
  }
  url.searchParams.set('lang', ['id', 'en', 'ar'].includes(locale) ? locale : 'id');
  return url;
}
async function readJson(response, signal, maxBytes) {
  if (Number(response.headers.get('content-length')) > maxBytes) {
    await response.body?.cancel().catch(() => { });
    throw new ApiError('Response too large', response.status, 'RESPONSE_TOO_LARGE');
  }
  if (!response.body) throw new ApiError('Missing response body', response.status);
  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let text = '', bytes = 0;
  try {
    for (; ;) {
      signal.throwIfAborted();
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBytes) throw new ApiError('Response too large', response.status, 'RESPONSE_TOO_LARGE');
      text += decoder.decode(value, { stream: true });
    }
    signal.throwIfAborted();
    text += decoder.decode();
    return { body: JSON.parse(text), bytes };
  } catch (error) {
    if (signal.aborted || error instanceof ApiError) throw error;
    throw new ApiError('Invalid JSON response', response.status, 'INVALID_RESPONSE');
  } finally {
    await reader.cancel().catch(() => { });
    reader.releaseLock();
  }
}
export async function requestApi(endpoint, params = {}, options = {}) {
  const { locale = 'id', signal, method = 'GET', timeout = 15000, maxBytes = 2 * 1024 * 1024, raw = false, expectedVersion } = options;
  if (!['GET', 'HEAD'].includes(method) || !Number.isInteger(maxBytes) || maxBytes < 1 || maxBytes > 4 * 1024 * 1024 ||
    !Number.isInteger(timeout) || timeout < 1 || timeout > 120000 ||
    (expectedVersion !== undefined && (typeof expectedVersion !== 'string' || !expectedVersion))) throw new ApiError('Invalid request options');
  const controller = new AbortController();
  const abort = () => controller.abort(signal?.reason);
  if (signal?.aborted) abort(); else signal?.addEventListener('abort', abort, { once: true });
  const timer = setTimeout(() => controller.abort(new DOMException('Timeout', 'TimeoutError')), timeout);
  const started = performance.now();
  let info = {};
  const elapsed = () => Math.round(performance.now() - started);
  try {
    controller.signal.throwIfAborted();
    const url = apiUrl(endpoint, params, locale);
    const response = await fetch(url, { method, signal: controller.signal, redirect: 'error', credentials: 'same-origin', headers: { Accept: 'application/json' } });
    info = { status: response.status, url: url.pathname + url.search, headers: response.headers };
    if (controller.signal.aborted) { await response.body?.cancel().catch(() => { }); controller.signal.throwIfAborted(); }
    const headerVersion = response.headers.get('x-tenrusl-data-version');
    if (response.ok && expectedVersion !== undefined && headerVersion !== expectedVersion) {
      await response.body?.cancel().catch(() => { });
      throw new ApiError('Release version changed', response.status, 'INVALID_RESPONSE');
    }
    if (method === 'HEAD') {
      if (!response.ok) throw new ApiError(`HTTP ${response.status}`, response.status);
      return { ...info, bytes: 0, durationMs: elapsed() };
    }
    if (!/^application\/(?:[\w.+-]*\+)?json\b/i.test(response.headers.get('content-type') ?? '')) {
      await response.body?.cancel().catch(() => { });
      throw new ApiError('Non-JSON response', response.status, 'INVALID_RESPONSE');
    }
    const { body, bytes } = await readJson(response, controller.signal, maxBytes);
    info = { ...info, body, bytes, durationMs: elapsed() };
    if (!response.ok || body?.success === false) throw new ApiError(typeof body?.error?.message === 'string' ? body.error.message.slice(0, 300) : `HTTP ${response.status}`, response.status, typeof body?.error?.code === 'string' ? body.error.code : 'REQUEST_ERROR', info);
    if (raw) {
      if (!body || typeof body !== 'object' || Array.isArray(body) || typeof body.openapi !== 'string') throw new ApiError('Invalid specification', response.status, 'INVALID_RESPONSE', info);
    } else if (!body || typeof body !== 'object' || body.success !== true || !Object.hasOwn(body, 'data')) {
      throw new ApiError('Invalid response envelope', response.status, 'INVALID_RESPONSE', info);
    }
    if (!raw && body.meta?.data_version !== undefined && headerVersion !== body.meta.data_version)
      throw new ApiError('Release version mismatch', response.status, 'INVALID_RESPONSE', info);
    controller.signal.throwIfAborted();
    return { ...info, data: raw ? body : body.data };
  } catch (error) {
    if (controller.signal.aborted) throw new ApiError('Aborted', 0, controller.signal.reason?.name === 'TimeoutError' ? 'TIMEOUT' : 'CANCELLED');
    if (error instanceof ApiError) throw new ApiError(error.message, error.status || info.status || 0, error.code, { ...info, durationMs: elapsed() });
    throw new ApiError('Network or response error', info.status || 0, 'REQUEST_ERROR', { ...info, durationMs: elapsed() });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
  }
}
export const districtTypes = Object.freeze(['kabupaten', 'kabupaten_administrasi', 'kota', 'kota_administrasi']);
export function regionRows(data, level) {
  const length = { provinsi: 4, kabupaten: 8, kecamatan: 12, kelurahan: 16 }[level];
  if (!Array.isArray(data) || data.some(row => !row || typeof row.id !== 'string' || !/^\d{4}(?:\d{4}){0,3}$/.test(row.id) ||
    (length && row.id.length !== length) || typeof row.nama !== 'string' || !row.nama.trim() ||
    (level === 'kabupaten' && !districtTypes.includes(row.jenis))) || new Set(data.map(row => row.id)).size !== data.length) throw new ApiError('Invalid region list', 0, 'INVALID_RESPONSE');
  return data;
}
