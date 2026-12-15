import { test } from 'vitest';
import tenruslAssert from 'node:assert/strict';
import { mkdtemp, writeFile, mkdir, readFile, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { once } from 'node:events';
import { request, createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createHash } from 'node:crypto';
import { tenruslCreateNodeServer, tenruslLocalAssets, TenRuslLocalStorage, tenruslLoadLocalConfig, tenruslVerifyLocalRelease } from '../../adapters/node/index.ts';
import tenruslWorker, { tenruslMime, tenruslRemoteAssets, TenRuslFetchStorage } from '../../adapters/cloudflare-worker/index.ts';
import tenruslNetlify from '../../adapters/netlify/index.ts';
import tenruslVercel from '../../adapters/vercel/index.ts';
import tenruslPages, { onRequest as tenruslPagesRequest } from '../../adapters/cloudflare-pages/index.ts';
import { tenruslCreateConfig } from '../../src/core/config.ts';
import { tenruslCreateFixture, TENRUSL_TEST_VERSION } from '../../vitest.config.ts';
/** Use native HTTP for ordinary conditional GET: Fetch injects no-cache on conditional requests.
 * The cache suite separately tests that explicit revalidation directive, without hiding the defect. */
async function tenruslNativeHttp(tenruslUrl: string, tenruslInit?: RequestInit): Promise<Response> {
    return new Promise((tenruslResolve, tenruslReject) => {
        const tenruslReq = request(tenruslUrl, { method: tenruslInit?.method ?? 'GET', headers: Object.fromEntries(new Headers(tenruslInit?.headers).entries()) }, tenruslRes => {
            const tenruslChunks: Buffer[] = [];
            tenruslRes.on('data', (tenruslChunk: Buffer) => tenruslChunks.push(tenruslChunk));
            tenruslRes.on('error', tenruslReject);
            tenruslRes.on('end', () => {
                try {
                    const tenruslBody = Buffer.concat(tenruslChunks);
                    const tenruslStatus = tenruslRes.statusCode!;
                    const tenruslNoBody = tenruslInit?.method === 'HEAD' || [204, 304].includes(tenruslStatus);
                    if (tenruslNoBody)
                        tenruslAssert.equal(tenruslBody.length, 0);
                    const tenruslHeaders = new Headers();
                    for (const [tenruslKey, tenruslValue] of Object.entries(tenruslRes.headers)) {
                        if (tenruslValue !== undefined)
                            tenruslHeaders.set(tenruslKey, Array.isArray(tenruslValue) ? tenruslValue.join(', ') : tenruslValue);
                    }
                    tenruslResolve(new Response(tenruslNoBody ? null : new Uint8Array(tenruslBody), { status: tenruslStatus, headers: tenruslHeaders }));
                }
                catch (tenruslError) {
                    tenruslReject(tenruslError);
                }
            });
        });
        tenruslReq.setTimeout(5000, () => tenruslReq.destroy(new Error('TenRusl test HTTP timeout')));
        tenruslReq.on('error', tenruslReject);
        tenruslReq.end();
    });
}
async function tenruslHeaderFixture(tenruslTest: (tenruslFetch: (tenruslPath: string, tenruslInit?: RequestInit) => Promise<Response>, tenruslHtml: string) => Promise<void>, tenruslMode: 'node' | 'worker' | 'pages') {
    const tenruslRoot = await mkdtemp(join(tmpdir(), 'tenrusl-headers-'));
    try {
        const tenruslPublic = join(tenruslRoot, 'public');
        const tenruslData = join(tenruslPublic, 'data', TENRUSL_TEST_VERSION);
        await mkdir(tenruslData, { recursive: true });
        const tenruslHtml = await readFile(new URL('../../public/index.html', import.meta.url), 'utf8');
        await writeFile(join(tenruslPublic, 'index.html'), tenruslHtml);
        await writeFile(join(tenruslPublic, 'index.html.bak'), 'PRIVATE');
        for (const [tenruslKey, tenruslValue] of tenruslCreateFixture().tenruslFiles) {
            const tenruslPath = join(tenruslData, tenruslKey);
            await mkdir(dirname(tenruslPath), { recursive: true });
            await writeFile(tenruslPath, tenruslValue);
        }
        if (tenruslMode === 'node') {
            const tenruslServer = tenruslCreateNodeServer(tenruslCreateConfig({ environment: 'test', dataVersion: TENRUSL_TEST_VERSION, publicDir: tenruslPublic, dataDir: tenruslData }, {}));
            try {
                tenruslServer.listen(0, '127.0.0.1');
                await once(tenruslServer, 'listening');
                const tenruslOrigin = `http://127.0.0.1:${(tenruslServer.address() as AddressInfo).port}`;
                await tenruslTest((tenruslPath, tenruslInit) => tenruslNativeHttp(tenruslOrigin + tenruslPath, tenruslInit), tenruslHtml);
                const tenruslStatus = await new Promise<number | undefined>((tenruslResolve, tenruslReject) => { const tenruslReq = request({ hostname: '127.0.0.1', port: (tenruslServer.address() as AddressInfo).port, path: '/data/../index.html' }, tenruslRes => { tenruslRes.resume(); tenruslRes.once('end', () => tenruslResolve(tenruslRes.statusCode)); }); tenruslReq.on('error', tenruslReject); tenruslReq.end(); });
                tenruslAssert.equal(tenruslStatus, 400);
            }
            finally {
                tenruslServer.closeAllConnections();
                await new Promise<void>(tenruslResolve => tenruslServer.close(() => tenruslResolve()));
            }
        }
        else {
            const tenruslAssets = tenruslLocalAssets(new TenRuslLocalStorage(tenruslPublic));
            const files=tenruslCreateFixture().tenruslFiles;
            const origin='https://distribution.example.invalid';
            const pin=createHash('sha256').update(files.get('checksum.json')!).digest('hex');
            const entries=[...files].filter(([key])=>key.startsWith('download/')).map(([path,text])=>({path,bytes:Buffer.byteLength(text),sha256:createHash('sha256').update(text).digest('hex')}));
            await writeFile(join(tenruslPublic,'distribution-routing.json'),JSON.stringify({version:TENRUSL_TEST_VERSION,origin,checksum_sha256:pin,entries}));
            const tenruslEnv = { ASSETS: { fetch: (req:Request) => {const key=new URL(req.url).pathname.slice(1)||'index.html';if(key==='distribution-routing.json')return Promise.resolve(new Response(JSON.stringify({version:TENRUSL_TEST_VERSION,origin,checksum_sha256:pin,entries})));return tenruslAssets(key,req.method==='HEAD'?'HEAD':'GET',req.signal);} }, TENRUSL_CACHE_ENABLED: 'true', TENRUSL_DATA_VERSION: TENRUSL_TEST_VERSION,TENRUSL_ASSET_ORIGIN:origin,TENRUSL_RELEASE_CHECKSUM_SHA256:pin };
            const previous=globalThis.fetch;
            globalThis.fetch=async(input,init)=>{const url=new URL(String(input));tenruslAssert.equal(url.origin,origin);tenruslAssert.equal(init?.redirect,'error');const key=url.pathname.slice(('/data/'+TENRUSL_TEST_VERSION+'/').length);const text=files.get(key);return text===undefined?new Response(null,{status:404}):new Response(init?.method==='HEAD'?null:text,{headers:{'content-type':tenruslMime(key),'content-length':String(Buffer.byteLength(text))}});};
            try {
                await tenruslTest((path,init)=>{const req=new Request('https://tenrusl.example'+path,init);return tenruslMode==='worker'?tenruslWorker.fetch(req,tenruslEnv):tenruslPages.fetch(req,tenruslEnv);},tenruslHtml);
                if(tenruslMode==='pages'){const response=await tenruslPagesRequest({request:new Request('https://tenrusl.example/api/v1/provinsi/6201',{method:'HEAD'}),env:tenruslEnv});tenruslAssert.equal(response.status,200);tenruslAssert.equal(response.body,null);}
                const mismatch={...tenruslEnv,TENRUSL_ASSET_ORIGIN:'https://wrong.example.invalid'};
                const response=await tenruslWorker.fetch(new Request('https://tenrusl.example/api/v1/download/csv'),mismatch);
                tenruslAssert.equal(response.status,503);
            } finally {globalThis.fetch=previous;}

        }
    }
    finally {
        await rm(tenruslRoot, { recursive: true, force: true });
    }
}
for (const tenruslMode of ['node', 'worker', 'pages'] as const)
    test(`TenRusl ${tenruslMode} ${tenruslMode === 'node' ? 'native HTTP' : 'binding simulation'} header and stream contract`, async () => {
        await tenruslHeaderFixture(async (tenruslFetch, tenruslHtml) => {
            const tenruslPath = '/api/v1/provinsi/6201';
            const tenruslFirst = await tenruslFetch(tenruslPath, { headers: { Origin: 'https://client.example' } });
            tenruslAssert.equal(tenruslFirst.status, 200);
            tenruslAssert.equal(tenruslFirst.headers.get('access-control-allow-origin'), '*');
            tenruslAssert.equal(tenruslFirst.headers.get('x-content-type-options'), 'nosniff');
            tenruslAssert.equal(tenruslFirst.headers.get('x-frame-options'), 'DENY');
            tenruslAssert.equal(tenruslFirst.headers.get('referrer-policy'), 'no-referrer');
            tenruslAssert.match(tenruslFirst.headers.get('permissions-policy') ?? '', /camera=\(\)/);
            tenruslAssert.match(tenruslFirst.headers.get('content-security-policy') ?? '', /default-src 'none'/);
            tenruslAssert.equal(tenruslFirst.headers.get('x-tenrusl-data-version'), TENRUSL_TEST_VERSION);
            tenruslAssert.equal(tenruslFirst.headers.get('x-tenrusl-cache'), 'MISS');
            if (tenruslMode === 'node')
                tenruslAssert.equal(tenruslFirst.headers.get('strict-transport-security'), null);
            else
                tenruslAssert.match(tenruslFirst.headers.get('strict-transport-security') ?? '', /max-age=/);
            const tenruslTag = tenruslFirst.headers.get('etag');
            tenruslAssert.ok(tenruslTag);
            tenruslAssert.equal((await tenruslFirst.json()).data.id, '6201');
            const tenruslHead = await tenruslFetch(tenruslPath, { method: 'HEAD' });
            tenruslAssert.equal(tenruslHead.status, 200);
            tenruslAssert.equal(tenruslHead.body, null);
            tenruslAssert.equal(await tenruslHead.text(), '');
            tenruslAssert.equal(tenruslHead.headers.get('etag'), tenruslTag);
            const tenruslConditional = await tenruslFetch(tenruslPath, { headers: { 'If-None-Match': tenruslTag } });
            tenruslAssert.equal(tenruslConditional.status, 304);
            tenruslAssert.equal(tenruslConditional.body, null);
            const tenruslOptions = await tenruslFetch(tenruslPath, { method: 'OPTIONS', headers: { Origin: 'https://client.example', 'Access-Control-Request-Method': 'GET' } });
            tenruslAssert.equal(tenruslOptions.status, 204);
            tenruslAssert.equal(tenruslOptions.body, null);
            for (const [tenruslFormat, tenruslFile, tenruslMime] of [['json', 'all.min.json', 'application/json'], ['csv', 'all.csv', 'text/csv'], ['ndjson', 'all.ndjson', 'application/x-ndjson']]) {
                const tenruslResponse = await tenruslFetch('/api/v1/download/' + tenruslFormat);
                tenruslAssert.equal(tenruslResponse.status, 200);
                tenruslAssert.ok(tenruslResponse.headers.get('content-type')?.startsWith(tenruslMime));
                tenruslAssert.match(tenruslResponse.headers.get('content-disposition') ?? '', /attachment/);
                const expected=tenruslCreateFixture().tenruslFiles.get('download/' + tenruslFile)!;
                tenruslAssert.equal(tenruslResponse.headers.get('content-digest'),'sha-256=:'+createHash('sha256').update(expected).digest('base64')+':');
                tenruslAssert.equal(await tenruslResponse.text(),expected);
            }
            const tenruslHome = await tenruslFetch('/');
            tenruslAssert.equal(tenruslHome.status, 200);
            const tenruslCsp = tenruslHome.headers.get('content-security-policy') ?? '';
            tenruslAssert.match(tenruslCsp, /frame-ancestors 'none'/);
            tenruslAssert.doesNotMatch(tenruslCsp.match(/(?:^|;)\s*script-src[^;]*/)?.[0] ?? '', /'unsafe-inline'/);
            tenruslAssert.match(tenruslCsp, /script-src-attr 'none'/);
            const tenruslMetaCsp = tenruslHtml.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/i)?.[1];
            tenruslAssert.ok(tenruslMetaCsp);
            tenruslAssert.doesNotMatch(tenruslMetaCsp, /'unsafe-inline'/);
            for (const tenruslStyle of tenruslHtml.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi))
                tenruslAssert.ok(tenruslMetaCsp.includes(createHash('sha256').update(tenruslStyle[1].replace(/\r\n?/g, '\n')).digest('base64')));
            for (const tenruslScript of tenruslHtml.matchAll(/<script\b(?![^>]*\bsrc\s*=)[^>]*>([\s\S]*?)<\/script>/gi))
                tenruslAssert.ok(tenruslCsp.includes(createHash('sha256').update(tenruslScript[1].replace(/\r\n?/g, '\n')).digest('base64')));
            tenruslAssert.equal(await tenruslHome.text(), tenruslHtml);
            for (const tenruslPath of ['/index.html.bak', '/.env', '/docs/API-REFERENCE.md',`/data/${TENRUSL_TEST_VERSION}/download/all.csv`,'/distribution-routing.json'])
                tenruslAssert.equal((await tenruslFetch(tenruslPath)).status, 404);
        }, tenruslMode);
    });
