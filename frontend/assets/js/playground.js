import { operations } from './catalog.js';
import { apiUrl, requestApi, regionRows, districtTypes } from './api-client.js';

/** One route-scoped controller. Independent request channels share a latest-operation viewer. */
export function mountPlayground({ tr, getLocale, copyText, errorText }) {
  const $ = selector => document.querySelector(selector);
  const levels = ['provinsi', 'kabupaten', 'kecamatan', 'kelurahan'];
  const selects = levels.map(level => $('#tenrusl-' + level));
  const status = $('#api-status'), json = $('#tenrusl-json code'), urlNode = $('#api-url');
  const sourceNode = $('#api-source'), preview = $('#api-preview'), copyResponse = $('#copy-response');
  const endpoint = $('#api-endpoint'), paramsNode = $('#api-parameters'), cancel = $('#cancel-api');
  const copyRequest = $('#copy-request'), reload = $('#reload-regions');
  const search = $('#tenrusl-search'), scope = $('#search-province'), results = $('#tenrusl-search-results');
  const channelTitles = { explorer: 'exp_title', request: 'request_builder', search: 'pg_search_title' };
  const channelSections = { explorer: $('#region-explorer'), request: $('#request-builder'), search: $('#search-workspace') };
  const ops = operations.filter(op => !op.url.startsWith('/download/'));
  const pending = new Map();
  const rowsByLevel = levels.map(() => []);
  let searchRows = [], view = null;
  for (const op of ops) endpoint.add(new Option('GET ' + op.url, op.url));
  endpoint.value = '/provinsi';

  function syncBusy() {
    cancel.disabled = pending.size === 0;
    for (const [channel, section] of Object.entries(channelSections)) section.setAttribute('aria-busy', String(pending.has(channel)));
  }
  function renderView() {
    sourceNode.textContent = view ? tr(channelTitles[view.ctx.channel]) : '—';
    urlNode.textContent = view?.response?.url ?? view?.ctx.url ?? '—';
    const body = view?.response?.body;
    json.textContent = body === undefined ? '—' : JSON.stringify(body, null, 2);
    copyResponse.disabled = body === undefined;
    if (!view) { status.textContent = tr('pg_idle'); return; }
    if (view.phase !== 'done') { status.textContent = tr(view.phase); return; }
    const response = view.response;
    const details = [response?.status ? `HTTP ${response.status}` : '', response?.headers?.get('content-language') ?? (response?.status ? view.ctx.locale : ''), response?.headers?.get('x-tenrusl-data-version'), Number.isFinite(response?.durationMs) ? `${response.durationMs} ms` : '', Number.isFinite(response?.bytes) ? `${new Intl.NumberFormat(getLocale()).format(response.bytes)} B` : ''];
    if (view.error) details.push(errorText(view.error));
    if (view.empty) details.push(tr(view.empty));
    status.textContent = details.filter(Boolean).join(' · ');
  }
  function abort(channel, showCancelled = true) {
    const ctx = pending.get(channel);
    if (!ctx) return;
    pending.delete(channel);
    ctx.controller.abort();
    if (showCancelled && view?.ctx === ctx && view.phase === 'loading') {
      view = { ctx, phase: 'cancelled' }; renderView();
    }
    syncBusy();
  }
  function begin(channel, path, params = {}) {
    const locale = getLocale(), url = apiUrl(path, params, locale);
    abort(channel, false);
    const controller = new AbortController();
    const ctx = { channel, controller, signal: controller.signal, locale, url: url.pathname + url.search };
    pending.set(channel, ctx); view = { ctx, phase: 'loading' }; renderView(); syncBusy();
    return ctx;
  }
  const alive = ctx => pending.get(ctx.channel) === ctx && !ctx.signal.aborted;
  function finish(ctx) { if (pending.get(ctx.channel) === ctx) pending.delete(ctx.channel); syncBusy(); }
  function complete(ctx, response, empty) {
    if (alive(ctx) && view?.ctx === ctx) { view = { ctx, phase: 'done', response, empty }; renderView(); }
  }
  function fail(error, ctx) {
    if (!alive(ctx)) return;
    if (ctx.channel === 'explorer') reload.hidden = false;
    if (view?.ctx === ctx) { view = { ctx, phase: 'done', response: error, error }; renderView(); }
  }
  function label(row) { return districtTypes.includes(row.jenis) ? `${tr('region_' + row.jenis)} ${row.nama}` : row.nama; }
  function renderLevel(i, selected = '') {
    const select = selects[i], rows = rowsByLevel[i];
    select.replaceChildren(new Option(tr('select_region'), ''));
    if (i === 1) {
      for (const type of districtTypes) {
        const groupRows = rows.filter(row => row.jenis === type);
        if (!groupRows.length) continue;
        const group = document.createElement('optgroup'); group.label = tr('region_' + type);
        for (const row of groupRows) group.append(new Option(label(row), row.id));
        select.append(group);
      }
    } else for (const row of rows) select.add(new Option(label(row), row.id));
    select.value = rows.some(row => row.id === selected) ? selected : '';
    select.disabled = !rows.length;
  }
  function renderScope() {
    const selected = scope.value, rows = rowsByLevel[0];
    scope.replaceChildren(new Option(tr('pg_search_all'), ''));
    for (const row of rows) scope.add(new Option(row.nama, row.id));
    scope.value = rows.some(row => row.id === selected) ? selected : '';
  }
  function clear(i) { for (let j = i; j < levels.length; j++) { rowsByLevel[j] = []; renderLevel(j); } }
  const parents = i => Object.fromEntries(levels.slice(0, i).map((key, j) => [key + '_id', selects[j].value]));
  let explorerVersion;
  async function loadLevel(i, ctx, selection = '') {
    const response = await requestApi('/' + levels[i], parents(i), { ...ctx, expectedVersion: i === 0 ? undefined : explorerVersion });
    if (!alive(ctx)) return;
    const rows = regionRows(response.data, levels[i]);
    if (i === 0) {
      const version = response.headers.get('x-tenrusl-data-version');
      if (!version) throw Error('Missing release version');
      explorerVersion = version;
    } else if (rows.some(row => !row.id.startsWith(selects[i - 1].value))) {
      throw Error('Invalid region parent');
    }
    rowsByLevel[i] = rows;
    renderLevel(i, selection);
    if (i === 0) renderScope();
    complete(ctx, response, rowsByLevel[i].length ? undefined : 'empty');
  }
  async function initialize() {
    abort('explorer'); clear(1); reload.hidden = true;
    // Retain the old province list until a fresh request succeeds, so Search
    // does not lose its independent scope on a transient network failure.
    selects[0].value = ''; selects[0].disabled = true;
    const ctx = begin('explorer', '/provinsi');
    try { await loadLevel(0, ctx); }
    catch (error) { if (alive(ctx)) renderLevel(0); fail(error, ctx); }
    finally { finish(ctx); }
  }
  reload.addEventListener('click', () => { void initialize(); });
  selects.forEach((select, i) => select.addEventListener('change', async () => {
    abort('explorer'); clear(i + 1); reload.hidden = true;
    if (!select.value) return;
    const path = i < 3 ? '/' + levels[i + 1] : '/' + levels[i] + '/' + select.value;
    const params = i < 3 ? parents(i + 1) : {};
    const ctx = begin('explorer', path, params);
    try {
      if (i < 3) await loadLevel(i + 1, ctx);
      else complete(ctx, await requestApi(path, params, { ...ctx, expectedVersion: explorerVersion }));
    } catch (error) { fail(error, ctx); } finally { finish(ctx); }
  }));

  function buildFields() {
    const op = ops.find(item => item.url === endpoint.value);
    paramsNode.replaceChildren();
    for (const p of op?.parameters ?? []) {
      if (!['path', 'query'].includes(p.in) || p.name === 'lang') continue;
      const field = document.createElement('div'), fieldLabel = document.createElement('label'), id = 'param-' + p.name;
      fieldLabel.htmlFor = id; fieldLabel.dataset.paramLabel = p.name; fieldLabel.dataset.required = String(p.required);
      let input;
      if (p.schema.enum) {
        input = document.createElement('select'); input.add(new Option('—', ''));
        for (const value of p.schema.enum) input.add(new Option(String(value), String(value)));
      } else {
        input = document.createElement('input'); input.type = p.schema.type === 'integer' ? 'number' : 'text';
        if (input.type === 'number') {
          if (p.schema.minimum !== undefined) input.min = String(p.schema.minimum);
          if (p.schema.maximum !== undefined) input.max = String(p.schema.maximum);
          input.step = '1';
        } else {
          input.maxLength = p.schema.maxLength ?? 100;
          if (p.schema.minLength !== undefined) input.minLength = p.schema.minLength;
          if (typeof p.schema.pattern === 'string') input.pattern = p.schema.pattern;
        }
      }
      input.id = id; input.name = p.name; input.required = p.required; input.dir = 'ltr'; input.dataset.in = p.in;
      field.append(fieldLabel, input); paramsNode.append(field);
    }
    translateFields(); updateUrl();
  }
  function translateFields() {
    for (const el of paramsNode.querySelectorAll('[data-param-label]')) el.textContent = `${el.dataset.paramLabel} (${tr(el.dataset.required === 'true' ? 'required' : 'optional')})`;
  }
  function getRequest() {
    let path = endpoint.value; const params = Object.create(null);
    for (const el of paramsNode.querySelectorAll('input,select')) {
      if (!el.checkValidity()) throw Error('Invalid parameter');
      if (el.dataset.in === 'path') {
        if (!el.value || !/^[-a-zA-Z0-9._]+$/.test(el.value) || ['.', '..'].includes(el.value)) throw Error('Missing path');
        path = path.replace('{' + el.name + '}', el.value);
      } else if (el.value) params[el.name] = el.value;
    }
    return { path, params, url: apiUrl(path, params, getLocale()) };
  }
  function updateUrl() {
    try { const r = getRequest(); preview.textContent = r.url.pathname + r.url.search; copyRequest.disabled = false; }
    catch { preview.textContent = '—'; copyRequest.disabled = true; }
  }
  endpoint.addEventListener('change', () => { abort('request'); buildFields(); });
  paramsNode.addEventListener('input', () => { abort('request'); updateUrl(); });
  buildFields();
  $('#api-form').addEventListener('submit', async event => {
    event.preventDefault();
    let request;
    try { request = getRequest(); } catch { updateUrl(); return; }
    const ctx = begin('request', request.path, request.params);
    try { complete(ctx, await requestApi(request.path, request.params, { ...ctx, raw: request.path === '/openapi.json' })); }
    catch (error) { fail(error, ctx); } finally { finish(ctx); }
  });
  copyRequest.addEventListener('click', () => { if (!copyRequest.disabled) { try { void copyText(getRequest().url.href); } catch { updateUrl(); } } });
  copyResponse.addEventListener('click', () => { if (!copyResponse.disabled) void copyText(json.textContent); });
  $('#reset-api').addEventListener('click', () => { abort('request'); endpoint.value = '/provinsi'; buildFields(); });
  cancel.addEventListener('click', () => {
    const retry = pending.get('explorer');
    for (const channel of [...pending.keys()]) abort(channel);
    if (retry) { reload.hidden = false; if (rowsByLevel[0].length) selects[0].disabled = false; }
  });

  function renderSearch() {
    results.replaceChildren();
    for (const row of searchRows) {
      const button = document.createElement('button'); button.type = 'button'; button.textContent = `${label(row)} · ${row.id}`;
      button.addEventListener('click', async () => {
        const path = row.apiPath.slice('/api/v1'.length), ctx = begin('search', path);
        try { complete(ctx, await requestApi(path, {}, ctx)); }
        catch (error) { fail(error, ctx); } finally { finish(ctx); }
      }); results.append(button);
    }
  }
  function invalidateSearch() { abort('search'); searchRows = []; renderSearch(); }
  search.addEventListener('input', invalidateSearch);
  scope.addEventListener('change', invalidateSearch);
  $('#region-search').addEventListener('submit', async event => {
    event.preventDefault(); invalidateSearch();
    const query = { q: search.value.trim(), limit: 20, ...(scope.value ? { provinsi_id: scope.value } : {}) };
    if (!query.q) { search.value = ''; search.reportValidity(); return; }
    const ctx = begin('search', '/search', query);
    try {
      const response = await requestApi('/search', query, ctx);
      if (!alive(ctx)) return;
      searchRows = regionRows(response.data).filter(row => levels.includes(row.level) && row.id.length === (levels.indexOf(row.level) + 1) * 4 && row.apiPath === `/api/v1/${row.level}/${row.id}`);
      renderSearch(); complete(ctx, response, searchRows.length ? undefined : 'search_empty');
    } catch (error) { fail(error, ctx); } finally { finish(ctx); }
  });
  search.addEventListener('keydown', event => { if (event.key === 'ArrowDown' && results.firstElementChild) { event.preventDefault(); results.firstElementChild.focus(); } });
  results.addEventListener('keydown', event => {
    if (event.key === 'Escape') { event.preventDefault(); search.focus(); }
    if (['ArrowDown', 'ArrowUp'].includes(event.key)) { event.preventDefault(); const next = event.key === 'ArrowDown' ? document.activeElement.nextElementSibling : document.activeElement.previousElementSibling; next?.focus(); }
  });
  void initialize();
  return {
    localeChanged() {
      // Canonical names and IDs are language-independent. Relabel in place and
      // retain the actual response language, rather than launching a hidden fetch.
      for (let i = 0; i < levels.length; i++) {
        const wasDisabled = selects[i].disabled;
        renderLevel(i, selects[i].value);
        if (wasDisabled) selects[i].disabled = true;
      }
      renderScope(); renderSearch(); translateFields(); updateUrl(); renderView();
    }
  };
}
