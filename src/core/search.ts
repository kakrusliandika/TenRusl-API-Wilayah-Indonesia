/** TenRusl — bounded, deterministic ranked search on verified candidate shards. */
import type { TenRuslWilayahLevel } from './types.ts';
import { TenRuslDataReader, TENRUSL_REGION_LEVELS, tenruslValidateStoredRegion, tenruslCombinedSignal, tenruslParentParams, tenruslFoldSearchText as tenruslFold, tenruslSearchFields, type TenRuslStoredRegion, type TenRuslReadOptions } from './data-reader.ts';
import { tenruslAbortCheck, type TenRuslCacheStatus } from './cache.ts';
import { tenruslValidateSearchQuery, tenruslValidateIds, tenruslValidateId, tenruslSearchNeedsWideScan } from './validator.ts';
import { TenRuslError, TenRuslValidationError } from './errors.ts';
export interface TenRuslSearchResultItem {
    id: string;
    kode_kemendagri: string;
    kode_bps: string | null;
    jenis?: string;
    nama: string;
    nama_singkat_lain: string[];
    level: TenRuslWilayahLevel;
    score: number;
    /** Plain text, never generated HTML. Render via textContent. */
    highlight?: string;
    path: string;
    apiPath: string;
    provinsi_id?: string;
    kabupaten_id?: string;
    kecamatan_id?: string;
}
export interface TenRuslSearchResult {
    items: TenRuslSearchResultItem[];
    total: number;
    query: string;
    level: string;
    cache?: TenRuslCacheStatus;
}
export interface TenRuslSearchOptions extends TenRuslReadOptions {
    parents?: Partial<Record<'provinsi_id' | 'kabupaten_id' | 'kecamatan_id', string>>;
}
export interface TenRuslSearchBudget {
    maxBytes?: number;
    maxRows?: number;
    timeoutMs?: number;
    maxConcurrent?: number;
    maxQueryLength?: number;
}
interface TenRuslSearchPlan {
    query: string;
    folded: string;
    words: string[];
    level: string;
    limit: number;
    parents: Record<string, string>;
}
interface TenRuslSearchAccumulator {
    items: TenRuslSearchResultItem[];
    total: number;
    rows: number;
}
function tenruslBound(tenruslValue: number, tenruslMin: number, tenruslMax: number): number { if (!Number.isSafeInteger(tenruslValue) || tenruslValue < tenruslMin || tenruslValue > tenruslMax)
    throw new RangeError('Invalid search budget'); return tenruslValue; }
