/** TenRusl — bounded JSON LRU, TTL and single-flight. No background timers or platform globals. */
import type { TenRuslApiConfig, TenRuslCacheEntry, TenRuslCacheOptions, TenRuslCacheStats, TenRuslCacheProvider } from './types.ts';
import { TenRuslError } from './errors.ts';
export { tenruslGenerateETag as generateETag } from './utils/etag.ts';
export type TenRuslCacheStatus = 'HIT' | 'MISS' | 'BYPASS';
export interface TenRuslCacheResult<T> {
    data: T;
    cache: TenRuslCacheStatus;
    etag?: string;
}
export interface TenRuslCacheLoadOptions {
    ttl?: number;
    bypass?: boolean;
    signal?: AbortSignal;
}
export interface TenRuslMemoryOptions extends TenRuslCacheOptions {
    maxInflight?: number;
    maxWaiters?: number;
}
interface TenRuslStoredEntry {
    bytes: Uint8Array;
    size: number;
    timestamp: number;
    expiresAt: number;
    hits: number;
    etag?: string;
}
interface TenRuslFlight<T> {
    promise: Promise<T>;
    controller: AbortController;
    waiters: number;
}
const TENRUSL_ENCODER = new TextEncoder();
const TENRUSL_DECODER = new TextDecoder('utf-8', { fatal: true });
export function tenruslAbortCheck(tenruslSignal?: AbortSignal): void { tenruslSignal?.throwIfAborted(); }
export function tenruslAwaitSignal<T>(tenruslPromise: Promise<T>, tenruslSignal?: AbortSignal): Promise<T> {
    if (!tenruslSignal)
        return tenruslPromise;
    return new Promise<T>((tenruslResolve, tenruslReject) => {
        const tenruslAbort = () => { tenruslSignal.removeEventListener('abort', tenruslAbort); tenruslReject(tenruslSignal.reason); };
        tenruslSignal.addEventListener('abort', tenruslAbort, { once: true });
        tenruslPromise.then(tenruslValue => { tenruslSignal.removeEventListener('abort', tenruslAbort); tenruslResolve(tenruslValue); }, tenruslError => { tenruslSignal.removeEventListener('abort', tenruslAbort); tenruslReject(tenruslError); });
        if (tenruslSignal.aborted)
            tenruslAbort();
    });
}
function tenruslInteger(tenruslValue: number, tenruslMin: number, tenruslMax: number): number {
    if (!Number.isSafeInteger(tenruslValue) || tenruslValue < tenruslMin || tenruslValue > tenruslMax)
        throw new RangeError('Invalid cache limit');
    return tenruslValue;
}
function tenruslBusy(): TenRuslError { return new TenRuslError('Cache work capacity exceeded', 'SERVICE_UNAVAILABLE'); }
/** JSON values only. Serialized payloads are retained, not mutable object graphs.
 * Byte accounting includes payload, UTF-16 key/ETag and a fixed entry allowance;
 * it is not an exact measurement of engine heap or temporary loader allocations. */