/** Simulated provider ingress only. No external network requests or production credentials. */
test('TenRusl Netlify and Vercel remote-origin adapter simulations', async () => {
    const tenruslFixture = tenruslCreateFixture();
    const tenruslOrigin = 'https://assets.example';
    const tenruslGlobal = globalThis as typeof globalThis & {
        Netlify?: {
            env: {
                get(tenruslKey: string): string | undefined;
            };
        };
    };
    const tenruslOldNetlify = tenruslGlobal.Netlify;
    const tenruslOldFetch = globalThis.fetch;
    const tenruslOldOrigin = process.env.TENRUSL_ASSET_ORIGIN;
    const tenruslOldVersion = process.env.TENRUSL_DATA_VERSION;
    const oldPin=process.env.TENRUSL_RELEASE_CHECKSUM_SHA256;
    const pin=createHash('sha256').update(tenruslFixture.tenruslFiles.get('checksum.json')!).digest('hex');
    let tenruslRequests = 0;
    try {
        process.env.TENRUSL_ASSET_ORIGIN = tenruslOrigin;
        process.env.TENRUSL_DATA_VERSION = TENRUSL_TEST_VERSION;
        process.env.TENRUSL_RELEASE_CHECKSUM_SHA256=pin;
        tenruslGlobal.Netlify = { env: { get: tenruslKey => ({ TENRUSL_ASSET_ORIGIN: tenruslOrigin, TENRUSL_DATA_VERSION: TENRUSL_TEST_VERSION, TENRUSL_RATE_LIMIT_ENABLED: 'true',TENRUSL_RELEASE_CHECKSUM_SHA256:pin } as Record<string, string>)[tenruslKey] } };
        globalThis.fetch = async (tenruslInput, tenruslInit) => {
            const tenruslUrl = new URL(tenruslInput instanceof Request ? tenruslInput.url : String(tenruslInput));
            tenruslAssert.equal(tenruslUrl.origin, tenruslOrigin);
            tenruslAssert.equal(tenruslInit?.redirect, 'error');
            tenruslAssert.equal(tenruslInit?.credentials, 'omit');
            tenruslRequests++;
            const tenruslKey = tenruslUrl.pathname.slice(('/data/' + TENRUSL_TEST_VERSION + '/').length);
            const tenruslText = tenruslFixture.tenruslFiles.get(tenruslKey);
            if (tenruslText === undefined)
                return new Response(null, { status: 404 });
            return new Response(tenruslInit?.method === 'HEAD' ? null : tenruslText, { headers: { 'content-type': tenruslMime(tenruslKey), 'content-length':String(Buffer.byteLength(tenruslText)) } });
        };
        const tenruslNetlifyResponse = await tenruslNetlify(new Request('https://api.example/api/v1/provinsi/6201'), { ip: '192.0.2.1' });
        tenruslAssert.equal(tenruslNetlifyResponse.status, 200);
        tenruslAssert.equal((await tenruslNetlifyResponse.json()).data.id, '6201');
        const tenruslNetlifyHead = await tenruslNetlify(new Request('https://api.example/api/v1/download/csv', { method: 'HEAD' }), { ip: '192.0.2.1' });
        tenruslAssert.equal(tenruslNetlifyHead.status, 200);
        tenruslAssert.equal(tenruslNetlifyHead.body, null);
        const tenruslServer = createServer((tenruslReq, tenruslRes) => void tenruslVercel(tenruslReq, tenruslRes));
        try {
            tenruslServer.listen(0, '127.0.0.1');
            await once(tenruslServer, 'listening');
            const tenruslBase = `http://127.0.0.1:${(tenruslServer.address() as AddressInfo).port}/api/v1`;
            const tenruslDetail = await tenruslNativeHttp(tenruslBase + '/provinces/6201');
            tenruslAssert.equal(tenruslDetail.status, 200);
            tenruslAssert.equal((await tenruslDetail.json()).data.id, '6201');
            const tenruslDownload = await tenruslNativeHttp(tenruslBase + '/download/ndjson');
            tenruslAssert.equal(tenruslDownload.status, 200);
            tenruslAssert.match(tenruslDownload.headers.get('content-type') ?? '', /ndjson/);
            tenruslAssert.equal(await tenruslDownload.text(), tenruslFixture.tenruslFiles.get('download/all.ndjson'));
        }
        finally {
            tenruslServer.closeAllConnections();
            await new Promise<void>(tenruslResolve => tenruslServer.close(() => tenruslResolve()));
        }
        tenruslAssert.ok(tenruslRequests >= 4);
    }
    finally {
        globalThis.fetch = tenruslOldFetch;
        if(oldPin===undefined)delete process.env.TENRUSL_RELEASE_CHECKSUM_SHA256;else process.env.TENRUSL_RELEASE_CHECKSUM_SHA256=oldPin;
        if (tenruslOldNetlify === undefined)
            delete tenruslGlobal.Netlify;
        else
            tenruslGlobal.Netlify = tenruslOldNetlify;
        if (tenruslOldOrigin === undefined)
            delete process.env.TENRUSL_ASSET_ORIGIN;
        else
            process.env.TENRUSL_ASSET_ORIGIN = tenruslOldOrigin;
        if (tenruslOldVersion === undefined)
            delete process.env.TENRUSL_DATA_VERSION;
        else
            process.env.TENRUSL_DATA_VERSION = tenruslOldVersion;
    }
});
test('TenRusl remote provider rejects insecure origin, path traversal and HTML fallback', async () => {
    tenruslAssert.throws(() => tenruslRemoteAssets('http://assets.example'));
    tenruslAssert.throws(() => tenruslRemoteAssets('https://assets.example/private'));
    const tenruslStorage = new TenRuslFetchStorage(async () => new Response('<html>error</html>', { headers: { 'content-type': 'text/html' } }), 'data/' + TENRUSL_TEST_VERSION);
    await tenruslAssert.rejects(() => tenruslStorage.read('meta.json'));
    await tenruslAssert.rejects(() => tenruslStorage.read('../private.json'));
});

