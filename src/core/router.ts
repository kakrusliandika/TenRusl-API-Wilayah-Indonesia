/** TenRusl shared, platform-neutral API entrypoint. Reuse one router per runtime/config. */
import type { TenRuslApiConfig, TenRuslApiResponseMeta, TenRuslHeaders, TenRuslRequest, TenRuslStorageProvider, TenRuslSupportedLanguage, TenRuslValidationResult, TenRuslWilayahLevel } from './types.ts';
import { tenruslValidateConfig } from './config.ts';
import { tenruslNormalizeRequest, tenruslRequestDeadline, tenruslLeaseStream } from './platform.ts';
import { tenruslNegotiateLanguage } from './i18n.ts';
import { tenruslBuildLocalizedMeta } from './geo-language.ts';
import { tenruslValidateId, tenruslValidateIds, tenruslValidateKabupatenQuery, tenruslValidateKecamatanQuery, tenruslValidateKelurahanQuery, tenruslValidateSearchQuery, tenruslValidateLanguage, tenruslValidateCacheParam, tenruslValidatePostalQuery, TENRUSL_ID_VALIDATION_RULES } from './validator.ts';
import { TenRuslError, TenRuslValidationError, tenruslGetStatusCodeFromError, tenruslFormatErrorForLogging } from './errors.ts';
import { TenRuslDataReader, TENRUSL_REGION_LEVELS, type TenRuslDownloadFormat, type TenRuslReadOptions, type TenRuslReadResult } from './data-reader.ts';
import { TenRuslSearchService } from './search.ts';
import { TenRuslSecurity, tenruslValidateRequestHeaders } from './security.ts';
import { tenruslBuildSuccessResponse, tenruslBuildHttpResponse, tenruslBuildStreamingResponse, tenruslBuildDocumentResponse, tenruslErrorResponse, tenruslFinalizeHttpResponse, tenruslDiscardBody, tenruslToHttpFetchResponse, type TenRuslHttpResponse } from './response.ts';
import type { TenRuslCacheKind } from './utils/cache-control.ts';
const TENRUSL_API_PATH = '/api/v1';
const TENRUSL_ALIASES = Object.freeze({ provinsi: 'provinsi', provinces: 'provinsi', kabupaten: 'kabupaten', regencies: 'kabupaten', kecamatan: 'kecamatan', districts: 'kecamatan', kelurahan: 'kelurahan', villages: 'kelurahan' } as const);
const TENRUSL_ENGLISH_ROUTES = new Set(['provinces', 'regencies', 'districts', 'villages']);
const TENRUSL_PARENT_ALIASES = Object.freeze({ province_id: 'provinsi_id', regency_id: 'kabupaten_id', district_id: 'kecamatan_id' } as const);
const TENRUSL_COMMON_PARAMS = ['lang', 'language', 'cache'] as const;
type TenRuslQuery = Record<string, string | undefined>;
type TenRuslExtensionRoute = 'kode-pos' | 'lookup' | 'rukun-warga' | 'rukun-tetangga' | 'data-quality' | 'versions' | 'openapi.json';
const TENRUSL_EXTENSIONS:readonly TenRuslExtensionRoute[]=['kode-pos','lookup','rukun-warga','rukun-tetangga','data-quality','versions','openapi.json'];
type TenRuslRoute = {
    kind:'extension'; name:TenRuslExtensionRoute; id?:string; path:string; english:false;
} | {
    kind: 'meta' | 'health' | 'search';
    path: string;
    english: false;
} | {
    kind: 'download';
    format: TenRuslDownloadFormat;
    path: string;
    english: false;
} | {
    kind: 'region';
    level: TenRuslWilayahLevel;
    id?: string;
    path: string;
    english: boolean;
};
export interface TenRuslRouterOptions {
    /** Sanitized diagnostics only; logger must not throw or receive raw error/request data. */
    log?: (tenruslMessage: string) => void;
    /** SHA-256 values from a release gate that verified the immutable storage snapshot.
     * Never populate this from request data or a manifest that was not verified. */
    downloadChecksums?: Readonly<Partial<Record<TenRuslDownloadFormat, string>>>;
}
function tenruslCheck(tenruslValidation: TenRuslValidationResult): void {
    if (!tenruslValidation.valid)
        throw new TenRuslError('Invalid request', tenruslValidation.error?.code ?? 'INVALID_PARAMETER', 400, undefined, tenruslValidation.error?.field, undefined, tenruslValidation.error?.messageKey);
}
function tenruslMatchRoute(tenruslUrl: string): TenRuslRoute {
    const tenruslPath = new URL(tenruslUrl).pathname;
    if (tenruslPath === TENRUSL_API_PATH || tenruslPath === `${TENRUSL_API_PATH}/`)
        return { kind: 'meta', path: `${TENRUSL_API_PATH}/meta`, english: false };
    if (!tenruslPath.startsWith(`${TENRUSL_API_PATH}/`))
        throw new TenRuslError('Endpoint not found', 'NOT_FOUND');
    const tenruslParts = tenruslPath.slice(TENRUSL_API_PATH.length + 1).replace(/\/$/, '').split('/');
    const [tenruslName, tenruslDetail] = tenruslParts;
    if (tenruslParts.length === 1 && (tenruslName === 'meta' || tenruslName === 'health' || tenruslName === 'search'))
        return { kind: tenruslName, path: `${TENRUSL_API_PATH}/${tenruslName}`, english: false };
    if(TENRUSL_EXTENSIONS.includes(tenruslName as TenRuslExtensionRoute)&&(tenruslParts.length===1||(tenruslParts.length===2&&!!tenruslDetail&&['rukun-warga','rukun-tetangga'].includes(tenruslName))))
        return {kind:'extension',name:tenruslName as TenRuslExtensionRoute,id:tenruslDetail,path:`${TENRUSL_API_PATH}/${tenruslName}${tenruslDetail===undefined?'':`/${tenruslDetail}`}`,english:false};
    if (tenruslParts.length === 2 && tenruslName === 'download' && ['json', 'csv', 'ndjson'].includes(tenruslDetail))
        return { kind: 'download', format: tenruslDetail as TenRuslDownloadFormat, path: `${TENRUSL_API_PATH}/download/${tenruslDetail}`, english: false };
    if (tenruslParts.length <= 2 && Object.hasOwn(TENRUSL_ALIASES, tenruslName) && (tenruslParts.length === 1 || !!tenruslDetail)) {
        const tenruslLevel = TENRUSL_ALIASES[tenruslName as keyof typeof TENRUSL_ALIASES];
        return { kind: 'region', level: tenruslLevel, id: tenruslDetail, path: `${TENRUSL_API_PATH}/${tenruslLevel}${tenruslDetail === undefined ? '' : `/${tenruslDetail}`}`, english: TENRUSL_ENGLISH_ROUTES.has(tenruslName) };
    }
    throw new TenRuslError('Endpoint not found', 'NOT_FOUND');
}
/** Legacy no-cache flag is translated, not silently ignored. Other query text stays raw. */
function tenruslLegacyCacheUrl(tenruslUrl: string): string {
    const tenruslIndex = tenruslUrl.indexOf('?');
    if (tenruslIndex < 0)
        return tenruslUrl;
    const tenruslPath = tenruslUrl.slice(0, tenruslIndex);
    const tenruslSearch = tenruslUrl.slice(tenruslIndex + 1);
    const tenruslParts = tenruslSearch.split('&').map(tenruslPart => {
        if (!/^no-cache(?:=|$)/.test(tenruslPart))
            return tenruslPart;
        const tenruslValue = tenruslPart.slice('no-cache'.length).replace(/^=/, '').toLowerCase();
        if (['', 'true', '1'].includes(tenruslValue))
            return 'cache=false';
        if (['false', '0'].includes(tenruslValue))
            return 'cache=true';
        throw new TenRuslValidationError('Invalid cache flag', 'cache');
    });
    return `${tenruslPath}?${tenruslParts.join('&')}`;
}
function tenruslCanonicalQuery(tenruslQuery: TenRuslQuery): TenRuslQuery {
    const tenruslResult: TenRuslQuery = Object.assign(Object.create(null), tenruslQuery);
    for (const [tenruslAlias, tenruslKey] of Object.entries({ language: 'lang', ...TENRUSL_PARENT_ALIASES })) {
        if (!Object.hasOwn(tenruslResult, tenruslAlias))
            continue;
        if (Object.hasOwn(tenruslResult, tenruslKey))
            throw new TenRuslValidationError('Duplicate alias', tenruslKey);
        tenruslResult[tenruslKey] = tenruslResult[tenruslAlias];
        delete tenruslResult[tenruslAlias];
    }
    if (tenruslResult.level !== undefined && Object.hasOwn(TENRUSL_ALIASES, tenruslResult.level))
        tenruslResult.level = TENRUSL_ALIASES[tenruslResult.level as keyof typeof TENRUSL_ALIASES];
    return tenruslResult;
}
function tenruslOnlyQuery(tenruslQuery: TenRuslQuery, tenruslAllowed: readonly string[]): void {
    const tenruslKeys = new Set<string>([...TENRUSL_COMMON_PARAMS, ...tenruslAllowed]);
    for (const tenruslKey of Object.keys(tenruslQuery))
        if (!tenruslKeys.has(tenruslKey))
            throw new TenRuslValidationError('Unexpected query parameter', tenruslKey);
}
function tenruslReadData<T>(tenruslResult: TenRuslReadResult<T>): T {
    if (!tenruslResult.success || tenruslResult.data === undefined)
        throw new TenRuslError('Data unavailable', tenruslResult.status === 404 ? 'NOT_FOUND' : tenruslResult.status === 400 ? 'INVALID_PARAMETER' : tenruslResult.status === 413 ? 'PAYLOAD_TOO_LARGE' : 'SERVICE_UNAVAILABLE');
    return tenruslResult.data;
}
/** Legacy separate query object is accepted only if it matches the raw URL, or the URL has no query. */
function tenruslLegacyUrl(tenruslUrl: string, tenruslQuery?: TenRuslQuery): string {
    if (!tenruslQuery || !Object.keys(tenruslQuery).length)
        return tenruslUrl;
    const tenruslEntries = Object.entries(tenruslQuery).filter((tenruslEntry): tenruslEntry is [
        string,
        string
    ] => tenruslEntry[1] !== undefined);
    if (tenruslEntries.some(([, tenruslValue]) => typeof tenruslValue !== 'string'))
        throw new TenRuslValidationError('Invalid query');
    if (tenruslUrl.includes('?')) {
        const tenruslRawParams = new URLSearchParams(tenruslUrl.slice(tenruslUrl.indexOf('?') + 1));
        if (tenruslEntries.length !== [...tenruslRawParams].length || tenruslEntries.some(([tenruslKey, tenruslValue]) => tenruslRawParams.getAll(tenruslKey).length !== 1 || tenruslRawParams.get(tenruslKey) !== tenruslValue))
            throw new TenRuslValidationError('Query does not match URL');
        return tenruslUrl;
    }
    if (tenruslUrl.includes('#'))
        throw new TenRuslValidationError('Invalid URL');
    return `${tenruslUrl}?${new URLSearchParams(tenruslEntries)}`;
}
export class TenRuslRouter {
    private readonly tenruslConfig: TenRuslApiConfig;
    private readonly tenruslReader: TenRuslDataReader;
    private readonly tenruslSearch: TenRuslSearchService;
    private readonly tenruslSecurity: TenRuslSecurity;
    private readonly tenruslOptions: TenRuslRouterOptions;
    constructor(tenruslConfig: TenRuslApiConfig, tenruslStorage: TenRuslStorageProvider, tenruslOptions: TenRuslRouterOptions = {}) {
        tenruslValidateConfig(tenruslConfig);
        this.tenruslConfig = structuredClone(tenruslConfig);
        this.tenruslReader = new TenRuslDataReader(this.tenruslConfig, tenruslStorage);
        this.tenruslSearch = new TenRuslSearchService(this.tenruslConfig.maxSearchResults, { maxQueryLength: this.tenruslConfig.maxQueryLength, maxConcurrent: this.tenruslConfig.traffic?.searchConcurrency });
        this.tenruslSecurity = new TenRuslSecurity(this.tenruslConfig);
        const tenruslChecksums = { ...tenruslOptions.downloadChecksums };
        for (const [tenruslFormat, tenruslDigest] of Object.entries(tenruslChecksums))
            if (!['json', 'csv', 'ndjson'].includes(tenruslFormat) || !/^([a-f0-9]{64})$/.test(tenruslDigest))
                throw new TypeError('Invalid verified download checksum');
        this.tenruslOptions = { ...tenruslOptions, downloadChecksums: Object.freeze(tenruslChecksums) };
    }
    getCacheStats() { return this.tenruslReader.getCacheStats(); }
    clearCache(): void { this.tenruslReader.clearCache(); }
    /** Pass only verified clientId (socket/proxy chain or platform-guaranteed identity). Never a raw header. */
    async handle(tenruslRaw: Omit<TenRuslRequest, 'query'>): Promise<TenRuslHttpResponse> {
        let tenruslRequest: TenRuslRequest = { ...tenruslRaw, method:typeof tenruslRaw.method==='string'&&/^[A-Za-z]{1,32}$/.test(tenruslRaw.method)?tenruslRaw.method:'', query: Object.create(null) };
        let tenruslLanguage: TenRuslSupportedLanguage = 'id';
        let tenruslResponse: TenRuslHttpResponse | undefined;
        let lease:ReturnType<TenRuslSecurity['acquire']>|undefined;
        let handedOff=false;
        try {
            const tenruslHeaders = tenruslValidateRequestHeaders(tenruslRaw.headers);
            if (typeof tenruslRaw.url !== 'string' || tenruslRaw.url.length > 16384)
                throw new TenRuslValidationError('Invalid URL');
            if (typeof tenruslRaw.method !== 'string' || !/^[A-Za-z]{1,32}$/.test(tenruslRaw.method))
                throw new TenRuslValidationError('Invalid method');
            tenruslLanguage = tenruslNegotiateLanguage(tenruslHeaders['accept-language'], undefined, tenruslHeaders['x-tenrusl-language']);
            tenruslRequest = tenruslNormalizeRequest({ ...tenruslRaw, url: tenruslLegacyCacheUrl(tenruslRaw.url), headers: tenruslHeaders });
            const tenruslQuery = tenruslCanonicalQuery(tenruslRequest.query);
            tenruslRequest = { ...tenruslRequest, query: tenruslQuery };
            const tenruslEnglish = TENRUSL_ENGLISH_ROUTES.has(new URL(tenruslRequest.url).pathname.split('/')[3]);
            tenruslLanguage = tenruslNegotiateLanguage(tenruslHeaders['accept-language'], tenruslQuery.lang, tenruslHeaders['x-tenrusl-language'], ['id', 'en', 'ar'], tenruslEnglish ? 'en' : 'id');
            // Single security gate, before storage, including successful preflight and rate-limited requests.
            tenruslResponse = this.tenruslSecurity.gate(tenruslRequest, tenruslLanguage) ?? undefined;
            if (!tenruslResponse) {
                tenruslCheck(tenruslValidateLanguage(tenruslQuery.lang, tenruslLanguage));
                tenruslCheck(tenruslValidateCacheParam(tenruslQuery.cache, tenruslLanguage));
                tenruslRaw.signal?.throwIfAborted();
                lease=this.tenruslSecurity.acquire(tenruslRequest);
                tenruslRequest={...tenruslRequest,signal:tenruslRequestDeadline(tenruslRaw.signal,lease.timeoutMs)};
                tenruslResponse = await this.tenruslDispatch(tenruslMatchRoute(tenruslRequest.url), tenruslRequest, tenruslLanguage, tenruslHeaders);
                tenruslRequest.signal?.throwIfAborted();
                if(tenruslResponse.body instanceof ReadableStream){
                    tenruslResponse={...tenruslResponse,body:tenruslLeaseStream(tenruslResponse.body,tenruslRequest.signal!,lease.release)};
                    handedOff=true;
                }
            }
        }
        catch (tenruslError) {
            if(tenruslResponse?.body instanceof ReadableStream)await tenruslDiscardBody(tenruslResponse.body);
            if(!handedOff)lease?.release();
            if (tenruslRaw.signal?.aborted)
                throw tenruslRaw.signal.reason ?? tenruslError;
            if(tenruslRequest.signal?.aborted)tenruslError=new TenRuslError('Request deadline exceeded','SERVICE_UNAVAILABLE');
            if (tenruslGetStatusCodeFromError(tenruslError) >= 500) {
                try {
                    this.tenruslOptions.log?.(tenruslFormatErrorForLogging(tenruslError));
                }
                catch { /* logging cannot break responses */ }
            }
            tenruslResponse = tenruslErrorResponse(tenruslError, this.tenruslConfig, tenruslLanguage);
        }
        if(!handedOff)lease?.release();
        try {
            return await tenruslFinalizeHttpResponse(tenruslRequest, this.tenruslSecurity.secureResponse(tenruslRequest, tenruslResponse));
        }
        catch (tenruslError) {
            await tenruslDiscardBody(tenruslResponse.body);
            const tenruslFallback = this.tenruslSecurity.secureResponse(tenruslRequest, tenruslErrorResponse(tenruslError, this.tenruslConfig, tenruslLanguage, 500));
            // No cryptography/serialization of untrusted headers on the fallback path.
            return { status: 500, headers: tenruslFallback.headers, body: tenruslRequest.method.toUpperCase() === 'HEAD' ? null : tenruslFallback.body };
        }
    }
    async handleRequest(tenruslMethod: string, tenruslUrl: string, tenruslHeaders: TenRuslHeaders = {}, tenruslQuery?: TenRuslQuery, tenruslSignal?: AbortSignal, tenruslClientId?: string): Promise<TenRuslHttpResponse> {
        try {
            return await this.handle({ method: tenruslMethod, url: tenruslLegacyUrl(tenruslUrl, tenruslQuery), headers: tenruslHeaders, signal: tenruslSignal, clientId: tenruslClientId });
        }
        catch (tenruslError) {
            if (tenruslSignal?.aborted)
                throw tenruslError;
            if (!(tenruslError instanceof TenRuslValidationError))
                throw tenruslError;
            const tenruslRequest = { method: typeof tenruslMethod==='string'?tenruslMethod:'', url: tenruslUrl, headers: tenruslHeaders, query: {} };
            return tenruslFinalizeHttpResponse(tenruslRequest, this.tenruslSecurity.secureResponse(tenruslRequest, tenruslErrorResponse(tenruslError, this.tenruslConfig, 'id')));
        }
    }
    /** Fetch adapters must supply trusted identity and route non-API requests to their static provider. */
    async fetch(tenruslRequest: Request, tenruslClientId?: string): Promise<Response> {
        const tenruslHeaders: TenRuslHeaders = Object.fromEntries(tenruslRequest.headers.entries());
        // Fetch permits a body on unsafe methods; the core rejects those methods. No body is buffered.
        return tenruslToHttpFetchResponse(await this.handle({ method: tenruslRequest.method, url: tenruslRequest.url, headers: tenruslHeaders, signal: tenruslRequest.signal, clientId: tenruslClientId, body: tenruslRequest.body ? '[body present]' : undefined }), tenruslRequest.method);
    }
    private tenruslSuccess<T>(tenruslData: T, tenruslPath: string, tenruslLanguage: TenRuslSupportedLanguage, tenruslCache: TenRuslApiResponseMeta['cache'], tenruslKind: TenRuslCacheKind, tenruslBypass: boolean, tenruslStatus = 200, tenruslMatchedTotal?:number): TenRuslHttpResponse {
        const tenruslBase: TenRuslApiResponseMeta = { app: this.tenruslConfig.appName, prefix: this.tenruslConfig.prefix, version: this.tenruslConfig.version, data_version: this.tenruslConfig.dataVersion, endpoint: tenruslPath, language: tenruslLanguage, cache: tenruslCache, source: tenruslKind === 'health' ? 'health-check' : 'static-json-shard', ...(tenruslMatchedTotal===undefined?{}:{matched_total:tenruslMatchedTotal}) };
        const tenruslMeta = { ...tenruslBase, ...tenruslBuildLocalizedMeta({ ...tenruslBase }, tenruslLanguage) };
        return tenruslBuildHttpResponse(tenruslBuildSuccessResponse(tenruslData, tenruslMeta), this.tenruslConfig, { status: tenruslStatus, kind: tenruslKind, bypass: tenruslBypass, language: tenruslLanguage, extraHeaders: { 'x-tenrusl-cache': tenruslCache } });
    }
    private async tenruslDispatch(tenruslRoute: TenRuslRoute, tenruslRequest: TenRuslRequest, tenruslLanguage: TenRuslSupportedLanguage, tenruslHeaders: Record<string, string>): Promise<TenRuslHttpResponse> {
        const tenruslQuery = tenruslRequest.query;
        // HTTP revalidation requires a fresh application read, not a no-store response.
        // Immutable versioned storage remains the source of truth. Explicit application
        // bypass and no-store keep the previous non-cacheable response contract.
        const tenruslCacheControl = tenruslHeaders['cache-control'] ?? '';
        const tenruslBypass = !this.tenruslConfig.cache.enabled || ['0', 'false'].includes(tenruslQuery.cache?.toLowerCase() ?? '') || /(?:^|,)\s*no-store\s*(?:,|$)/i.test(tenruslCacheControl);
        const tenruslRevalidate = /(?:^|,)\s*(?:no-cache|max-age\s*=\s*(?:0|"0"))\s*(?:,|$)/i.test(tenruslCacheControl) || (!tenruslCacheControl && /(?:^|,)\s*no-cache\s*(?:,|$)/i.test(tenruslHeaders.pragma ?? ''));
        const tenruslRead: TenRuslReadOptions = { language: tenruslLanguage, bypass: tenruslBypass || tenruslRevalidate, signal: tenruslRequest.signal, representationEtag:false };
        if (tenruslRoute.kind === 'meta') {
            tenruslOnlyQuery(tenruslQuery, []);
            const tenruslResult = await this.tenruslReader.readMeta(tenruslRead);
            return this.tenruslSuccess(tenruslReadData(tenruslResult), tenruslRoute.path, tenruslLanguage, tenruslResult.cache, 'metadata', tenruslBypass);
        }
        if (tenruslRoute.kind === 'health') {
            tenruslOnlyQuery(tenruslQuery, []);
            const tenruslHealth = await this.tenruslReader.checkDataHealth(tenruslRequest.signal);
            // Preserve the health data envelope for existing monitors; HTTP status is authoritative.
            return this.tenruslSuccess({ status: tenruslHealth.healthy ? 'healthy' : 'degraded', version: this.tenruslConfig.version, data_version:this.tenruslConfig.dataVersion, schema_version:this.tenruslConfig.schemaVersion, timestamp: new Date().toISOString(), checks: tenruslHealth.checks }, tenruslRoute.path, tenruslLanguage, 'BYPASS', 'health', true, tenruslHealth.healthy ? 200 : 503);
        }
        if (tenruslRoute.kind === 'download') {
            tenruslOnlyQuery(tenruslQuery, []);
            const tenruslResult = await this.tenruslReader.readDownloadFile(tenruslRoute.format, tenruslRead);
            const tenruslStream = tenruslReadData(tenruslResult);
            const expected=this.tenruslOptions.downloadChecksums?.[tenruslRoute.format];
            if(!tenruslResult.sha256||(expected&&expected!==tenruslResult.sha256)){await tenruslDiscardBody(tenruslStream);throw new TenRuslError('Download integrity unavailable','SERVICE_UNAVAILABLE');}
            return tenruslBuildStreamingResponse(tenruslStream,tenruslResult.contentType??'application/octet-stream',this.tenruslConfig,{filename:tenruslResult.filename,bypass:tenruslBypass||!this.tenruslConfig.releaseChecksumSha256,etag:`W/"sha256-${tenruslResult.sha256}"`,contentDigest:tenruslResult.contentDigest});
        }
        if (tenruslRoute.kind === 'search') {
            const tenruslParents: Record<string, string> = {};
            const tenruslParentLevels = TENRUSL_REGION_LEVELS.slice(0, 3);
            tenruslOnlyQuery(tenruslQuery, ['q', 'level', 'limit', ...tenruslParentLevels.map(tenruslLevel => `${tenruslLevel}_id`)]);
            tenruslCheck(tenruslValidateSearchQuery(tenruslQuery, this.tenruslConfig.maxQueryLength, this.tenruslConfig.maxSearchResults, tenruslLanguage));
            tenruslCheck(tenruslValidateIds(tenruslQuery, tenruslLanguage));
            for (const tenruslLevel of tenruslParentLevels) {
                const tenruslKey = `${tenruslLevel}_id`;
                const tenruslValue = tenruslQuery[tenruslKey];
                if (tenruslValue !== undefined)
                    tenruslParents[tenruslKey] = tenruslValue;
            }
            const tenruslResult = await this.tenruslSearch.searchFromReader(this.tenruslReader, tenruslQuery.q!, tenruslQuery.level ?? 'all', Number(tenruslQuery.limit ?? this.tenruslConfig.maxSearchResults), { ...tenruslRead, parents: tenruslParents });
            return this.tenruslSuccess(tenruslResult.items, tenruslRoute.path, tenruslLanguage, tenruslResult.cache ?? 'BYPASS', 'search', tenruslBypass,200,tenruslResult.total);
        }
        if(tenruslRoute.kind==='extension'){
            const name=tenruslRoute.name,id=tenruslRoute.id;
            let result:TenRuslReadResult<unknown>;
            if(name==='kode-pos'){
                tenruslOnlyQuery(tenruslQuery,['kode_pos']);tenruslCheck(tenruslValidatePostalQuery(tenruslQuery,tenruslLanguage));
                result=await this.tenruslReader.readPostalLookup(tenruslQuery.kode_pos!,tenruslRead);
            }else if(name==='lookup'){
                tenruslOnlyQuery(tenruslQuery,['kode_kemendagri']);
                if(!tenruslQuery.kode_kemendagri)throw new TenRuslValidationError('Missing code','kode_kemendagri',undefined,'MISSING_PARAMETER');
                result=await this.tenruslReader.readOfficialLookup(tenruslQuery.kode_kemendagri,tenruslRead);
            }else if(name==='rukun-warga'||name==='rukun-tetangga'){
                const field=name==='rukun-warga'?'kelurahan_id':'rw_id';tenruslOnlyQuery(tenruslQuery,id===undefined?[field]:[]);
                const value=id??tenruslQuery[field];if(!value)throw new TenRuslValidationError('Missing parent',field,undefined,'MISSING_PARAMETER');
                result=await this.tenruslReader.readLocalUnits(name==='rukun-warga'?'rw':'rt',value,id!==undefined,tenruslRead);
            }else{
                tenruslOnlyQuery(tenruslQuery,[]);
                if(name==='versions'){
                    if(!this.tenruslConfig.releaseChecksumSha256)throw new TenRuslError('Release pin unavailable','SERVICE_UNAVAILABLE');
                    const meta=await this.tenruslReader.readMeta(tenruslRead);tenruslReadData(meta);
                    return this.tenruslSuccess({scope:'configured_pinned_release_only',versions:[{version:this.tenruslConfig.dataVersion,schema_version:this.tenruslConfig.schemaVersion,checksum_sha256:this.tenruslConfig.releaseChecksumSha256}]},tenruslRoute.path,tenruslLanguage,meta.cache,'metadata',tenruslBypass);
                }
                if(name==='openapi.json'){
                    result=await this.tenruslReader.readOpenApi(tenruslRead);
                    return tenruslBuildDocumentResponse(tenruslReadData(result),this.tenruslConfig,tenruslBypass);
                }
                result=await this.tenruslReader.readDataQuality(tenruslRead);
            }
            return this.tenruslSuccess(tenruslReadData(result),tenruslRoute.path,tenruslLanguage,result.cache,'data',tenruslBypass);
        }
        if (tenruslRoute.kind !== 'region')
            throw new TenRuslError('Endpoint not found', 'NOT_FOUND');
        const tenruslLevel = tenruslRoute.level;
        const tenruslParentLevels = TENRUSL_REGION_LEVELS.slice(0, TENRUSL_REGION_LEVELS.indexOf(tenruslLevel));
        const tenruslParentKeys = tenruslParentLevels.map(tenruslParent => `${tenruslParent}_id`);
        tenruslOnlyQuery(tenruslQuery, tenruslParentKeys);
        if (tenruslRoute.id !== undefined) {
            tenruslCheck(tenruslValidateId(tenruslRoute.id, tenruslLevel, tenruslLanguage));
            // Optional parent constraints on detail must match, never silently ignored.
            for (const tenruslParent of tenruslParentLevels) {
                const tenruslKey = `${tenruslParent}_id`;
                const tenruslParentId = tenruslQuery[tenruslKey];
                if (tenruslParentId !== undefined) {
                    tenruslCheck(tenruslValidateId(tenruslParentId, tenruslParent, tenruslLanguage));
                    if (tenruslRoute.id.slice(0, TENRUSL_ID_VALIDATION_RULES[tenruslParent].maxLength) !== tenruslParentId)
                        throw new TenRuslValidationError('Parent mismatch', tenruslKey, undefined, 'INVALID_PARAMETER', 'parent_mismatch');
                }
            }
            const tenruslResult = await this.tenruslReader.readWilayahDetail(tenruslLevel, tenruslRoute.id, tenruslRead);
            return this.tenruslSuccess(tenruslReadData(tenruslResult), tenruslRoute.path, tenruslLanguage, tenruslResult.cache, 'data', tenruslBypass);
        }
        const tenruslValidators = { kabupaten: tenruslValidateKabupatenQuery, kecamatan: tenruslValidateKecamatanQuery, kelurahan: tenruslValidateKelurahanQuery };
        if (tenruslLevel !== 'provinsi')
            tenruslCheck(tenruslValidators[tenruslLevel](tenruslQuery, tenruslLanguage));
        const tenruslParents: Record<string, string> = {};
        for (const tenruslKey of tenruslParentKeys)
            tenruslParents[tenruslKey] = tenruslQuery[tenruslKey]!;
        const tenruslResult = await this.tenruslReader.readWilayahList(tenruslLevel, tenruslParents, {}, tenruslRead);
        return this.tenruslSuccess(tenruslReadData(tenruslResult), tenruslRoute.path, tenruslLanguage, tenruslResult.cache, 'data', tenruslBypass);
    }
}
export function tenruslCreateRouter(tenruslConfig: TenRuslApiConfig, tenruslStorage: TenRuslStorageProvider, tenruslOptions?: TenRuslRouterOptions): TenRuslRouter { return new TenRuslRouter(tenruslConfig, tenruslStorage, tenruslOptions); }
export { tenruslCreateRouter as createRouter };
export type { TenRuslHttpResponse, TenRuslHttpBody } from './response.ts';