export class TenRuslLRUCache<T = unknown> {
    private readonly tenruslEntries = new Map<string, TenRuslStoredEntry>();
    private readonly tenruslFlights = new Map<string, TenRuslFlight<T>>();
    private readonly tenruslBypassControllers = new Set<AbortController>();
    private readonly tenruslEnabled: boolean;
    private readonly tenruslMaxSize: number;
    private readonly tenruslMaxBytes: number;
    private readonly tenruslTtl: number;
    private readonly tenruslMaxInflight: number;
    private readonly tenruslMaxWaiters: number;
    private tenruslBytes = 0;
    private tenruslActive = 0;
    private tenruslHits = 0;
    private tenruslMisses = 0;
    private tenruslBypasses = 0;
    private tenruslEvictions = 0;
    private tenruslCoalesced = 0;
    private tenruslGeneration = 0;
    constructor(tenruslOptions: TenRuslMemoryOptions = {}) {
        this.tenruslEnabled = tenruslOptions.enabled !== false;
        this.tenruslMaxSize = tenruslInteger(tenruslOptions.maxSize ?? 1000, 1, 100000);
        this.tenruslMaxBytes = tenruslInteger(tenruslOptions.maxBytes ?? 32 * 1024 * 1024, 1, 512 * 1024 * 1024);
        this.tenruslTtl = tenruslInteger(tenruslOptions.ttl ?? 3600, 0, 31536000);
        this.tenruslMaxInflight = tenruslInteger(tenruslOptions.maxInflight ?? 16, 1, 1024);
        this.tenruslMaxWaiters = tenruslInteger(tenruslOptions.maxWaiters ?? 64, 1, 1024);
    }
    private tenruslRemove(tenruslKey: string): boolean {
        const tenruslEntry = this.tenruslEntries.get(tenruslKey);
        if (!tenruslEntry)
            return false;
        this.tenruslBytes -= tenruslEntry.size;
        return this.tenruslEntries.delete(tenruslKey);
    }
    private tenruslPeek(tenruslKey: string): TenRuslStoredEntry | undefined {
        const tenruslEntry = this.tenruslEntries.get(tenruslKey);
        if (tenruslEntry && Date.now() >= tenruslEntry.expiresAt) {
            this.tenruslRemove(tenruslKey);
            return undefined;
        }
        return tenruslEntry;
    }
    get(tenruslKey: string): TenRuslCacheEntry<T> | null {
        if (!this.tenruslEnabled) {
            this.tenruslBypasses++;
            return null;
        }
        const tenruslEntry = this.tenruslPeek(tenruslKey);
        if (!tenruslEntry) {
            this.tenruslMisses++;
            return null;
        }
        this.tenruslHits++;
        tenruslEntry.hits++;
        this.tenruslEntries.delete(tenruslKey);
        this.tenruslEntries.set(tenruslKey, tenruslEntry);
        return { data: JSON.parse(TENRUSL_DECODER.decode(tenruslEntry.bytes)) as T, etag: tenruslEntry.etag, timestamp: tenruslEntry.timestamp, expiresAt: tenruslEntry.expiresAt, hits: tenruslEntry.hits };
    }
    set(tenruslKey: string, tenruslData: T, tenruslTtl = this.tenruslTtl, tenruslEtag?: string): boolean {
        tenruslInteger(tenruslTtl, 0, 31536000);
        const tenruslFlight = this.tenruslFlights.get(tenruslKey);
        if (tenruslFlight) {
            this.tenruslFlights.delete(tenruslKey);
            tenruslFlight.controller.abort();
        }
        return this.tenruslStore(tenruslKey, tenruslData, tenruslTtl, tenruslEtag);
    }
    private tenruslStore(tenruslKey: string, tenruslData: T, tenruslTtl = this.tenruslTtl, tenruslEtag?: string): boolean {
        tenruslInteger(tenruslTtl, 0, 31536000);
        this.tenruslRemove(tenruslKey);
        if (!this.tenruslEnabled || tenruslTtl === 0 || tenruslKey.length > 4096 || (tenruslEtag?.length ?? 0) > 1024)
            return false;
        const tenruslText = JSON.stringify(tenruslData);
        if (tenruslText === undefined || tenruslText.length > this.tenruslMaxBytes)
            return false;
        const tenruslPayload = TENRUSL_ENCODER.encode(tenruslText);
        const tenruslSize = tenruslPayload.byteLength + 2 * (tenruslKey.length + (tenruslEtag?.length ?? 0)) + 256;
        if (tenruslSize > this.tenruslMaxBytes)
            return false;
        this.cleanup();
        while (this.tenruslEntries.size >= this.tenruslMaxSize || this.tenruslBytes + tenruslSize > this.tenruslMaxBytes) {
            const tenruslOldest = this.tenruslEntries.keys().next().value;
            if (tenruslOldest === undefined)
                break;
            this.tenruslRemove(tenruslOldest);
            this.tenruslEvictions++;
        }
        const tenruslNow = Date.now();
        this.tenruslEntries.set(tenruslKey, { bytes: tenruslPayload, size: tenruslSize, timestamp: tenruslNow, expiresAt: tenruslNow + tenruslTtl * 1000, hits: 0, etag: tenruslEtag });
        this.tenruslBytes += tenruslSize;
        return true;
    }
    /** Adapter for Phase 02 value-only async cache contract, sharing the same bounded store. */
    asProvider(): TenRuslCacheProvider<T> {
        return { get: async (tenruslKey) => this.get(tenruslKey)?.data, set: async (tenruslKey, tenruslValue, tenruslTtl) => { this.set(tenruslKey, tenruslValue, tenruslTtl); }, delete: async (tenruslKey) => { this.delete(tenruslKey); } };
    }
    has(tenruslKey: string): boolean { return this.tenruslEnabled && this.tenruslPeek(tenruslKey) !== undefined; }
    delete(tenruslKey: string): boolean {
        const tenruslFlight = this.tenruslFlights.get(tenruslKey);
        if (tenruslFlight) {
            this.tenruslFlights.delete(tenruslKey);
            tenruslFlight.controller.abort();
        }
        return this.tenruslRemove(tenruslKey);
    }
    clear(): void {
        this.tenruslGeneration++;
        for (const tenruslFlight of this.tenruslFlights.values())
            tenruslFlight.controller.abort();
        this.tenruslFlights.clear();
        for(const controller of this.tenruslBypassControllers)controller.abort();
        this.tenruslBypassControllers.clear();
        this.tenruslEntries.clear();
        this.tenruslBytes = 0;
        this.tenruslHits = this.tenruslMisses = this.tenruslBypasses = this.tenruslEvictions = this.tenruslCoalesced = 0;
    }
    cleanup(): number { let tenruslCount = 0; for (const tenruslKey of this.tenruslEntries.keys())
        if (!this.tenruslPeek(tenruslKey))
            tenruslCount++; return tenruslCount; }
    size(): number { this.cleanup(); return this.tenruslEntries.size; }
    keys(): string[] { this.cleanup(); return [...this.tenruslEntries.keys()]; }
    destroy(): void { this.clear(); }
    getStats(): TenRuslCacheStats & {
        bytes: number;
        maxBytes: number;
        bypasses: number;
        evictions: number;
        coalesced: number;
        inflight: number;
    } {
        const tenruslTotal = this.tenruslHits + this.tenruslMisses;
        const tenruslSize = this.size();
        return { hits: this.tenruslHits, misses: this.tenruslMisses, size: tenruslSize, hitRate: tenruslTotal ? this.tenruslHits / tenruslTotal : 0, bytes: this.tenruslBytes, maxBytes: this.tenruslMaxBytes, bypasses: this.tenruslBypasses, evictions: this.tenruslEvictions, coalesced: this.tenruslCoalesced, inflight: this.tenruslActive };
    }
    /** Joining an outstanding load is MISS, never HIT. One aborted waiter does not cancel other waiters. */
    async getOrLoad(tenruslKey: string, tenruslLoader: (tenruslSignal: AbortSignal) => Promise<T>, tenruslOptions: TenRuslCacheLoadOptions = {}): Promise<TenRuslCacheResult<T>> {
        tenruslAbortCheck(tenruslOptions.signal);
        tenruslInteger(tenruslOptions.ttl ?? this.tenruslTtl, 0, 31536000);
        if (tenruslKey.length > 4096)
            throw new RangeError('Cache key too long');
        const tenruslBypass = !this.tenruslEnabled || tenruslOptions.bypass === true || (tenruslOptions.ttl ?? this.tenruslTtl) === 0;
        if (tenruslBypass) {
            this.tenruslBypasses++;
            if (this.tenruslActive >= this.tenruslMaxInflight)
                throw tenruslBusy();
            const tenruslController = new AbortController();
            this.tenruslBypassControllers.add(tenruslController);
            const tenruslCancel = () => tenruslController.abort(tenruslOptions.signal?.reason);
            tenruslOptions.signal?.addEventListener('abort', tenruslCancel, { once: true });
            if (tenruslOptions.signal?.aborted) tenruslCancel();
            this.tenruslActive++;
            const tenruslTask = Promise.resolve().then(() => { tenruslAbortCheck(tenruslController.signal); return tenruslLoader(tenruslController.signal); }).finally(() => { this.tenruslActive--; this.tenruslBypassControllers.delete(tenruslController); tenruslOptions.signal?.removeEventListener('abort', tenruslCancel); });
            return { data: await tenruslAwaitSignal(tenruslTask, tenruslController.signal), cache: 'BYPASS' };
        }
        const tenruslCached = this.get(tenruslKey);
        if (tenruslCached)
            return { data: tenruslCached.data, cache: 'HIT', etag: tenruslCached.etag };
        let tenruslFlight = this.tenruslFlights.get(tenruslKey);
        if (!tenruslFlight) {
            if (this.tenruslActive >= this.tenruslMaxInflight)
                throw tenruslBusy();
            const tenruslController = new AbortController();
            const tenruslGeneration = this.tenruslGeneration;
            this.tenruslActive++;
            const tenruslNewFlight: TenRuslFlight<T> = { controller: tenruslController, waiters: 0, promise: Promise.resolve().then(() => { tenruslAbortCheck(tenruslController.signal); return tenruslLoader(tenruslController.signal); }).then(tenruslData => {
                    if (!tenruslController.signal.aborted && tenruslGeneration === this.tenruslGeneration)
                        this.tenruslStore(tenruslKey, tenruslData, tenruslOptions.ttl);
                    return tenruslData;
                }).finally(() => { this.tenruslActive--; if (this.tenruslFlights.get(tenruslKey) === tenruslNewFlight)
                    this.tenruslFlights.delete(tenruslKey); }) };
            this.tenruslFlights.set(tenruslKey, tenruslNewFlight);
            tenruslFlight = tenruslNewFlight;
        }
        else {
            if (tenruslFlight.waiters >= this.tenruslMaxWaiters)
                throw tenruslBusy();
            this.tenruslCoalesced++;
        }
        tenruslFlight.waiters++;
        try {
            const tenruslSignal = tenruslOptions.signal ? AbortSignal.any([tenruslOptions.signal, tenruslFlight.controller.signal]) : tenruslFlight.controller.signal;
            return { data: structuredClone(await tenruslAwaitSignal(tenruslFlight.promise, tenruslSignal)), cache: 'MISS' };
        }
        finally {
            if (--tenruslFlight.waiters === 0 && this.tenruslFlights.get(tenruslKey) === tenruslFlight) {
                this.tenruslFlights.delete(tenruslKey);
                tenruslFlight.controller.abort();
            }
        }
    }
}
export interface TenRuslCacheVariant {
    version: string;
    representation: string;
    language: string;
}
/** Tuple encoding avoids delimiter collisions. Every runtime call must supply its variant. */
export function tenruslCacheKey(tenruslEndpoint: string, tenruslParams: Record<string, string> = {}, tenruslQuery: Record<string, string> = {}, tenruslVariant: TenRuslCacheVariant = { version: 'unversioned', representation: 'json', language: 'neutral' }): string {
    const tenruslSort = (tenruslObject: Record<string, string>) => Object.keys(tenruslObject).sort().map(tenruslKey => [tenruslKey, tenruslObject[tenruslKey]]);
    return JSON.stringify([tenruslVariant.version, tenruslVariant.representation, tenruslVariant.language, tenruslEndpoint, tenruslSort(tenruslParams), tenruslSort(tenruslQuery)]);
}
export function tenruslWilayahCacheKey(tenruslLevel: string, tenruslParams: Record<string, string> = {}, tenruslVariant?: TenRuslCacheVariant): string { return tenruslCacheKey(`list:${tenruslLevel}`, tenruslParams, {}, tenruslVariant); }
export function tenruslWilayahDetailCacheKey(tenruslLevel: string, tenruslId: string, tenruslVariant?: TenRuslCacheVariant): string { return tenruslCacheKey(`detail:${tenruslLevel}`, { id: tenruslId }, {}, tenruslVariant); }
export function tenruslSearchCacheKey(tenruslQuery: string, tenruslLevel = 'all', tenruslLimit = 50, tenruslVariant?: TenRuslCacheVariant): string { return tenruslCacheKey('search', {}, { q: tenruslQuery, level: tenruslLevel, limit: String(tenruslLimit) }, tenruslVariant); }
export function tenruslDownloadCacheKey(tenruslFormat: string, tenruslLanguage = 'neutral', tenruslVariant?: TenRuslCacheVariant): string { return tenruslCacheKey('download', {}, { format: tenruslFormat, lang: tenruslLanguage }, tenruslVariant); }
export interface TenRuslCacheMiddlewareOptions<T = unknown, C extends object = Record<string, unknown>> {
    cache: TenRuslLRUCache<T>;
    keyGenerator: (tenruslContext: C) => string;
    ttl?: number;
    condition?: (tenruslContext: C) => boolean;
}
export function tenruslCreateCacheMiddleware<T, C extends object = Record<string, unknown>>(tenruslOptions: TenRuslCacheMiddlewareOptions<T, C>) { return async (tenruslContext: C, tenruslNext: () => Promise<T>): Promise<T> => { const tenruslResult = await tenruslOptions.cache.getOrLoad(tenruslOptions.keyGenerator(tenruslContext), () => tenruslNext(), { ttl: tenruslOptions.ttl, bypass: tenruslOptions.condition?.(tenruslContext) === false }); Object.assign(tenruslContext, { cacheHit: tenruslResult.cache === 'HIT', cacheStatus: tenruslResult.cache, cachedData: tenruslResult.data, cachedETag: tenruslResult.etag }); return tenruslResult.data; }; }
export async function tenruslWarmCache<T>(tenruslCache: TenRuslLRUCache<T>, tenruslKeys: string[], tenruslLoader: (tenruslKey: string) => Promise<T>, tenruslTtl?: number): Promise<number> { let tenruslCount = 0; for (const tenruslKey of tenruslKeys) {
    await tenruslCache.getOrLoad(tenruslKey, () => tenruslLoader(tenruslKey), { ttl: tenruslTtl });
    if (tenruslCache.has(tenruslKey))
        tenruslCount++;
} return tenruslCount; }
export function tenruslParseCacheControl(tenruslHeader: string): Record<string, string | true> { const tenruslResult: Record<string, string | true> = Object.create(null); for (const tenruslPart of tenruslHeader.match(/(?:[^,"]|"(?:\\.|[^"\\])*")+/g) ?? []) {
    const tenruslMatch = /^\s*([\w-]+)(?:\s*=\s*(.*?)\s*)?$/.exec(tenruslPart);
    if (tenruslMatch)
        tenruslResult[tenruslMatch[1].toLowerCase()] = tenruslMatch[2]?.replace(/^"|"$/g, '') ?? true;
} return tenruslResult; }
function tenruslHeaderDirectives(tenruslHeaders: Record<string, string>) { return tenruslParseCacheControl(Object.entries(tenruslHeaders).filter(([tenruslKey]) => tenruslKey.toLowerCase() === 'cache-control').map(([, tenruslValue]) => tenruslValue).join(',')); }
export function tenruslWantsNoCache(tenruslHeaders: Record<string, string>): boolean { const tenruslDirectives = tenruslHeaderDirectives(tenruslHeaders); return Object.hasOwn(tenruslDirectives, 'no-cache') || Object.hasOwn(tenruslDirectives, 'no-store') || tenruslDirectives['max-age'] === '0'; }
export function tenruslWantsForceCache(tenruslHeaders: Record<string, string>): boolean { return Object.hasOwn(tenruslHeaderDirectives(tenruslHeaders), 'only-if-cached'); }
export function tenruslGetMaxAge(tenruslHeaders: Record<string, string>): number | null { const tenruslValue = tenruslHeaderDirectives(tenruslHeaders)['max-age']; return typeof tenruslValue === 'string' && /^\d+$/.test(tenruslValue) && Number.isSafeInteger(Number(tenruslValue)) ? Number(tenruslValue) : null; }
export interface TenRuslMultiLevelCache<T = unknown> {
    get(tenruslKey: string): Promise<TenRuslCacheEntry<T> | null>;
    set(tenruslKey: string, tenruslData: T, tenruslTtl?: number): Promise<void>;
    delete(tenruslKey: string): Promise<boolean>;
    clear(): Promise<void>;
}
export class TenRuslMemoryCache<T = unknown> implements TenRuslMultiLevelCache<T> {
    private readonly tenruslMemory: TenRuslLRUCache<T>;
    constructor(tenruslOptions: TenRuslCacheOptions = {}) { this.tenruslMemory = new TenRuslLRUCache<T>(tenruslOptions); }
    async get(tenruslKey: string) { return this.tenruslMemory.get(tenruslKey); }
    async set(tenruslKey: string, tenruslData: T, tenruslTtl?: number) { this.tenruslMemory.set(tenruslKey, tenruslData, tenruslTtl); }
    async delete(tenruslKey: string) { return this.tenruslMemory.delete(tenruslKey); }
    async clear() { this.tenruslMemory.clear(); }
    getStats() { return this.tenruslMemory.getStats(); }
    destroy() { this.tenruslMemory.destroy(); }
}
export function tenruslCreateCache(tenruslConfig: TenRuslApiConfig): TenRuslMemoryCache { return new TenRuslMemoryCache(tenruslConfig.cache); }
// Compatibility names; no second implementation.
export { TenRuslLRUCache as LRUCache, TenRuslMemoryCache as MemoryCache, tenruslCacheKey as generateCacheKey, tenruslWilayahCacheKey as generateWilayahCacheKey, tenruslWilayahDetailCacheKey as generateWilayahDetailCacheKey, tenruslSearchCacheKey as generateSearchCacheKey, tenruslDownloadCacheKey as generateDownloadCacheKey, tenruslCreateCacheMiddleware as createCacheMiddleware, tenruslWarmCache as warmCache, tenruslParseCacheControl as parseCacheControl, tenruslWantsNoCache as wantsNoCache, tenruslWantsForceCache as wantsForceCache, tenruslGetMaxAge as getMaxAge, tenruslCreateCache as createCache };
export type { TenRuslMultiLevelCache as MultiLevelCache, TenRuslCacheMiddlewareOptions as CacheMiddlewareOptions };