test('Generated document CSP permits local scripts without broad script execution',async()=>{
 const {tenruslBuildFrontendCsp}=await import('../../src/core/security.ts');const {TENRUSL_FRONTEND_ROUTES}=await import('../../src/core/frontend-inventory.ts');
 for(const key of Object.values(TENRUSL_FRONTEND_ROUTES)){const html=await readFile(new URL('../../public/'+key,import.meta.url),'utf8');const csp=await tenruslBuildFrontendCsp(html);tenruslAssert.match(csp,/script-src 'self'/);tenruslAssert.doesNotMatch(csp,/unsafe-inline|unsafe-eval|script-src[^;]*\*/);}
});

/** Startup trust is shared by Node, Bun and Deno; no listener opens on a bad pin. */
test('Explicit local release, correct pin, mismatch and symlink rejection', async () => {
    const root=await mkdtemp(join(tmpdir(),'tenrusl-startup-'));
    const fixture=tenruslCreateFixture();
    const catalog=fixture.tenruslFiles.get('checksum.json')!;
    const pin=createHash('sha256').update(catalog).digest('hex');
    const env={NODE_ENV:'production',TENRUSL_DATA_VERSION:TENRUSL_TEST_VERSION,TENRUSL_RELEASE_CHECKSUM_SHA256:pin,TENRUSL_DATA_DIR:root};
    try {
        const config=tenruslLoadLocalConfig(env);
        tenruslAssert.throws(()=>tenruslLoadLocalConfig({...env,TENRUSL_DATA_VERSION:undefined}),/Explicit TENRUSL_DATA_VERSION/);
        tenruslAssert.throws(()=>tenruslVerifyLocalRelease(config));
        await writeFile(join(root,'checksum.json'),catalog);
        tenruslAssert.doesNotThrow(()=>tenruslVerifyLocalRelease(config));
        await writeFile(join(root,'checksum.json'),catalog+' ');
        tenruslAssert.throws(()=>tenruslVerifyLocalRelease(config),/pin mismatch/);
        await rm(join(root,'checksum.json'));
        await writeFile(join(root,'catalog-copy.json'),catalog);
        try { await symlink(join(root,'catalog-copy.json'),join(root,'checksum.json'),'file'); }
        catch(error){ if(process.platform==='win32' && (error as NodeJS.ErrnoException).code==='EPERM')return; throw error; }
        tenruslAssert.throws(()=>tenruslVerifyLocalRelease(config),/Invalid release checksum catalog/);
    } finally { await rm(root,{recursive:true,force:true}); }
});

