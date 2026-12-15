import { test } from 'vitest';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { TENRUSL_FRONTEND_FILES, TENRUSL_FRONTEND_ROUTES } from '../../src/core/frontend-inventory.ts';
import { tenruslPublicKey, tenruslMime } from '../../adapters/cloudflare-worker/index.ts';
const root = new URL('../../public/', import.meta.url);
test('Frontend exact route and digest inventory', () => {
  const manifest = JSON.parse(readFileSync(new URL('assets/frontend-manifest.json', root), 'utf8'));
  assert.equal(Object.keys(TENRUSL_FRONTEND_ROUTES).length, 28);
  assert.deepEqual(manifest.routes, TENRUSL_FRONTEND_ROUTES);
  assert.deepEqual([...manifest.files.map((entry: { path: string }) => entry.path), 'assets/frontend-manifest.json'].sort(), [...TENRUSL_FRONTEND_FILES].sort());
  for (const entry of manifest.files) { const data = readFileSync(new URL(entry.path, root)); assert.equal(data.length, entry.bytes); assert.equal(createHash('sha256').update(data).digest('hex'), entry.sha256); }
  for (const [route, key] of Object.entries(TENRUSL_FRONTEND_ROUTES)) assert.equal(tenruslPublicKey(route), key);
  for (const key of ['/data/x.json', '/.env', '/docs/API-REFERENCE.md', '/assets/x.js', '/assets/%2e%2e/x', '/constructor', '/prototype', '/__proto__']) assert.equal(tenruslPublicKey(key), null);
  assert.equal(tenruslMime('assets/css/app.css'), 'text/css; charset=utf-8'); assert.equal(tenruslMime('assets/js/app.js'), 'text/javascript; charset=utf-8');
});
test('Generated OpenAPI reference matches canonical source and every page has all locales', () => {
  assert.deepEqual(JSON.parse(readFileSync(new URL('assets/openapi.json', root), 'utf8')), JSON.parse(readFileSync(new URL('../../docs/openapi.yaml', import.meta.url), 'utf8')));
  for (const key of Object.values(TENRUSL_FRONTEND_ROUTES)) { const html = readFileSync(new URL(key, root), 'utf8'); assert.ok(['id', 'en', 'ar'].every(l => html.includes(`data-locale-panel="${l}"`))); assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)[^>]*>/i); assert.doesNotMatch(html, /<style\b/i); assert.doesNotMatch(html, /'unsafe-inline'|'unsafe-eval'/); }
});

test('Localized shell landmarks and controls reference existing IDs on every route', () => {
  for (const [route, key] of Object.entries(TENRUSL_FRONTEND_ROUTES)) {
    const html = readFileSync(new URL(key, root), 'utf8');
    const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
    assert.equal(new Set(ids).size, ids.length, route);
    for (const match of html.matchAll(/aria-controls="([^"]+)"/g)) assert.ok(ids.includes(match[1]), route + ' missing ' + match[1]);
    assert.ok(html.includes('data-ui-label="primary_nav"') && html.includes('data-ui-label="footer_nav"'));
    assert.equal(html.includes('id="nav-toggle"'), route.startsWith('/docs/'));
    assert.ok(html.includes('id="primary-toggle"'));
    assert.equal([...html.matchAll(/class="button github-link"/g)].length, 1, route + " GitHub header missing/duplicated; restore frontend/shell.html and rebuild");
    assert.ok(html.indexOf('id="theme-menu"') < html.indexOf('class="button github-link"'));
    assert.ok(html.includes('href="https://github.com/kakrusliandika/TenRusl-API-Wilayah-Indonesia" target="_blank" rel="noopener noreferrer"'));
    const github = html.match(/<a class="button github-link"[^>]*>([\s\S]*?)<\/a>/)?.[0];
    assert.ok(github?.includes('aria-label="GitHub"') && github.includes('aria-hidden="true"') && github.includes('/assets/icons.svg#github'), route);
    assert.doesNotMatch(github!, /tabindex="-1"|aria-hidden="true"[^>]*>GitHub/);
    assert.ok(html.includes('href="#main"') && html.includes('id="main" tabindex="-1"'), route);
    for (const m of html.matchAll(/(?:aria-labelledby|aria-describedby|for)="([^"]+)"/g)) for (const id of m[1].split(/\s+/)) assert.ok(ids.includes(id), route + ' missing ' + id);
  }
});