function tenruslRank(tenruslRow: TenRuslStoredRegion, tenruslPlan: TenRuslSearchPlan): number {
    const q=tenruslPlan.folded,{names,codes}=tenruslSearchFields(tenruslRow);
    if(codes.includes(q))return 300;
    if(names.includes(q))return 200;
    if(names.some(name=>name.startsWith(q)))return 160;
    if(codes.some(code=>code.startsWith(q)))return 140;
    if(names.some(name=>name.includes(q)))return 120;
    if(tenruslPlan.words.length>1&&tenruslPlan.words.every(word=>names.some(name=>name.includes(word))))return 80;
    if(codes.some(code=>code.includes(q)))return 60;
    return 0;
}
function tenruslCompare(tenruslA: TenRuslSearchResultItem, tenruslB: TenRuslSearchResultItem): number { return tenruslB.score - tenruslA.score || (tenruslA.id < tenruslB.id ? -1 : tenruslA.id > tenruslB.id ? 1 : 0); }
function tenruslAccumulate(tenruslAccumulator: TenRuslSearchAccumulator, tenruslRow: TenRuslStoredRegion, tenruslPlan: TenRuslSearchPlan): void {
    if (tenruslPlan.level !== 'all' && tenruslRow.level !== tenruslPlan.level)
        return;
    for (const [tenruslKey, tenruslValue] of Object.entries(tenruslPlan.parents)) {
        const tenruslParentLevel = tenruslKey.slice(0, -3);
        if ((tenruslRow.level === tenruslParentLevel ? tenruslRow.id : (tenruslRow as unknown as Record<string,unknown>)[tenruslKey]) !== tenruslValue)
            return;
    }
    const tenruslScore = tenruslRank(tenruslRow, tenruslPlan);
    if (!tenruslScore)
        return;
    tenruslAccumulator.total++;
    const tenruslItems = tenruslAccumulator.items;
    const last=tenruslItems[tenruslItems.length-1];
    if(tenruslItems.length>=tenruslPlan.limit&&last&&(tenruslScore<last.score||(tenruslScore===last.score&&tenruslRow.id>=last.id)))return;
    const tenruslItem: TenRuslSearchResultItem = { id: tenruslRow.id, kode_kemendagri: tenruslRow.kode_kemendagri, kode_bps:tenruslRow.kode_bps, nama: tenruslRow.nama, nama_singkat_lain:tenruslRow.nama_singkat_lain, ...(tenruslRow.level!=='provinsi'?{jenis:tenruslRow.jenis}:{}), level: tenruslRow.level, score: tenruslScore, highlight: tenruslRow.nama, path: tenruslRow.kode_kemendagri, apiPath: `/api/v1/${tenruslRow.level}/${tenruslRow.id}`, ...(tenruslRow.provinsi_id ? { provinsi_id: tenruslRow.provinsi_id } : {}), ...('kabupaten_id' in tenruslRow ? { kabupaten_id: tenruslRow.kabupaten_id } : {}), ...('kecamatan_id' in tenruslRow ? { kecamatan_id: tenruslRow.kecamatan_id } : {}) };
    let tenruslLow = 0, tenruslHigh = tenruslItems.length;
    while (tenruslLow < tenruslHigh) {
        const tenruslMid = (tenruslLow + tenruslHigh) >>> 1;
        if (tenruslCompare(tenruslItem, tenruslItems[tenruslMid]) < 0)
            tenruslHigh = tenruslMid;
        else
            tenruslLow = tenruslMid + 1;
    }
    tenruslItems.splice(tenruslLow, 0, tenruslItem);
    if (tenruslItems.length > tenruslPlan.limit)
        tenruslItems.pop();
}
function tenruslBudgetError(): TenRuslError { return new TenRuslError('Search resource budget exceeded', 'SERVICE_UNAVAILABLE'); }
function tenruslFinish(tenruslAccumulator: TenRuslSearchAccumulator, tenruslPlan: TenRuslSearchPlan): TenRuslSearchResult { return { items: tenruslAccumulator.items, total: tenruslAccumulator.total, query: tenruslPlan.query, level: tenruslPlan.level }; }
export class TenRuslSearchService {
    private readonly tenruslMaxResults: number;
    private readonly tenruslMaxBytes: number;
    private readonly tenruslMaxRows: number;
    private readonly tenruslTimeoutMs: number;
    private readonly tenruslMaxConcurrent: number;
    private readonly tenruslMaxQueryLength: number;
    private tenruslActive = 0;
    private tenruslWideActive=0;
    constructor(tenruslMaxResults = 50, tenruslBudget: TenRuslSearchBudget = {}) {
        this.tenruslMaxResults = tenruslBound(tenruslMaxResults, 1, 100);
        this.tenruslMaxBytes = tenruslBound(tenruslBudget.maxBytes ?? 64 * 1024 * 1024, 1, 64 * 1024 * 1024);
        this.tenruslMaxRows = tenruslBound(tenruslBudget.maxRows ?? 150000, 1, 150000);
        this.tenruslTimeoutMs = tenruslBound(tenruslBudget.timeoutMs ?? 8000, 1, 30000);
        this.tenruslMaxConcurrent = tenruslBound(tenruslBudget.maxConcurrent ?? 2, 1, 8);
        this.tenruslMaxQueryLength = tenruslBound(tenruslBudget.maxQueryLength ?? 100, 1, 1024);
    }
    private tenruslPlan(tenruslQuery: string, tenruslLevel: string, tenruslLimit: number, tenruslOptions: TenRuslSearchOptions, tenruslMaxQueryLength = this.tenruslMaxQueryLength, tenruslMaxResults = this.tenruslMaxResults): TenRuslSearchPlan {
        const tenruslValidation = tenruslValidateSearchQuery({ q: tenruslQuery, level: tenruslLevel, limit: String(tenruslLimit) }, tenruslMaxQueryLength, tenruslMaxResults, tenruslOptions.language);
        if (!tenruslValidation.valid || !Number.isSafeInteger(tenruslLimit) || typeof tenruslQuery !== 'string' || /[\ufffd]/u.test(tenruslQuery))
            throw new TenRuslValidationError('Invalid search query', tenruslValidation.error?.field ?? 'q');
        const tenruslFolded = tenruslFold(tenruslQuery);
        if (!tenruslFolded || tenruslFolded.length > tenruslMaxQueryLength)
            throw new TenRuslValidationError('Invalid normalized query', 'q');
        const tenruslParents: Record<string, string> = {};
        for (const [tenruslKey, tenruslValue] of Object.entries(tenruslOptions.parents ?? {})) {
            if (!['provinsi_id', 'kabupaten_id', 'kecamatan_id'].includes(tenruslKey) || typeof tenruslValue !== 'string' || !tenruslValidateId(tenruslValue, tenruslKey.slice(0, -3) as TenRuslWilayahLevel).valid)
                throw new TenRuslValidationError('Invalid search parent', 'parent');
            tenruslParents[tenruslKey] = tenruslValue;
        }
        if (!tenruslValidateIds(tenruslParents).valid)
            throw new TenRuslValidationError('Invalid search parent', 'parent');
        const tenruslParentIds = Object.values(tenruslParents).sort((tenruslA, tenruslB) => tenruslA.length - tenruslB.length);
        if (tenruslParentIds.some((tenruslId, tenruslIndex) => tenruslIndex > 0 && !tenruslId.startsWith(tenruslParentIds[tenruslIndex - 1])))
            throw new TenRuslValidationError('Search parent mismatch', 'parent');
        return { query: tenruslQuery.trim(), folded: tenruslFolded, words: tenruslFolded.split(' '), level: tenruslLevel, limit: tenruslLimit, parents: tenruslParents };
    }
    /** Legacy array entrypoint: bounded and schema-validated, not used for runtime global search. */
    search(tenruslData: readonly unknown[], tenruslQuery: string, tenruslLevel = 'all', tenruslLimit = this.tenruslMaxResults, tenruslOptions: TenRuslSearchOptions = {}): TenRuslSearchResult {
        const tenruslPlan = this.tenruslPlan(tenruslQuery, tenruslLevel, tenruslLimit, tenruslOptions);
        if (!Array.isArray(tenruslData) || tenruslData.length > this.tenruslMaxRows)
            throw tenruslBudgetError();
        const tenruslAccumulator: TenRuslSearchAccumulator = { items: [], total: 0, rows: 0 };
        const tenruslStart = performance.now();
        const tenruslEncoder = new TextEncoder();
        let tenruslBytes = 0;
        const tenruslSeen = new Set<string>();
        for (const tenruslValue of tenruslData) {
            tenruslAbortCheck(tenruslOptions.signal);
            if (performance.now() - tenruslStart > this.tenruslTimeoutMs)
                throw tenruslBudgetError();
            const tenruslRow = tenruslValidateStoredRegion(tenruslValue);
            if(tenruslSeen.has(tenruslRow.id))throw new TenRuslError('Duplicate search source ID','SERVICE_UNAVAILABLE');
            tenruslSeen.add(tenruslRow.id);
            tenruslBytes += tenruslEncoder.encode(JSON.stringify(tenruslRow)).byteLength + 1;
            if (tenruslBytes > this.tenruslMaxBytes)
                throw tenruslBudgetError();
            tenruslAccumulate(tenruslAccumulator, tenruslRow, tenruslPlan);
        }
        return { ...tenruslFinish(tenruslAccumulator, tenruslPlan), cache: 'BYPASS' };
    }
    /** Cold search prunes shards conservatively, then ranks complete candidate records.
     * A positive filter is not a match. Catalog counts and payload hashes are verified; budget failures throw. */
    async searchFromReader(tenruslReader: TenRuslDataReader, tenruslQuery: string, tenruslLevel = 'all', tenruslLimit = Math.min(this.tenruslMaxResults, tenruslReader.maxSearchResults), tenruslOptions: TenRuslSearchOptions = {}): Promise<TenRuslSearchResult> {
        const tenruslPlan = this.tenruslPlan(tenruslQuery, tenruslLevel, tenruslLimit, tenruslOptions, Math.min(this.tenruslMaxQueryLength, tenruslReader.maxQueryLength), Math.min(this.tenruslMaxResults, tenruslReader.maxSearchResults));
        const tenruslRequestDeadline = tenruslCombinedSignal(tenruslOptions.signal, this.tenruslTimeoutMs);
        const tenruslResult = await tenruslReader.tenruslMemoize('search', { q: tenruslPlan.folded, level: tenruslPlan.level, limit: String(tenruslPlan.limit), maxRows: String(this.tenruslMaxRows), maxBytes: String(this.tenruslMaxBytes), timeoutMs: String(this.tenruslTimeoutMs), ...tenruslPlan.parents }, async (tenruslSignal) => {
            const wide=tenruslSearchNeedsWideScan(tenruslPlan.folded)&&!Object.keys(tenruslPlan.parents).length&&tenruslPlan.level!=='provinsi';
            if (this.tenruslActive >= this.tenruslMaxConcurrent||(wide&&this.tenruslWideActive>=1))
                throw tenruslBudgetError();
            this.tenruslActive++;if(wide)this.tenruslWideActive++;
            const tenruslDeadline = tenruslCombinedSignal(tenruslSignal, this.tenruslTimeoutMs);
            const tenruslStart = performance.now();
            try {
                // If a specific level and its immediate parent are supplied, use the small parent shard.
                const tenruslDepth = TENRUSL_REGION_LEVELS.indexOf(tenruslPlan.level as TenRuslWilayahLevel);
                const tenruslImmediate = tenruslDepth > 0 ? TENRUSL_REGION_LEVELS[tenruslDepth - 1] : undefined;
                const tenruslParentId = tenruslImmediate ? tenruslPlan.parents[`${tenruslImmediate}_id`] : undefined;
                if (tenruslDepth === 0 || (tenruslImmediate && tenruslParentId)) {
                    const tenruslParams = tenruslImmediate && tenruslParentId ? { ...tenruslParentParams(tenruslImmediate, tenruslParentId), [`${tenruslImmediate}_id`]: tenruslParentId } : {};
                    const tenruslList = await tenruslReader.readWilayahList(tenruslPlan.level as TenRuslWilayahLevel, tenruslParams, {}, { signal: tenruslDeadline, bypass: tenruslOptions.bypass, representationEtag:false });
                    if (!tenruslList.success || !tenruslList.data)
                        throw new TenRuslError('Search shard unavailable', tenruslList.status === 404 ? 'NOT_FOUND' : 'SERVICE_UNAVAILABLE');
                    if (tenruslList.data.length > this.tenruslMaxRows || new TextEncoder().encode(JSON.stringify(tenruslList.data)).byteLength > this.tenruslMaxBytes)
                        throw tenruslBudgetError();
                    const tenruslAccumulator: TenRuslSearchAccumulator = { items: [], total: 0, rows: 0 };
                    for (const tenruslRow of tenruslList.data) {
                        tenruslAbortCheck(tenruslDeadline);
                        if (performance.now() - tenruslStart > this.tenruslTimeoutMs)
                            throw tenruslBudgetError();
                        tenruslAccumulate(tenruslAccumulator, tenruslRow, tenruslPlan);
                    }
                    return tenruslFinish(tenruslAccumulator, tenruslPlan);
                }
                const tenruslMeta = await tenruslReader.readMeta({ signal: tenruslDeadline, bypass: tenruslOptions.bypass, representationEtag:false });
                if (!tenruslMeta.success || !tenruslMeta.data)
                    throw tenruslBudgetError();
                const tenruslCounts: Record<TenRuslWilayahLevel, number> = { provinsi: 0, kabupaten: 0, kecamatan: 0, kelurahan: 0 };
                const tenruslAccumulator: TenRuslSearchAccumulator = { items: [], total: 0, rows: 0 };
                // Bounded ID set detects duplicate rows; no full record collection is retained.
                const tenruslSeen = new Set<string>();
                let lastYield=performance.now();
                for await (const batch of tenruslReader.iterateSearchBatches(tenruslDeadline, this.tenruslMaxBytes, this.tenruslMaxRows, {province:Object.values(tenruslPlan.parents)[0]?.slice(0,4),level:tenruslPlan.level,query:tenruslPlan.folded,bypass:tenruslOptions.bypass,minimumLevel:Math.max(0,...Object.keys(tenruslPlan.parents).map(key=>TENRUSL_REGION_LEVELS.indexOf(key.slice(0,-3) as TenRuslWilayahLevel)))})) {
                    for(const tenruslRow of batch){
                    tenruslAbortCheck(tenruslDeadline);
                    if (performance.now() - tenruslStart > this.tenruslTimeoutMs)
                        throw tenruslBudgetError();
                    if (tenruslSeen.has(tenruslRow.id))
                        throw new TenRuslError('Duplicate search source ID', 'SERVICE_UNAVAILABLE');
                    tenruslSeen.add(tenruslRow.id);
                    if (++tenruslCounts[tenruslRow.level] > tenruslMeta.data.stats[tenruslRow.level])
                        throw tenruslBudgetError();
                    tenruslAccumulate(tenruslAccumulator, tenruslRow, tenruslPlan);
                    ++tenruslAccumulator.rows;
                    }
                    // Yield by elapsed time rather than imposing a timer on every fixed row count.
                    if(performance.now()-lastYield>=16){await new Promise<void>(resolve=>setTimeout(resolve,0));lastYield=performance.now();}
                }
                return tenruslFinish(tenruslAccumulator, tenruslPlan);
            }
            catch (tenruslError) {
                tenruslAbortCheck(tenruslSignal);
                if (tenruslDeadline.aborted)
                    throw tenruslBudgetError();
                throw tenruslError;
            }
            finally {
                this.tenruslActive--;if(wide)this.tenruslWideActive--;
            }
        }, { ...tenruslOptions, language: undefined, signal: tenruslRequestDeadline }).catch(tenruslError => { tenruslAbortCheck(tenruslOptions.signal); if (tenruslRequestDeadline.aborted)
            throw tenruslBudgetError(); throw tenruslError; });
        return { ...tenruslResult.data, query:tenruslPlan.query, cache: tenruslResult.cache };
    }
}
export function tenruslCreateSearchService(tenruslMaxResults = 50, tenruslBudget?: TenRuslSearchBudget): TenRuslSearchService { return new TenRuslSearchService(tenruslMaxResults, tenruslBudget); }
export { TenRuslSearchService as SearchService, tenruslCreateSearchService as createSearchService };
export type { TenRuslSearchResultItem as SearchResultItem, TenRuslSearchResult as SearchResult };