test('Node ignores spoofed forwarded HTTPS unless the socket peer is trusted',async()=>{
    for(const trustedProxyCidrs of [[],['127.0.0.1/32']]){
        const server=tenruslCreateNodeServer(tenruslCreateConfig({environment:'test',trustedProxyCidrs,publicDir:'./public'},{}));
        try{
            server.listen(0,'127.0.0.1'); await once(server,'listening');
            const base=`http://127.0.0.1:${(server.address() as AddressInfo).port}`;
            for(const path of ['/','/api/v1/definitely-missing']){
                const response=await tenruslNativeHttp(base+path,{headers:{'x-forwarded-proto':'https'}});
                tenruslAssert.equal(response.headers.has('strict-transport-security'),trustedProxyCidrs.length===1);
            }
            const untrusted=await tenruslNativeHttp(base+'/',{headers:{'x-forwarded-proto':'https,http'}});
            tenruslAssert.equal(untrusted.headers.has('strict-transport-security'),false);
        }finally{server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()));}
    }
});

import { tenruslWithServer } from '../helpers/http.ts';
test('Pinned HTTP fixture: HEAD representation digest, GET content digest and logo MIME',async()=>{
 await tenruslWithServer(async origin=>{
  const head=await fetch(origin+'/api/v1/download/csv',{method:'HEAD'});tenruslAssert.equal(head.status,200);tenruslAssert.equal(head.headers.get('content-digest'),null);const repr=head.headers.get('repr-digest');tenruslAssert.ok(repr);tenruslAssert.equal(head.body,null);
  const get=await fetch(origin+'/api/v1/download/csv');tenruslAssert.equal(get.status,200);const bytes=Buffer.from(await get.arrayBuffer());tenruslAssert.equal(repr,'sha-256=:'+createHash('sha256').update(bytes).digest('base64')+':');tenruslAssert.equal(get.headers.get('content-digest'),repr);
  const logo=await fetch(origin+'/assets/logo.svg');tenruslAssert.equal(logo.status,200);tenruslAssert.match(logo.headers.get('content-type')??'',/image\/svg\+xml/);await logo.body?.cancel();
 },{pinned:true});
});