test('Home is independent and each locale presents exactly three hero actions and live stats', () => {
  const html = readFileSync(new URL('index.html', root), 'utf8');
  assert.doesNotMatch(html, /id="(?:tenrusl-explorer|api-form|region-search)"|src="[^\"]*playground\.js"/);
  for (const lang of ['id', 'en', 'ar']) {
    const article = html.match(new RegExp(`<article data-locale-panel="${lang}"[^>]*>([\\s\\S]*?)</article>`))?.[1];
    assert.ok(article, lang);
    const actions = article.match(/<div class="actions">([\s\S]*?)<\/div>/)?.[1];
    assert.ok(actions, lang);
    assert.equal([...actions.matchAll(/<a\b/g)].length, 3, lang);
    assert.ok(actions.includes('href="/docs/quickstart/"') && actions.includes('href="/playground/"') && actions.includes('href="/downloads/"'));
    assert.equal([...article.matchAll(/data-stat="(?:provinsi|kabupaten|kecamatan|kelurahan)"/g)].length, 4);
    assert.ok(article.indexOf('data-stat=') < article.indexOf('id="' + lang + '-section-0"'));
    assert.ok(article.includes('data-live-status role="status"'));
  }
});
test('Documentation has grouped links, breadcrumb, responsive TOC and complete generated API catalog', () => {
  const overview = readFileSync(new URL('docs/index.html', root), 'utf8');
  assert.equal([...overview.matchAll(/class="directory-group"/g)].length, 3);
  assert.ok(overview.includes('id="docs-directory"') && overview.includes('id="docs-search"'));
  for (const [route, key] of Object.entries(TENRUSL_FRONTEND_ROUTES)) {
    if (!route.startsWith('/docs/')) continue;
    const html = readFileSync(new URL(key, root), 'utf8');
    assert.equal([...html.matchAll(/class="crumb"/g)].length, 3, route);
    assert.equal([...html.matchAll(/class="mobile-toc"/g)].length, 3, route);
  }
  const spec = JSON.parse(readFileSync(new URL('assets/openapi.json', root), 'utf8'));
  const api = readFileSync(new URL('docs/api/index.html', root), 'utf8');
  for (const path of Object.keys(spec.paths)) assert.ok(api.includes(`/api/v1${path}</code>`), path);
  assert.equal([...api.matchAll(/class="endpoint"/g)].length, Object.keys(spec.paths).length * 3);
});

test('Playground renders three independent operations, one response viewer and distinct preview URL', () => {
  const html = readFileSync(new URL('playground/index.html', root), 'utf8');
  for (const id of ['region-explorer', 'request-builder', 'search-workspace', 'region-search', 'api-form', 'search-province', 'api-preview', 'api-url', 'api-source', 'api-status', 'cancel-api', 'copy-response', 'reload-regions', 'tenrusl-json']) assert.equal([...html.matchAll(new RegExp(`\\bid="${id}"`, 'g'))].length, 1, id);
  assert.ok(html.includes('id="copy-response" disabled') && html.includes('id="cancel-api" disabled') && html.includes('id="copy-request" disabled'));
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));
  for (const m of html.matchAll(/aria-(?:labelledby|describedby)="([^"]+)"/g)) for (const id of m[1].split(/\s+/)) assert.ok(ids.has(id), id);
  for (const key of Object.values(TENRUSL_FRONTEND_ROUTES)) if (key !== 'playground/index.html') assert.doesNotMatch(readFileSync(new URL(key, root), 'utf8'), /id="(?:api-preview|region-explorer|search-workspace|request-builder)"/);
});

