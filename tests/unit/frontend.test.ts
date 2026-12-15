import { test } from 'vitest';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { TENRUSL_FRONTEND_FILES, TENRUSL_FRONTEND_ROUTES } from '../../src/core/frontend-inventory.ts';
import { tenruslPublicKey, tenruslMime } from '../../adapters/cloudflare-worker/index.ts';
const root=new URL('../../public/',import.meta.url);
test('Frontend exact route and digest inventory',()=>{
 const manifest=JSON.parse(readFileSync(new URL('assets/frontend-manifest.json',root),'utf8'));
 assert.equal(Object.keys(TENRUSL_FRONTEND_ROUTES).length,28);
 assert.deepEqual(manifest.routes,TENRUSL_FRONTEND_ROUTES);
 assert.deepEqual([...manifest.files.map((entry:{path:string})=>entry.path),'assets/frontend-manifest.json'].sort(),[...TENRUSL_FRONTEND_FILES].sort());
 for(const entry of manifest.files){const data=readFileSync(new URL(entry.path,root));assert.equal(data.length,entry.bytes);assert.equal(createHash('sha256').update(data).digest('hex'),entry.sha256);}
 for(const [route,key] of Object.entries(TENRUSL_FRONTEND_ROUTES))assert.equal(tenruslPublicKey(route),key);
 for(const key of ['/data/x.json','/.env','/docs/API-REFERENCE.md','/assets/x.js','/assets/%2e%2e/x','/constructor','/prototype','/__proto__'])assert.equal(tenruslPublicKey(key),null);
 assert.equal(tenruslMime('assets/css/app.css'),'text/css; charset=utf-8');assert.equal(tenruslMime('assets/js/app.js'),'text/javascript; charset=utf-8');
});
test('Generated OpenAPI reference matches canonical source and every page has all locales',()=>{
 assert.deepEqual(JSON.parse(readFileSync(new URL('assets/openapi.json',root),'utf8')),JSON.parse(readFileSync(new URL('../../docs/openapi.yaml',import.meta.url),'utf8')));
 for(const key of Object.values(TENRUSL_FRONTEND_ROUTES)){const html=readFileSync(new URL(key,root),'utf8');assert.ok(['id','en','ar'].every(l=>html.includes(`data-locale-panel="${l}"`)));assert.doesNotMatch(html,/<script(?![^>]*\bsrc=)[^>]*>/i);assert.doesNotMatch(html,/<style\b/i);assert.doesNotMatch(html,/'unsafe-inline'|'unsafe-eval'/);}
});

test('Localized shell landmarks and controls reference existing IDs on every route',()=>{
 for(const [route,key] of Object.entries(TENRUSL_FRONTEND_ROUTES)){
  const html=readFileSync(new URL(key,root),'utf8');
  const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(match=>match[1]);
  assert.equal(new Set(ids).size,ids.length,route);
  for(const match of html.matchAll(/aria-controls="([^"]+)"/g))assert.ok(ids.includes(match[1]),route+' missing '+match[1]);
  assert.ok(html.includes('data-ui-label="primary_nav"')&&html.includes('data-ui-label="footer_nav"'));
  assert.equal(html.includes('id="nav-toggle"'),route.startsWith('/docs/'));
  assert.ok(html.includes('id="primary-toggle"'));
 }
});

test('Home is independent and each locale presents exactly two hero actions and live stats',()=>{
 const html=readFileSync(new URL('index.html',root),'utf8');
 assert.doesNotMatch(html,/id="(?:tenrusl-explorer|api-form|region-search)"|src="[^\"]*playground\.js"/);
 for(const lang of ['id','en','ar']){
  const article=html.match(new RegExp(`<article data-locale-panel="${lang}"[^>]*>([\\s\\S]*?)</article>`))?.[1];
  assert.ok(article,lang);
  const actions=article.match(/<div class="actions">([\s\S]*?)<\/div>/)?.[1];
  assert.ok(actions,lang);
  assert.equal([...actions.matchAll(/<a\b/g)].length,2,lang);
  assert.ok(actions.includes('href="/docs/quickstart/"')&&actions.includes('href="/playground/"'));
  assert.equal([...article.matchAll(/data-stat="(?:provinsi|kabupaten|kecamatan|kelurahan)"/g)].length,4);
  assert.ok(article.indexOf('data-stat=')<article.indexOf('id="'+lang+'-section-0"'));
  assert.ok(article.includes('data-live-status role="status"'));
 }
});
test('Documentation has grouped links, breadcrumb, responsive TOC and complete generated API catalog',()=>{
 const overview=readFileSync(new URL('docs/index.html',root),'utf8');
 assert.equal([...overview.matchAll(/class="directory-group"/g)].length,3);
 assert.ok(overview.includes('id="docs-directory"')&&overview.includes('id="docs-search"'));
 for(const [route,key] of Object.entries(TENRUSL_FRONTEND_ROUTES)){
  if(!route.startsWith('/docs/'))continue;
  const html=readFileSync(new URL(key,root),'utf8');
  assert.equal([...html.matchAll(/class="crumb"/g)].length,3,route);
  assert.equal([...html.matchAll(/class="mobile-toc"/g)].length,3,route);
 }
 const spec=JSON.parse(readFileSync(new URL('assets/openapi.json',root),'utf8'));
 const api=readFileSync(new URL('docs/api/index.html',root),'utf8');
 for(const path of Object.keys(spec.paths))assert.ok(api.includes(`/api/v1${path}</code>`),path);
 assert.equal([...api.matchAll(/class="endpoint"/g)].length,Object.keys(spec.paths).length*3);
});

