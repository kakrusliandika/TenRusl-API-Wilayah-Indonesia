/** TenRusl Node HTTP transport and shared local filesystem provider.
 * Deployment directories are read-only trusted release snapshots (not writable by untrusted users).
 * Node and Docker use this same entrypoint. Bun/Deno reuse containment and stream lifecycle. */
import { createServer, type IncomingMessage, type ServerResponse, type Server } from 'node:http';
import { lstat, realpath, open } from 'node:fs/promises';
import { constants, openSync, fstatSync, lstatSync, readSync, closeSync, realpathSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve, relative, isAbsolute, sep, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { once } from 'node:events';
import { tenruslLoadConfig, type TenRuslEnv } from '../../src/core/config.ts';
import { tenruslResolveClientIp, tenruslIsTrustedPeer, tenruslGetHstsHeader } from '../../src/core/security.ts';
import { tenruslToHttpFetchResponse } from '../../src/core/response.ts';
import type { TenRuslApiConfig, TenRuslStorageProvider, TenRuslStorageObject } from '../../src/core/types.ts';
import { tenruslSafeAssetKey, tenruslMime, tenruslReadBounded, tenruslCreateFetchRuntime, tenruslIsApiPath, tenruslTransportError, type TenRuslAssetFetch, type TenRuslFetchRuntime } from '../cloudflare-worker/index.ts';

interface TenRuslLocalStat { isFile: boolean; isDirectory: boolean; isSymlink: boolean; }
export interface TenRuslLocalFile { read(tenruslBuffer: Uint8Array): Promise<number | null>; close(): Promise<void>; }
export interface TenRuslLocalFs {
    stat(tenruslPath: string): Promise<TenRuslLocalStat>;
    realpath(tenruslPath: string): Promise<string>;
    open(tenruslPath: string): Promise<TenRuslLocalFile>;
    missing(tenruslError: unknown): boolean;
}
export const TENRUSL_NODE_FS: TenRuslLocalFs = {
    async stat(tenruslPath) { const tenruslStat = await lstat(tenruslPath); return { isFile: tenruslStat.isFile(), isDirectory: tenruslStat.isDirectory(), isSymlink: tenruslStat.isSymbolicLink() }; },
    realpath,
    async open(tenruslPath) {
        // O_NOFOLLOW where available; all ancestor components were checked before opening.
        const tenruslFile = await open(tenruslPath, constants.O_RDONLY | (process.platform === 'win32' ? 0 : (constants.O_NOFOLLOW ?? 0)));
        try { if (!(await tenruslFile.stat()).isFile()) throw new Error('Not a file'); }
        catch (tenruslError) { await tenruslFile.close(); throw tenruslError; }
        return { async read(tenruslBuffer) { const { bytesRead: tenruslRead } = await tenruslFile.read(tenruslBuffer); return tenruslRead || null; }, close: () => tenruslFile.close() };
    },
    missing(tenruslError) { return typeof tenruslError === 'object' && tenruslError !== null && 'code' in tenruslError && ['ENOENT','ENOTDIR'].includes(String(tenruslError.code)); },
};
function tenruslContained(tenruslRoot: string, tenruslPath: string): boolean {
    const tenruslRelative = relative(tenruslRoot, tenruslPath);
    return tenruslRelative !== '' && tenruslRelative !== '..' && !tenruslRelative.startsWith('..' + sep) && !isAbsolute(tenruslRelative);
}
/** A file handle is closed on EOF, abort, cancel, and read failure. No Readable.toWeb bridge. */
export function tenruslFileStream(tenruslFile: TenRuslLocalFile, tenruslSignal?: AbortSignal): ReadableStream<Uint8Array> {
    let tenruslClosed = false; let tenruslClosing: Promise<void> | undefined;
    let tenruslActiveRead: Promise<number | null> | undefined;
    let tenruslController: ReadableStreamDefaultController<Uint8Array>;
    const tenruslClose = (): Promise<void> => {
        if (!tenruslClosing) {
            tenruslClosed = true;
            tenruslSignal?.removeEventListener('abort', tenruslAbort);
            tenruslClosing = (async () => { await tenruslActiveRead?.catch(() => {}); await tenruslFile.close(); })();
        }
        return tenruslClosing;
    };
    const tenruslAbort = () => {
        if (tenruslClosed) return;
        tenruslController.error(tenruslSignal?.reason ?? new DOMException('Aborted', 'AbortError'));
        void tenruslClose().catch(() => {});
    };
    return new ReadableStream<Uint8Array>({
        start(tenruslTarget) { tenruslController = tenruslTarget; tenruslSignal?.addEventListener('abort', tenruslAbort, { once: true }); if (tenruslSignal?.aborted) tenruslAbort(); },
        async pull(tenruslTarget) {
            if (tenruslClosed) return;
            try {
                const tenruslBuffer = new Uint8Array(64 * 1024);
                tenruslActiveRead = tenruslFile.read(tenruslBuffer);
                const tenruslCount = await tenruslActiveRead;
                tenruslActiveRead = undefined;
                if (tenruslClosed) return;
                if (tenruslCount === null || tenruslCount === 0) {
                    try { await tenruslClose(); } catch (tenruslError) { tenruslTarget.error(tenruslError); return; }
                    // A consumer may cancel during close; the stream is then already settled.
                    try { tenruslTarget.close(); } catch { /* already cancelled */ }
                }
                else tenruslTarget.enqueue(tenruslBuffer.subarray(0, tenruslCount));
            } catch (tenruslError) { if (!tenruslClosed) { tenruslTarget.error(tenruslError); await tenruslClose().catch(() => {}); } }
        },
        cancel: tenruslClose,
    }, { highWaterMark: 0 });
}
export class TenRuslLocalStorage implements TenRuslStorageProvider {
    private readonly tenruslRoot: string;
    private readonly tenruslFs: TenRuslLocalFs;
    constructor(tenruslRoot: string, tenruslFs: TenRuslLocalFs = TENRUSL_NODE_FS) { this.tenruslRoot = resolve(tenruslRoot); this.tenruslFs = tenruslFs; }
    private async tenruslLocate(tenruslKey: string, tenruslSignal?: AbortSignal): Promise<string | null> {
        tenruslSafeAssetKey(tenruslKey); tenruslSignal?.throwIfAborted();
        try {
            const tenruslRootStat = await this.tenruslFs.stat(this.tenruslRoot);
            if (!tenruslRootStat.isDirectory || tenruslRootStat.isSymlink) throw new Error('Invalid storage root');
            const tenruslRoot = await this.tenruslFs.realpath(this.tenruslRoot);
            let tenruslPath = tenruslRoot;
            const tenruslParts = tenruslKey.split('/');
            for (const [tenruslIndex, tenruslPart] of tenruslParts.entries()) {
                tenruslPath = join(tenruslPath, tenruslPart);
                const tenruslStat = await this.tenruslFs.stat(tenruslPath);
                if (tenruslStat.isSymlink || (tenruslIndex === tenruslParts.length - 1 ? !tenruslStat.isFile : !tenruslStat.isDirectory)) throw new Error('Unsafe asset path');
            }
            const tenruslActual = await this.tenruslFs.realpath(tenruslPath);
            if (!tenruslContained(tenruslRoot, tenruslActual) || relative(tenruslPath, tenruslActual) !== '') throw new Error('Unsafe asset path');
            tenruslSignal?.throwIfAborted(); return tenruslActual;
        } catch (tenruslError) { if (this.tenruslFs.missing(tenruslError)) return null; throw tenruslError; }
    }
    createSha256(){const hash=createHash('sha256');return {update(bytes:Uint8Array){hash.update(bytes);},finish(){return hash.digest('hex');}};}
    async exists(tenruslKey: string, tenruslSignal?: AbortSignal): Promise<boolean> { return (await this.tenruslLocate(tenruslKey, tenruslSignal)) !== null; }
    async open(tenruslKey: string, tenruslSignal?: AbortSignal): Promise<ReadableStream<Uint8Array> | null> {
        const tenruslPath = await this.tenruslLocate(tenruslKey, tenruslSignal); if (!tenruslPath) return null;
        const tenruslFile = await this.tenruslFs.open(tenruslPath);
        return tenruslFileStream(tenruslFile, tenruslSignal);
    }
    async read(tenruslKey: string, tenruslSignal?: AbortSignal): Promise<TenRuslStorageObject | null> { const tenruslStream = await this.open(tenruslKey, tenruslSignal); return tenruslStream ? { bytes: await tenruslReadBounded(tenruslStream, 1024 * 1024, tenruslSignal), contentType: tenruslMime(tenruslKey) } : null; }
}
export function tenruslLocalAssets(tenruslStorage: TenRuslLocalStorage): TenRuslAssetFetch {
    return async (tenruslKey, tenruslMethod, tenruslSignal) => {
        try {
            const tenruslHeaders = { 'content-type': tenruslMime(tenruslKey) };
            if (tenruslMethod === 'HEAD') return new Response(null, { status: await tenruslStorage.exists(tenruslKey, tenruslSignal) ? 200 : 404, headers: tenruslHeaders });
            const tenruslStream = await tenruslStorage.open(tenruslKey, tenruslSignal);
            return new Response(tenruslStream, { status: tenruslStream ? 200 : 404, headers: tenruslHeaders });
        } catch { return new Response(null, { status: 404 }); }
    };
}
export function tenruslCreateLocalRuntime(tenruslConfig: TenRuslApiConfig, tenruslFs: TenRuslLocalFs = TENRUSL_NODE_FS): TenRuslFetchRuntime {
    return tenruslCreateFetchRuntime(tenruslConfig, new TenRuslLocalStorage(tenruslConfig.dataDir, tenruslFs), tenruslLocalAssets(new TenRuslLocalStorage(tenruslConfig.publicDir, tenruslFs)));
}
/** Strict origin-form target; no host-header URL construction or query collapse. */
export function tenruslRawPath(tenruslTarget: string): string {
    const tenruslPath = tenruslTarget.split('?', 1)[0];
    if (tenruslTarget.length > 16384 || !tenruslPath.startsWith('/') || tenruslPath.startsWith('//') || /[\\\x00-\x20\x7f#]/.test(tenruslPath) || /%/.test(tenruslPath) || /(?:^|\/)\.{1,2}(?:\/|$)/.test(tenruslPath)) throw new TypeError('Invalid request target');
    return tenruslPath;
}
/** HTTP bridge used by Node and Vercel. Backpressure and downstream disconnect propagate to upstream. */
export async function tenruslWriteNodeResponse(tenruslResponse: Response, tenruslRes: ServerResponse, tenruslSignal: AbortSignal): Promise<void> {
    const tenruslReader = tenruslResponse.body?.getReader();
    const tenruslAbort = () => { void tenruslReader?.cancel().catch(() => {}); };
    tenruslSignal.addEventListener('abort', tenruslAbort, { once: true });
    try {
        tenruslSignal.throwIfAborted();
        tenruslRes.writeHead(tenruslResponse.status, Object.fromEntries(tenruslResponse.headers.entries()));
        if (tenruslReader) while (true) {
            tenruslSignal.throwIfAborted();
            const tenruslItem = await tenruslReader.read();
            tenruslSignal.throwIfAborted();
            if (tenruslItem.done) break;
            if (!tenruslRes.write(tenruslItem.value)) await once(tenruslRes, 'drain', { signal: tenruslSignal });
        }
        tenruslRes.end();
    } finally { tenruslSignal.removeEventListener('abort', tenruslAbort); if (tenruslReader) { await tenruslReader.cancel().catch(() => {}); tenruslReader.releaseLock(); } }
}
export type TenRuslNodeHandler = (tenruslReq: IncomingMessage, tenruslRes: ServerResponse) => Promise<void>;
export function tenruslCreateNodeHandler(tenruslRuntime: TenRuslFetchRuntime): TenRuslNodeHandler {
    return async (tenruslReq, tenruslRes) => {
        const tenruslAbort = new AbortController();
        const tenruslDisconnect = () => { if (!tenruslRes.writableFinished) tenruslAbort.abort(new DOMException('Disconnected', 'AbortError')); };
        tenruslReq.once('aborted', tenruslDisconnect); tenruslRes.once('close', tenruslDisconnect);
        const tenruslMethod = tenruslReq.method ?? 'GET';
        try {
            const tenruslTarget = tenruslReq.url ?? '/';
            let tenruslPath: string;
            try { tenruslPath = tenruslRawPath(tenruslTarget); } catch { await tenruslWriteNodeResponse(tenruslTransportError(tenruslMethod, 400), tenruslRes, tenruslAbort.signal); return; }
            let tenruslResponse: Response;
            // Only a verified immediate peer may assert the original protocol.
            const secure = ('encrypted' in tenruslReq.socket && tenruslReq.socket.encrypted === true) ||
                (tenruslIsTrustedPeer(tenruslReq.socket.remoteAddress, tenruslRuntime.config.trustedProxyCidrs ?? []) && tenruslReq.headers['x-forwarded-proto'] === 'https');
            if (tenruslIsApiPath(tenruslPath)) {
                const tenruslClient = tenruslResolveClientIp(tenruslReq.headers, tenruslReq.socket.remoteAddress, tenruslRuntime.config.trustedProxyCidrs);
                tenruslResponse = tenruslToHttpFetchResponse(await tenruslRuntime.router.handle({ method: tenruslMethod, url: tenruslTarget, headers: tenruslReq.headers, clientId: tenruslClient, signal: tenruslAbort.signal }), tenruslMethod);
            } else if (!['GET', 'HEAD'].includes(tenruslMethod)) {
                tenruslResponse = tenruslTransportError(tenruslMethod, 405);
            } else {
                tenruslResponse = await tenruslRuntime.fetch(new Request(`http://tenrusl.invalid${tenruslTarget}`, { method: tenruslMethod, signal: tenruslAbort.signal }), undefined, secure);
            }
            if (secure) {
                const headers = new Headers(tenruslResponse.headers);
                for (const [name, value] of Object.entries(tenruslGetHstsHeader(true))) headers.set(name, value);
                tenruslResponse = new Response(tenruslResponse.body, { status: tenruslResponse.status, headers });
            }
            await tenruslWriteNodeResponse(tenruslResponse, tenruslRes, tenruslAbort.signal);
        } catch {
            if (tenruslAbort.signal.aborted || tenruslRes.headersSent) tenruslRes.destroy();
            else { try { await tenruslWriteNodeResponse(tenruslTransportError(tenruslMethod), tenruslRes, tenruslAbort.signal); } catch { tenruslRes.destroy(); } }
        } finally { tenruslReq.removeListener('aborted', tenruslDisconnect); tenruslRes.removeListener('close', tenruslDisconnect); }
    };
}
export function tenruslPort(tenruslValue: unknown, tenruslDefault = 3000): number {
    if (tenruslValue === undefined) return tenruslDefault;
    if (typeof tenruslValue !== 'string' || !/^\d+$/.test(tenruslValue) || Number(tenruslValue) < 1 || Number(tenruslValue) > 65535) throw new TypeError('Invalid PORT');
    return Number(tenruslValue);
}
/** Validate a configured listener, not a request Host header. */
export function tenruslListenHost(value: unknown): string {
    if (value === undefined) return '0.0.0.0';
    if (typeof value !== 'string' || !value || value.length > 253 || !/^[A-Za-z0-9.:-]+$/.test(value)) throw new TypeError('Invalid HOST');
    return value;
}
export function tenruslCreateNodeServer(tenruslConfig: TenRuslApiConfig): Server {
    const tenruslHandler = tenruslCreateNodeHandler(tenruslCreateLocalRuntime(tenruslConfig));
    return createServer({ maxHeaderSize: 16384, requestTimeout: 30000, headersTimeout: 15000, keepAliveTimeout: 5000 }, (tenruslReq, tenruslRes) => { void tenruslHandler(tenruslReq, tenruslRes); });
}
/** Production/edge must explicitly select a release. The candidate default is local only. */
export function tenruslLoadLocalConfig(env: TenRuslEnv): TenRuslApiConfig {
    const config = tenruslLoadConfig(env);
    if (['production', 'edge'].includes(config.environment ?? '') &&
        (typeof env.TENRUSL_DATA_VERSION !== 'string' || !env.TENRUSL_DATA_VERSION.trim())) {
        throw new TypeError('Explicit TENRUSL_DATA_VERSION required in production/edge');
    }
    return config;
}
/** Fail before listening if the selected pinned catalog is missing, unsafe or altered.
 * Local roots are operator-owned, immutable directories; the runtime reader verifies
 * individual objects against this catalog. No whole-dataset load at startup. */
export function tenruslVerifyLocalRelease(config: TenRuslApiConfig): void {
    if (!config.releaseChecksumSha256) return;
    const root = resolve(config.dataDir);
    const rootStat = lstatSync(root);
    if (!rootStat.isDirectory() || rootStat.isSymbolicLink()) throw new Error('Invalid release root');
    const canonicalRoot = realpathSync(root);
    const catalog = join(canonicalRoot, 'checksum.json');
    const initial = lstatSync(catalog);
    if (!initial.isFile() || initial.isSymbolicLink()) throw new Error('Invalid release checksum catalog');
    const fd = openSync(catalog, constants.O_RDONLY | (process.platform === 'win32' ? 0 : (constants.O_NOFOLLOW ?? 0)));
    try {
        const stat = fstatSync(fd);
        const limit = 16 * 1024 * 1024;
        if (!stat.isFile() || stat.size < 1 || stat.size > limit || stat.ino !== initial.ino || stat.dev !== initial.dev) throw new Error('Invalid release checksum catalog');
        const hash = createHash('sha256');
        const buffer = Buffer.allocUnsafe(64 * 1024);
        let total = 0, count: number;
        while ((count = readSync(fd, buffer, 0, buffer.length, null)) > 0) {
            total += count;
            if (total > limit) throw new Error('Release checksum catalog too large');
            hash.update(buffer.subarray(0, count));
        }
        if (total !== stat.size || hash.digest('hex') !== config.releaseChecksumSha256) throw new Error('Release checksum pin mismatch at startup');
    } finally { closeSync(fd); }
}
export function tenruslStartNode(tenruslEnv: TenRuslEnv = process.env): Server {
    const config = tenruslLoadLocalConfig(tenruslEnv);
    tenruslVerifyLocalRelease(config);
    const tenruslPortNumber = tenruslPort(tenruslEnv.PORT);
    const tenruslHost = tenruslListenHost(tenruslEnv.HOST);
    const tenruslServer = tenruslCreateNodeServer(config);
    let stopping = false;
    const cleanup = () => { process.removeListener('SIGTERM', tenruslShutdown); process.removeListener('SIGINT', tenruslShutdown); };
    const tenruslShutdown = () => {
        if (stopping) return;
        stopping = true;
        const timer = setTimeout(() => tenruslServer.closeAllConnections(), 10000);
        timer.unref();
        tenruslServer.close(() => { clearTimeout(timer); cleanup(); });
    };
    process.once('SIGTERM', tenruslShutdown); process.once('SIGINT', tenruslShutdown);
    tenruslServer.once('close', cleanup);
    tenruslServer.once('error', cleanup);
    tenruslServer.listen(tenruslPortNumber, tenruslHost);
    return tenruslServer;
}
/** Prefer Node's entry-point identity over textual URL comparisons (Windows casing,
 * junctions and symlinks can give argv and import.meta.url different spellings).
 * Older Node versions use canonical filesystem paths. Importing this adapter is inert. */
function tenruslIsNodeEntryPoint(): boolean {
    const tenruslMeta: ImportMeta & { main?: boolean } = import.meta;
    if (typeof tenruslMeta.main === 'boolean') return tenruslMeta.main;
    const tenruslEntry = process.argv[1];
    if (!tenruslEntry) return false;
    try {
        return relative(realpathSync(resolve(tenruslEntry)), realpathSync(fileURLToPath(import.meta.url))) === '';
    } catch { return false; }
}

function tenruslNodeStartupError(tenruslError: unknown): void {
    const tenruslMessage = tenruslError instanceof Error ? tenruslError.message : 'Unknown startup error';
    console.error(`[TenRusl] Startup/server error: ${tenruslMessage}`);
    process.exitCode = 1;
}

if (tenruslIsNodeEntryPoint()) {
    console.info('[TenRusl] Starting Node HTTP server...');
    try {
        const tenruslServer = tenruslStartNode();
        tenruslServer.once('listening', () => {
            const tenruslAddress = tenruslServer.address();
            if (tenruslAddress && typeof tenruslAddress !== 'string') {
                const tenruslHost = tenruslAddress.address === '0.0.0.0' ? '127.0.0.1' : tenruslAddress.address === '::' ? '::1' : tenruslAddress.address;
                const tenruslUrlHost = tenruslHost.includes(':') ? `[${tenruslHost}]` : tenruslHost;
                console.info(`[TenRusl] READY: http://${tenruslUrlHost}:${tenruslAddress.port} (bound to ${tenruslAddress.address})`);
            }
        });
        tenruslServer.on('error', tenruslNodeStartupError);
    } catch (tenruslError) { tenruslNodeStartupError(tenruslError); }
}