test('Downloads have a single live release summary, three guarded rows and localized verification instructions', () => {
  const html = readFileSync(new URL('downloads/index.html', root), 'utf8');
  assert.equal([...html.matchAll(/data-pin-status\b/g)].length, 1);
  for (const format of ['json', 'csv', 'ndjson']) {
    assert.equal([...html.matchAll(new RegExp(`data-download-row="${format}"`, 'g'))].length, 1);
    assert.ok(html.includes(`data-download-link="${format}" role="link" aria-disabled="true"`));
    assert.ok(html.includes(`data-head-format="${format}" disabled`) && html.includes(`data-copy-digest="${format}" disabled`));
    assert.ok(html.includes(`data-download-bytes="${format}"`) && html.includes(`data-digest="${format}"`));
  }
  assert.ok(html.indexOf('class="download-list"') < html.indexOf('class="download-instructions"'));
  assert.ok(html.includes('Repr-Digest') && html.includes('wilayah.csv.part'));
  for (const id of ['excel-export', 'excel-load', 'excel-save', 'excel-level', 'excel-provinsi', 'excel-kabupaten', 'excel-kecamatan', 'excel-kelurahan', 'excel-cancel']) assert.equal([...html.matchAll(new RegExp(`\\bid="${id}"`, 'g'))].length, 1, id);
  assert.ok(TENRUSL_FRONTEND_FILES.includes('assets/js/excel.js'));
  const js = readFileSync(new URL('assets/js/app.js', root), 'utf8');
  assert.ok(js.includes("headers.get('repr-digest')") && !js.includes("headers.get('content-digest')"));
});
test('Quality uses distinct live fields; changelog embeds the canonical history once; 404 has noindex and two recovery links', () => {
  const quality = readFileSync(new URL('docs/data-quality/index.html', root), 'utf8');
  assert.ok(quality.includes('id="quality-sources"') && quality.includes('id="quality-result"') && quality.includes('data-quality-status'));
  const change = readFileSync(new URL('docs/changelog/index.html', root), 'utf8');
  assert.equal([...change.matchAll(/id="canonical-changelog"/g)].length, 1);
  assert.ok(change.includes('<pre lang="id" tabindex="0" dir="ltr" id="canonical-changelog">'));
  assert.ok(change.includes('/blob/HEAD/CHANGELOG.md'));
  const missing = readFileSync(new URL('404.html', root), 'utf8');
  assert.ok(missing.includes('<meta name="robots" content="noindex">'));
  for (const lang of ['id', 'en', 'ar']) {
    const article = missing.match(new RegExp(`<article data-locale-panel="${lang}"[^>]*>([\\s\\S]*?)</article>`))?.[1];
    assert.ok(article && article.includes('class="button primary" href="/"') && article.includes('class="button" href="/docs/"'));
  }
});

import { cpSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
test('Clean source generator recreates every route and rejects foreign output', () => {
  const project = new URL('../../', import.meta.url), stage = mkdtempSync(join(tmpdir(), 'tenrusl-frontend-'));
  try {
    for (const name of ['frontend', 'src/core', 'scripts/build-frontend.mjs', 'docs/openapi.yaml', 'CHANGELOG.md', 'package.json']) {
      const dest = join(stage, name); mkdirSync(join(dest, '..'), { recursive: true }); cpSync(new URL(name, project), dest, { recursive: true });
    }
    rmSync(join(stage, 'src/core/frontend-inventory.ts'));
    const run = (...args: string[]) => spawnSync(process.execPath, [...(Number(process.versions.node.split('.')[0]) < 24 ? ['--experimental-strip-types'] : []), 'scripts/build-frontend.mjs', ...args], { cwd: stage, encoding: 'utf8', timeout: 30000 });
    const first = run(); assert.equal(first.status, 0, first.stderr);
    const manifest = readFileSync(join(stage, 'public/assets/frontend-manifest.json'));
    assert.equal(JSON.parse(manifest.toString()).routes['/'], 'index.html');
    assert.equal(run().status, 0); assert.deepEqual(readFileSync(join(stage, 'public/assets/frontend-manifest.json')), manifest);
    assert.equal(run('--check').status, 0);
    const sprite = readFileSync(join(stage, 'public/assets/icons.svg'), 'utf8'); const symbols = new Set([...sprite.matchAll(/<symbol\b[^>]*\bid="([^"]+)"/g)].map(x => x[1]));
    for (const key of Object.values(TENRUSL_FRONTEND_ROUTES)) for (const ref of readFileSync(join(stage, 'public', key), 'utf8').matchAll(/href="\/assets\/icons\.svg#([^"]+)"/g)) assert.ok(symbols.has(ref[1]), ref[1]);
    // Test SEO in a disposable source tree. Never write a guessed domain to project configuration.
    const site = join(stage, 'frontend/site.json'); const fixtureOrigin = 'https://seo.example.invalid';
    const setSite = (canonicalOrigin: unknown, reviewed: unknown) => writeFileSync(site, JSON.stringify({ canonicalOrigin, reviewed }));
    setSite(null, false); assert.equal(run().status, 0);
    assert.doesNotMatch(readFileSync(join(stage, 'public/index.html'), 'utf8'), /rel="canonical"|hreflang=/);
    assert.doesNotMatch(readFileSync(join(stage, 'public/sitemap.xml'), 'utf8'), /<loc>/);
    assert.doesNotMatch(readFileSync(join(stage, 'public/robots.txt'), 'utf8'), /Sitemap:/);
    for (const [origin, reviewed] of [[null, true], [fixtureOrigin, false], ['http://seo.example.invalid', true], [fixtureOrigin + '/', true], [fixtureOrigin + '/path', true], ['https://user@seo.example.invalid', true], [fixtureOrigin + '?q=1', true], [fixtureOrigin + '#x', true], [fixtureOrigin, 'true']]) {
      setSite(origin, reviewed); assert.notEqual(run().status, 0, `accepted invalid canonical: ${origin}`);
    }
    setSite(fixtureOrigin, true); const reviewed = run(); assert.equal(reviewed.status, 0, reviewed.stderr); assert.equal(run('--check').status, 0);
    const urls = [...readFileSync(join(stage, 'public/sitemap.xml'), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
    assert.deepEqual(urls.sort(), Object.keys(TENRUSL_FRONTEND_ROUTES).filter(route => route !== '/404.html').map(route => fixtureOrigin + route).sort());
    assert.match(readFileSync(join(stage, 'public/robots.txt'), 'utf8'), /Sitemap: https:\/\/seo\.example\.invalid\/sitemap\.xml/);
    for (const [route, key] of Object.entries(TENRUSL_FRONTEND_ROUTES)) {
      const html = readFileSync(join(stage, 'public', key), 'utf8'); assert.doesNotMatch(html, /hreflang=/);
      if (route === '/404.html') { assert.doesNotMatch(html, /rel="canonical"/); assert.match(html, /name="robots" content="noindex"/); }
      else assert.ok(html.includes(`rel="canonical" href="${fixtureOrigin + route}"`), route);
    }
    const home = join(stage, 'frontend/pages/home.json'), validHome = readFileSync(home, 'utf8');
    for (const mode of ['blank title', 'missing description', 'unexpected locale', 'blank body']) {
      const page = JSON.parse(validHome); if (mode === 'blank title') page.locales.ar.title = ' '; else if (mode === 'missing description') delete page.locales.en.description; else if (mode === 'unexpected locale') page.locales.fr = page.locales.en; else page.locales.id.sections[0].body = ' ';
      writeFileSync(home, JSON.stringify(page)); assert.notEqual(run().status, 0, mode);
    }
    writeFileSync(home, validHome); assert.equal(run('--check').status, 0);
    writeFileSync(join(stage, 'public/foreign.txt'), 'unexpected'); assert.notEqual(run('--check').status, 0);
  } finally { rmSync(stage, { recursive: true, force: true }); }
});


test('JSON transport rejects mixed release versions, malformed body, timeout and abort, preserves HTTP errors', async () => {
  const client = await import(new URL('../../frontend/assets/js/api-client.js', import.meta.url).href);
  const originalFetch = globalThis.fetch; const originalLocation = Object.getOwnPropertyDescriptor(globalThis, 'location');
  Object.defineProperty(globalThis, 'location', { configurable: true, value: new URL('https://example.invalid') });
  const version = 'v1.0.1-canonical.5';
  const response = (data: unknown, status = 200, release = version) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'x-tenrusl-data-version': release } });
  const success = { success: true, meta: { data_version: version }, data: [{ id: '6201', nama: 'Uji' }] };
  try {
    globalThis.fetch = async () => response(success);
    assert.deepEqual((await client.requestApi('/provinsi', {}, { expectedVersion: version })).data, success.data);
    globalThis.fetch = async () => response(success, 200, 'v1.0.1-canonical.6');
    await assert.rejects(() => client.requestApi('/provinsi'), { code: 'INVALID_RESPONSE' });
    await assert.rejects(() => client.requestApi('/provinsi', {}, { expectedVersion: version }), { code: 'INVALID_RESPONSE' });
    for (const status of [429, 503]) { globalThis.fetch = async () => response({ success: false, error: { code: 'SERVICE_UNAVAILABLE', message: 'Retry' } }, status); await assert.rejects(() => client.requestApi('/provinsi'), { status, code: 'SERVICE_UNAVAILABLE' }); }
    globalThis.fetch = async () => new Response('{', { headers: { 'content-type': 'application/json' } });
    await assert.rejects(() => client.requestApi('/provinsi'), { code: 'INVALID_RESPONSE' });
    let fetched = false; globalThis.fetch = async () => { fetched = true; return response(success); }; const controller = new AbortController(); controller.abort();
    await assert.rejects(() => client.requestApi('/provinsi', {}, { signal: controller.signal }), { code: 'CANCELLED' }); assert.equal(fetched, false);
    globalThis.fetch = async (_url, init) => new Promise<Response>((_, reject) => init?.signal?.addEventListener('abort', () => reject(init.signal?.reason), { once: true }));
    await assert.rejects(() => client.requestApi('/provinsi', {}, { timeout: 5 }), { code: 'TIMEOUT' });
    const late = new AbortController(); globalThis.fetch = async () => { late.abort(); return new Response(null, { headers: { 'x-tenrusl-data-version': version } }); };
    await assert.rejects(() => client.requestApi('/provinsi', {}, { method: 'HEAD', signal: late.signal }), { code: 'CANCELLED' });
  } finally { globalThis.fetch = originalFetch; if (originalLocation) Object.defineProperty(globalThis, 'location', originalLocation); else Reflect.deleteProperty(globalThis, 'location'); }
});

test('Deployment byte verification rejects a same-size rewrite, short/oversize and interrupted response', async () => {
  const { tenruslVerifyResponseBytes } = await import('../../scripts/validate-deployment.mts');
  const bytes = Buffer.from('exact HTML / Excel'); const sha = createHash('sha256').update(bytes).digest('hex');
  await tenruslVerifyResponseBytes(new Response(bytes), bytes.length, sha, 1024);
  for (const data of [Buffer.from('Exact HTML / Excel'), bytes.subarray(1), Buffer.concat([bytes, Buffer.from('!')])]) await assert.rejects(() => tenruslVerifyResponseBytes(new Response(data), bytes.length, sha, 1024));
  let cancelled = false; const stream = new ReadableStream<Uint8Array>({ pull(c) { c.enqueue(new Uint8Array(128)); }, cancel() { cancelled = true; } }, { highWaterMark: 0 });
  await assert.rejects(() => tenruslVerifyResponseBytes(new Response(stream), bytes.length, sha, 1024)); assert.equal(cancelled, true);
  await assert.rejects(() => tenruslVerifyResponseBytes(new Response(new ReadableStream({ pull(c) { c.error(new Error('origin interrupted')); } })), bytes.length, sha, 1024));
});


test('Recovery packaging includes Excel source and explicit TAP test script', () => {
  const manifest = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
  assert.match(manifest.scripts['test:excel'], /--test-reporter=tap/);
  assert.ok(manifest.files.includes('public/assets/js/excel.js'));
  const rules = readFileSync(new URL('../../.dockerignore', import.meta.url), 'utf8').split(/\r?\n/);
  assert.ok(rules.includes('!frontend/assets/js/excel.js'));
  assert.ok(rules.indexOf('!frontend/assets/js/excel.js') < rules.lastIndexOf('**/.env'));
  assert.ok(readFileSync(new URL('../../frontend/shell.html', import.meta.url), 'utf8').includes('class="button github-link"'));
});


test('Formatter normalizes Windows separators and case without changing POSIX case sensitivity', async () => {
  const { win32, posix } = await import('node:path');
  const { tenruslFormatPath } = await import(new URL('../../scripts/format-source.mjs', import.meta.url).href);
  const root = 'C:/laragon/www/TenRusl';
  const expected = 'c:/laragon/www/tenrusl/adapters/bun/index.ts';
  for (const name of ['C:/laragon/www/TenRusl/adapters/bun/index.ts', 'c:\\LARAGON\\www\\TenRusl\\adapters\\bun\\index.ts', 'adapters/bun/index.ts']) assert.equal(tenruslFormatPath(name, root, win32, false), expected);
  assert.notEqual(tenruslFormatPath('/tmp/A.ts', '/tmp', posix, true), tenruslFormatPath('/tmp/a.ts', '/tmp', posix, true));
});


test('Npm pack evidence requires complete JSON, matching identity and exact inventory totals', async () => {
  const { tenruslParsePackReport, tenruslPackEnvironment } = await import(new URL('../../scripts/quality-gate.mjs', import.meta.url).href);
  const pkg = { name: 'tenrusl-fixture', version: '1.0.0' };
  const entry = { ...pkg, files: [{ path: 'package.json', size: 10 }, { path: 'README.md', size: 20 }], entryCount: 2, unpackedSize: 30 };
  const valid = JSON.stringify([entry]);
  assert.deepEqual(tenruslParsePackReport(valid, pkg), entry);
  assert.deepEqual(tenruslParsePackReport('\uFEFF' + valid + '\r\n', pkg), entry);
  for (const invalid of ['', 'tenrusl-fixture.tgz', 'npm notice\n' + valid, '{}', JSON.stringify([entry, entry]), JSON.stringify([{ ...entry, name: 'other' }]), JSON.stringify([{ ...entry, version: '0.0.0' }]), JSON.stringify([{ ...entry, entryCount: 1 }]), JSON.stringify([{ ...entry, unpackedSize: 31 }]), JSON.stringify([{ ...entry, files: [entry.files[0], entry.files[0]], unpackedSize: 20 }]), JSON.stringify([{ ...entry, files: [{ path: 'package.json', size: -1 }], entryCount: 1, unpackedSize: 1 }])]) assert.equal(tenruslParsePackReport(invalid, pkg), null);
  const env = { NPM_CONFIG_LOGLEVEL: 'silent', npm_config_json: 'false', 'npm_config_allow-scripts': 'false', npm_config_foreground_scripts: 'true', npm_config_progress: 'true', npm_config_registry: 'https://registry.example.invalid/', npm_config_ignore_scripts: 'true', PATH: 'fixture' };
  assert.deepEqual(tenruslPackEnvironment(env), { npm_config_registry: env.npm_config_registry, npm_config_ignore_scripts: 'true', PATH: 'fixture' });
});
