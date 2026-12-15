import { dictionary, pages } from './catalog.js';
import { requestApi } from './api-client.js';
const $ = s => document.querySelector(s), all = s => [...document.querySelectorAll(s)];
const root = document.documentElement; const route = location.pathname.replace(/index\.html$/, ''); const current = pages.find(p => p.route === route || p.route === route + '/') ?? pages.find(p => p.route === '/404.html');
const read = (key, fallback) => { try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; } };
const store = (key, value) => { try { localStorage.setItem(key, value); } catch { } };
let locale = 'id'; let noticeTimer; let liveController; let playgroundController;
export const tr = key => Object.hasOwn(dictionary[locale], key) ? dictionary[locale][key] : Object.hasOwn(dictionary.id, key) ? dictionary.id[key] : key;
export const getLocale = () => locale;
export function notify(message) { const node = $('#notice'); if (!node) return; clearTimeout(noticeTimer); node.textContent = message; node.hidden = false; noticeTimer = setTimeout(() => { node.hidden = true; }, 4000); }
export async function copyText(text) { try { await navigator.clipboard.writeText(text); notify(tr('toast_copied')); } catch { notify(tr('manual_copy')); } }
export function errorText(error) { if (error.code === 'CANCELLED') return tr('cancelled'); if (error.code === 'TIMEOUT') return tr('timeout'); if (error.code === 'RESPONSE_TOO_LARGE') return tr('response_too_large'); return `${tr('request_error')}${error.status ? ` · HTTP ${error.status}` : ''}${error.code && error.code !== 'REQUEST_ERROR' ? ` · ${error.code}` : ''}`; }
function closeDropdowns(except) { for (const details of all('.dropdown[open]')) if (details !== except) details.open = false; }
function selectLocale(value, { persist = true } = {}) { if (!Object.hasOwn(dictionary, value)) value = 'id'; const changed = locale !== value; locale = value; root.lang = value; root.dir = value === 'ar' ? 'rtl' : 'ltr'; if (persist) store('tenrusl.locale', value); for (const node of all('[data-locale-panel]')) node.hidden = node.dataset.localePanel !== value; for (const node of all('[data-ui]')) node.textContent = tr(node.dataset.ui); for (const node of all('[data-ui-label]')) node.setAttribute('aria-label', tr(node.dataset.uiLabel)); for (const node of all('[data-route-title]')) node.textContent = pages.find(p => p.route === node.dataset.routeTitle)?.locales[value].title ?? node.textContent; for (const node of all('[data-locale]')) node.setAttribute('aria-pressed', String(node.dataset.locale === value)); $('#flag-current').src = `/assets/flags/${value}.svg`; $('#language-menu summary').setAttribute('aria-label', `${tr('locale_current')}: ${value.toUpperCase()}`); document.title = `${current.locales[value].title} · TenRusl API`; const description = $('meta[name=description]'); if (description) description.content = current.locales[value].description; filterDocs(); refreshLive(); if (changed) { playgroundController?.localeChanged(); document.dispatchEvent(new Event('tenrusl:locale')); } }
function selectTheme(value, persist = true) { if (!['light', 'dark', 'system'].includes(value)) value = 'system'; root.dataset.theme = value; if (persist) store('tenrusl.theme', value); for (const node of all('[data-theme-choice]')) node.setAttribute('aria-pressed', String(node.dataset.themeChoice === value)); $('#theme-icon').setAttribute('href', `/assets/icons.svg#${{ light: 'sun', dark: 'moon', system: 'monitor' }[value]}`); $('#theme-menu summary').setAttribute('aria-label', `${tr('theme_current')}: ${tr('theme_' + value)}`); }
function filterDocs() { const input = $('#docs-search'); if (!input) return; const q = input.value.trim().toLocaleLowerCase(locale); let visible = 0; for (const link of all('[data-doc-link]')) { const p = pages.find(x => x.route === link.getAttribute('href')); const match = !q || `${p.locales[locale].title} ${p.locales[locale].description} ${p.route}`.toLocaleLowerCase(locale).includes(q); link.hidden = !match; if (match) visible++; } $('#docs-empty').hidden = visible !== 0; }
function closePrimary(focus = false) { const nav = $('#primary-nav'), button = $('#primary-toggle'); if (!nav || !button) return; nav.classList.remove('open'); button.setAttribute('aria-expanded', 'false'); if (focus) button.focus(); }
function closeNav(focus = false) { const side = $('#site-nav'), toggle = $('#nav-toggle'); if (!side) return; side.classList.remove('open'); toggle.setAttribute('aria-expanded', 'false'); if (focus) toggle.focus(); }
function setText(selector, text) { for (const el of all(selector)) el.textContent = String(text); }
function setLiveStatus(text) { setText('[data-live-status]', text); }
const format = n => Number.isSafeInteger(n) && n >= 0 ? new Intl.NumberFormat(locale).format(n) : '—';
// Each metadata refresh owns its own controller and format state. Stale HEAD results
// must never write into the UI after the release, locale, or refresh has changed.
const downloadPaths = Object.freeze({ json: 'download/all.min.json', csv: 'download/all.csv', ndjson: 'download/all.ndjson' });
let liveVersion = null;
const publishDownloadRelease = version => document.dispatchEvent(new CustomEvent('tenrusl:download-release', { detail: { version } }));
function setDownloadEnabled(format, enabled) {
  const link = $(`[data-download-link="${format}"]`), head = $(`[data-head-format="${format}"]`);
  if (link) { if (enabled) link.setAttribute('href', `/api/v1/download/${format}?lang=${locale}`); else link.removeAttribute('href'); link.setAttribute('aria-disabled', String(!enabled)); }
  if (head) head.disabled = !enabled;
}
function resetDownloads() {
  liveVersion = null; setText('[data-pin-status]', tr('loading'));
  for (const format of Object.keys(downloadPaths)) {
    setDownloadEnabled(format, false); const copy = $(`[data-copy-digest="${format}"]`); if (copy) copy.disabled = true;
    setText(`[data-download-status="${format}"]`, '—');
  }
}
function digestHex(value) {
  if (typeof value !== 'string' || !/^sha-256=:[A-Za-z0-9+/]{43}=:$/.test(value)) return null;
  try { const base64 = value.slice(9, -1), bytes = atob(base64); if (bytes.length !== 32 || btoa(bytes) !== base64) return null; return Array.from(bytes, c => c.charCodeAt(0).toString(16).padStart(2, '0')).join(''); } catch { return null; }
}
async function checkDownload(format, button) {
  if (!Object.hasOwn(downloadPaths, format) || button.disabled || !liveVersion || !liveController) return;
  const controller = liveController, version = liveVersion; const copy = $(`[data-copy-digest="${format}"]`);
  const status = `[data-download-status="${format}"]`, digest = `[data-digest="${format}"]`;
  button.disabled = true; if (copy) copy.disabled = true; setText(digest, '—'); setText(status, tr('loading'));
  try {
    const response = await requestApi('/download/' + format, {}, { locale, method: 'HEAD', signal: controller.signal, timeout: 120000 });
    if (controller.signal.aborted || liveController !== controller) return;
    const hex = digestHex(response.headers.get('repr-digest'));
    if (response.headers.get('x-tenrusl-data-version') !== version) { controller.abort(); resetDownloads(); publishDownloadRelease(null); setText('[data-version]', '—'); setText('[data-verification]', '—'); for (const el of all('[data-download-bytes],[data-digest]')) el.textContent = '—'; setText('[data-pin-status]', tr('download_pin_unknown')); setLiveStatus(tr('download_digest_invalid')); return; }
    if (!hex) { setText(status, tr('download_digest_invalid')); return; }
    setText(digest, hex); setText(status, `HTTP ${response.status} · ${response.durationMs} ms`); if (copy) copy.disabled = false;
  } catch (e) { if (!controller.signal.aborted && liveController === controller) setText(status, errorText(e)); }
  finally { if (!controller.signal.aborted && liveController === controller) button.disabled = false; }
}
async function refreshLive() {
  const feature = document.body.dataset.feature; if (!['home', 'quality', 'downloads'].includes(feature)) return;
  liveController?.abort(); const controller = new AbortController(); liveController = controller;
  const currentRequest = () => liveController === controller && !controller.signal.aborted;
  setLiveStatus(tr('loading')); setText('[data-version]', '—'); setText('[data-verification]', '—');
  for (const el of all('[data-stat],[data-download-bytes],[data-digest]')) el.textContent = '—';
  if (feature === 'downloads') resetDownloads();
  if (feature === 'quality') { setText('[data-quality-status]', tr('loading')); setText('#quality-result', '—'); setText('#quality-sources', '—'); }
  const opts = { locale, signal: controller.signal };
  let data;
  try {
    const meta = await requestApi('/meta', feature === 'downloads' ? { cache: '0' } : {}, opts); if (!currentRequest()) return;
    data = meta.data;
    if (!data || typeof data !== 'object' || typeof data.version !== 'string' || !data.version || !data.stats || meta.headers.get('x-tenrusl-data-version') !== data.version) throw Error('Invalid metadata');
    for (const node of all('[data-stat]')) node.textContent = format(data.stats[node.dataset.stat]);
    setText('[data-version]', data.version); setText('[data-verification]', tr(data.official_verification === 'approved' ? 'verification_approved' : data.official_verification === 'pending' ? 'verification_pending' : 'not_available'));
    setLiveStatus('');
  } catch (e) { if (currentRequest()) { setLiveStatus(errorText(e)); if (feature === 'downloads') { setText('[data-pin-status]', tr('download_pin_unknown')); publishDownloadRelease(null); } if (feature === 'quality') setText('[data-quality-status]', tr('not_available')); } return; }
  if (feature === 'downloads') {
    liveVersion = data.version; publishDownloadRelease(liveVersion); let available = 0;
    for (const [f, path] of Object.entries(downloadPaths)) {
      const entries = Array.isArray(data.distribution) ? data.distribution.filter(d => d?.path === path) : [];
      const bytes = entries[0]?.bytes, valid = entries.length === 1 && Number.isSafeInteger(bytes) && bytes > 0;
      setText(`[data-download-bytes="${f}"]`, valid ? format(bytes) : '—'); setDownloadEnabled(f, valid);
      setText(`[data-download-status="${f}"]`, tr(valid ? 'download_digest_pending' : 'not_available')); if (valid) available++;
    }
    setLiveStatus(tr(available === Object.keys(downloadPaths).length ? 'download_ready' : 'download_missing'));
    try {
      const result = await requestApi('/versions', {}, opts); if (!currentRequest()) return;
      const versions = result.data?.versions;
      const pinned = result.headers.get('x-tenrusl-data-version') === data.version && result.data?.scope === 'configured_pinned_release_only' && Array.isArray(versions) && versions.length === 1 && versions[0]?.version === data.version && /^[a-f0-9]{64}$/.test(versions[0]?.checksum_sha256 ?? '');
      setText('[data-pin-status]', tr(pinned ? 'download_pin_configured' : 'download_pin_unknown'));
    } catch (e) { if (currentRequest()) setText('[data-pin-status]', `${tr('download_pin_unknown')}${e.status ? ` · HTTP ${e.status}` : ''}`); }
  }
  if (feature === 'quality' && currentRequest()) {
    setText('#quality-sources', Array.isArray(data.provenance) ? JSON.stringify(data.provenance, null, 2) : tr('not_available'));
    try {
      const result = await requestApi('/data-quality', {}, opts); if (!currentRequest()) return;
      if (result.headers.get('x-tenrusl-data-version') !== data.version || !result.data?.coverage) throw Error('Invalid coverage response');
      setText('#quality-result', JSON.stringify(result.body, null, 2)); setText('[data-quality-status]', `HTTP ${result.status}`);
    } catch (e) { if (currentRequest()) setText('[data-quality-status]', e.status === 503 ? `${tr('not_available')} · HTTP 503` : errorText(e)); }
  }
}
root.classList.add('js-ready'); const primary = $('#primary-toggle'), primaryNav = $('#primary-nav');
const compact = matchMedia('(max-width:760px)');
if (primary && primaryNav) { primary.hidden = false; primary.addEventListener('click', () => { closeDropdowns(); closeNav(); const open = primaryNav.classList.toggle('open'); primary.setAttribute('aria-expanded', String(open)); if (open) primaryNav.querySelector('a')?.focus(); }); compact.addEventListener('change', () => { const active = document.activeElement; closePrimary(compact.matches && primaryNav.contains(active)); closeNav(compact.matches && Boolean($('#site-nav')?.contains(active))); }); }
const toggle = $('#nav-toggle'); if ($('#site-nav') && toggle) { toggle.hidden = false; toggle.addEventListener('click', () => { closePrimary(); closeDropdowns(); const side = $('#site-nav'); const open = side.classList.toggle('open'); toggle.setAttribute('aria-expanded', String(open)); if (open) $('#docs-search')?.focus(); }); } $('#docs-search')?.addEventListener('input', filterDocs);
for (const detail of all('.dropdown')) detail.addEventListener('toggle', () => { if (detail.open) { closeDropdowns(detail); closePrimary(); closeNav(); } });
document.addEventListener('click', event => { if (!(event.target instanceof Element)) return; const node = event.target.closest('button'); if (node?.dataset.locale) { selectLocale(node.dataset.locale); selectTheme(root.dataset.theme, false); closeDropdowns(); $('#language-menu summary').focus(); } else if (node?.dataset.themeChoice) { selectTheme(node.dataset.themeChoice); closeDropdowns(); $('#theme-menu summary').focus(); } else if (node?.hasAttribute('data-copy-next')) { const text = node.closest('.code-head')?.nextElementSibling?.textContent; if (text) void copyText(text); } else if (node?.hasAttribute('data-refresh-live')) { void refreshLive(); } else if (node?.dataset.headFormat) { void checkDownload(node.dataset.headFormat, node); } else if (node?.dataset.copyDigest && !node.disabled) { const f = node.dataset.copyDigest; if (Object.hasOwn(downloadPaths, f)) { const text = $(`[data-digest="${f}"]`)?.textContent; if (/^[a-f0-9]{64}$/.test(text ?? '')) void copyText(text); } } if (!event.target.closest('.dropdown')) closeDropdowns(); if (event.target.closest('#site-nav a')) closeNav(); if (!event.target.closest('#primary-nav,#primary-toggle')) closePrimary(); });
document.addEventListener('keydown', event => { if (event.key === 'Escape') { const open = $('.dropdown[open]'); if (open) { open.open = false; open.querySelector('summary').focus(); } else if ($('#primary-nav')?.classList.contains('open')) closePrimary(true); else if ($('#site-nav')?.classList.contains('open')) closeNav(true); } });
selectLocale(read('tenrusl.locale', read('tenrusl.language', 'id')), { persist: false }); selectTheme(root.dataset.theme, false);
if (document.body.dataset.feature === 'playground' && $('#tenrusl-explorer')) import('./playground.js').then(({ mountPlayground }) => { playgroundController = mountPlayground({ tr, getLocale, copyText, errorText }); }).catch(() => setText('#api-status', tr('request_error')));

if (document.body.dataset.feature === 'downloads' && $('#excel-export')) import('./excel.js').then(({ mountExcel }) => mountExcel({ tr, getLocale, getLiveVersion: () => liveVersion })).catch(() => setText('#excel-status', tr('excel_error')));