test('Playground renders three independent operations, one response viewer and distinct preview URL',()=>{
 const html=readFileSync(new URL('playground/index.html',root),'utf8');
 for(const id of ['region-explorer','request-builder','search-workspace','region-search','api-form','search-province','api-preview','api-url','api-source','api-status','cancel-api','copy-response','reload-regions','tenrusl-json'])assert.equal([...html.matchAll(new RegExp(`\\bid="${id}"`,'g'))].length,1,id);
 assert.ok(html.includes('id="copy-response" disabled')&&html.includes('id="cancel-api" disabled')&&html.includes('id="copy-request" disabled'));
 const ids=new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]));
 for(const m of html.matchAll(/aria-(?:labelledby|describedby)="([^"]+)"/g))for(const id of m[1].split(/\s+/))assert.ok(ids.has(id),id);
 for(const key of Object.values(TENRUSL_FRONTEND_ROUTES))if(key!=='playground/index.html')assert.doesNotMatch(readFileSync(new URL(key,root),'utf8'),/id="(?:api-preview|region-explorer|search-workspace|request-builder)"/);
});

test('Downloads have a single live release summary, three guarded rows and localized verification instructions',()=>{
 const html=readFileSync(new URL('downloads/index.html',root),'utf8');
 assert.equal([...html.matchAll(/data-pin-status\b/g)].length,1);
 for(const format of ['json','csv','ndjson']){
  assert.equal([...html.matchAll(new RegExp(`data-download-row="${format}"`,'g'))].length,1);
  assert.ok(html.includes(`data-download-link="${format}" role="link" aria-disabled="true"`));
  assert.ok(html.includes(`data-head-format="${format}" disabled`)&&html.includes(`data-copy-digest="${format}" disabled`));
  assert.ok(html.includes(`data-download-bytes="${format}"`)&&html.includes(`data-digest="${format}"`));
 }
 assert.ok(html.indexOf('class="download-list"')<html.indexOf('class="download-instructions"'));
 assert.ok(html.includes('Repr-Digest')&&html.includes('wilayah.csv.part'));
 const js=readFileSync(new URL('assets/js/app.js',root),'utf8');
 assert.ok(js.includes("headers.get('repr-digest')")&&!js.includes("headers.get('content-digest')"));
});
test('Quality uses distinct live fields; changelog embeds the canonical history once; 404 has noindex and two recovery links',()=>{
 const quality=readFileSync(new URL('docs/data-quality/index.html',root),'utf8');
 assert.ok(quality.includes('id="quality-sources"')&&quality.includes('id="quality-result"')&&quality.includes('data-quality-status'));
 const change=readFileSync(new URL('docs/changelog/index.html',root),'utf8');
 assert.equal([...change.matchAll(/id="canonical-changelog"/g)].length,1);
 assert.ok(change.includes('/blob/HEAD/CHANGELOG.md'));
 const missing=readFileSync(new URL('404.html',root),'utf8');
 assert.ok(missing.includes('<meta name="robots" content="noindex">'));
 for(const lang of ['id','en','ar']){
  const article=missing.match(new RegExp(`<article data-locale-panel="${lang}"[^>]*>([\\s\\S]*?)</article>`))?.[1];
  assert.ok(article&&article.includes('class="button primary" href="/"')&&article.includes('class="button" href="/docs/"'));
 }
});

import { cpSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
test('Clean source generator recreates every route and rejects foreign output',()=>{
 const project=new URL('../../',import.meta.url),stage=mkdtempSync(join(tmpdir(),'tenrusl-frontend-'));
 try{
  for(const name of ['frontend','src/core','scripts/build-frontend.mjs','docs/openapi.yaml','CHANGELOG.md','package.json']){
   const dest=join(stage,name);mkdirSync(join(dest,'..'),{recursive:true});cpSync(new URL(name,project),dest,{recursive:true});
  }
  rmSync(join(stage,'src/core/frontend-inventory.ts'));
  const run=(...args:string[])=>spawnSync(process.execPath,[...(Number(process.versions.node.split('.')[0])<24?['--experimental-strip-types']:[]),'scripts/build-frontend.mjs',...args],{cwd:stage,encoding:'utf8',timeout:30000});
  const first=run();assert.equal(first.status,0,first.stderr);
  const manifest=readFileSync(join(stage,'public/assets/frontend-manifest.json'));
  assert.equal(JSON.parse(manifest.toString()).routes['/'],'index.html');
  assert.equal(run().status,0);assert.deepEqual(readFileSync(join(stage,'public/assets/frontend-manifest.json')),manifest);
  assert.equal(run('--check').status,0);
  const sprite=readFileSync(join(stage,'public/assets/icons.svg'),'utf8');const symbols=new Set([...sprite.matchAll(/<symbol\b[^>]*\bid="([^"]+)"/g)].map(x=>x[1]));
  for(const key of Object.values(TENRUSL_FRONTEND_ROUTES))for(const ref of readFileSync(join(stage,'public',key),'utf8').matchAll(/href="\/assets\/icons\.svg#([^"]+)"/g))assert.ok(symbols.has(ref[1]),ref[1]);
  writeFileSync(join(stage,'public/foreign.txt'),'unexpected');assert.notEqual(run('--check').status,0);
 }finally{rmSync(stage,{recursive:true,force:true});}
});
