import type { WilayahLevel as TenRuslWilayahLevel, ValidationResult as TenRuslValidationResult, IdValidationRules as TenRuslIdValidationRules, ApiErrorDetail as TenRuslApiErrorDetail, SupportedLanguage as TenRuslSupportedLanguage, TranslationKey as TenRuslTranslationKey, ErrorCode as TenRuslErrorCode } from './types.ts';
import { tenruslErrorDetail, TenRuslValidationError } from './errors.ts';
import { tenruslGetLevelName } from './i18n.ts';
import { TENRUSL_ID_LENGTHS as TENRUSL_LENGTHS, TENRUSL_LEVELS, TENRUSL_PARENT_LEVEL as TENRUSL_PARENT, TENRUSL_ID_PATTERNS, TENRUSL_KEMENDAGRI_PATTERNS, TENRUSL_BPS_LENGTHS, TENRUSL_CANONICAL_FIELDS, TENRUSL_JENIS_BY_LEVEL, type TenRuslWilayahEntity, type TenRuslRukunWarga } from './types.ts';
export const TENRUSL_ID_VALIDATION_RULES = Object.freeze(Object.fromEntries(TENRUSL_LEVELS.map(tenruslLevel => [tenruslLevel, Object.freeze({ pattern: TENRUSL_ID_PATTERNS[tenruslLevel], minLength: TENRUSL_LENGTHS[tenruslLevel], maxLength: TENRUSL_LENGTHS[tenruslLevel], name: tenruslGetLevelName(tenruslLevel, 'id'), nameEn: tenruslGetLevelName(tenruslLevel, 'en') })])) as Record<TenRuslWilayahLevel, TenRuslIdValidationRules>);
type TenRuslQuery = Record<string, string | undefined>;
function tenruslInvalid(tenruslField: string, tenruslLanguage: TenRuslSupportedLanguage, tenruslCode: TenRuslErrorCode = 'INVALID_PARAMETER', tenruslKey?: TenRuslTranslationKey): TenRuslValidationResult { return { valid: false, error: tenruslErrorDetail(tenruslCode, tenruslField, tenruslLanguage, tenruslKey) }; }
export function tenruslValidateId(tenruslId: string | undefined, tenruslLevel: TenRuslWilayahLevel, tenruslLanguage: TenRuslSupportedLanguage = 'id'): TenRuslValidationResult {
  if (!Object.hasOwn(TENRUSL_LENGTHS, tenruslLevel)) return tenruslInvalid('level', tenruslLanguage);
  if (tenruslId === undefined || tenruslId === '') return tenruslInvalid(`${tenruslLevel}_id`, tenruslLanguage, 'MISSING_PARAMETER');
  if (typeof tenruslId !== 'string' || tenruslId.length !== TENRUSL_LENGTHS[tenruslLevel] || !TENRUSL_ID_PATTERNS[tenruslLevel].test(tenruslId)) return tenruslInvalid(`${tenruslLevel}_id`, tenruslLanguage, 'INVALID_PARAMETER', 'invalid_id');
  return { valid: true };
}
export function tenruslValidateIds(tenruslIds: TenRuslQuery, tenruslLanguage: TenRuslSupportedLanguage = 'id'): TenRuslValidationResult {
  for (const tenruslLevel of TENRUSL_LEVELS) {
    if (tenruslIds[`${tenruslLevel}_id`] !== undefined && tenruslIds[tenruslLevel] !== undefined) return tenruslInvalid(`${tenruslLevel}_id`, tenruslLanguage);
    const tenruslId = tenruslIds[`${tenruslLevel}_id`] ?? tenruslIds[tenruslLevel];
    if (tenruslId !== undefined) { const tenruslResult = tenruslValidateId(tenruslId, tenruslLevel, tenruslLanguage); if (!tenruslResult.valid) return tenruslResult; }
  }
  // Check all supplied ancestors, even when intermediate filters are omitted.
  let previous: string | undefined;
  for (const level of TENRUSL_LEVELS) {
    const id = tenruslIds[`${level}_id`] ?? tenruslIds[level];
    if (id === undefined) continue;
    if (previous !== undefined && !id.startsWith(previous)) return tenruslInvalid(`${level}_id`, tenruslLanguage, 'INVALID_PARAMETER', 'parent_mismatch');
    previous = id;
  }
  return { valid: true };
}
export function tenruslValidateParentChild(tenruslChild: string, tenruslChildLevel: TenRuslWilayahLevel, tenruslParent: string, tenruslParentLevel: TenRuslWilayahLevel, tenruslLanguage: TenRuslSupportedLanguage = 'id'): TenRuslValidationResult {
  for (const tenruslResult of [tenruslValidateId(tenruslChild, tenruslChildLevel, tenruslLanguage), tenruslValidateId(tenruslParent, tenruslParentLevel, tenruslLanguage)]) if (!tenruslResult.valid) return tenruslResult;
  if (tenruslChildLevel === 'provinsi' || TENRUSL_PARENT[tenruslChildLevel] !== tenruslParentLevel || !tenruslChild.startsWith(tenruslParent)) return tenruslInvalid(`${tenruslParentLevel}_id`, tenruslLanguage, 'INVALID_PARAMETER', 'parent_mismatch');
  return { valid: true };
}
export function tenruslIsKabupatenInProvinsi(tenruslChild: string, tenruslParent: string): boolean { return tenruslValidateParentChild(tenruslChild, 'kabupaten', tenruslParent, 'provinsi').valid; }
export function tenruslIsKecamatanInKabupaten(tenruslChild: string, tenruslParent: string): boolean { return tenruslValidateParentChild(tenruslChild, 'kecamatan', tenruslParent, 'kabupaten').valid; }
export function tenruslIsKelurahanInKecamatan(tenruslChild: string, tenruslParent: string): boolean { return tenruslValidateParentChild(tenruslChild, 'kelurahan', tenruslParent, 'kecamatan').valid; }
function tenruslValidateHierarchy(tenruslQuery: TenRuslQuery, tenruslDepth: number, tenruslLanguage: TenRuslSupportedLanguage): TenRuslValidationResult {
  for (let tenruslIndex = 0; tenruslIndex < tenruslDepth; tenruslIndex++) {
    const tenruslLevel = TENRUSL_LEVELS[tenruslIndex]; const tenruslId = tenruslQuery[`${tenruslLevel}_id`];
    const tenruslResult = tenruslValidateId(tenruslId, tenruslLevel, tenruslLanguage); if (!tenruslResult.valid) return tenruslResult;
    if (tenruslIndex > 0) { const tenruslParentLevel = TENRUSL_LEVELS[tenruslIndex - 1]; const tenruslRelation = tenruslValidateParentChild(tenruslId!, tenruslLevel, tenruslQuery[`${tenruslParentLevel}_id`]!, tenruslParentLevel, tenruslLanguage); if (!tenruslRelation.valid) return tenruslRelation; }
  }
  return { valid: true };
}
export function tenruslValidateKabupatenQuery(tenruslQuery: TenRuslQuery, tenruslLanguage: TenRuslSupportedLanguage = 'id'): TenRuslValidationResult { return tenruslValidateHierarchy(tenruslQuery, 1, tenruslLanguage); }
export function tenruslValidateKecamatanQuery(tenruslQuery: TenRuslQuery, tenruslLanguage: TenRuslSupportedLanguage = 'id'): TenRuslValidationResult { return tenruslValidateHierarchy(tenruslQuery, 2, tenruslLanguage); }
export function tenruslValidateKelurahanQuery(tenruslQuery: TenRuslQuery, tenruslLanguage: TenRuslSupportedLanguage = 'id'): TenRuslValidationResult { return tenruslValidateHierarchy(tenruslQuery, 3, tenruslLanguage); }
export function tenruslNormalizeSearchText(value: string): string { return value.normalize('NFKC').toLowerCase().replace(/\s+/gu, ' ').trim(); }
export function tenruslSearchNeedsWideScan(query: string): boolean { return !tenruslNormalizeSearchText(query).split(' ').some(word => word.length >= 3); }
export function tenruslValidateSearchQuery(tenruslQuery: TenRuslQuery, tenruslMaxLength = 100, tenruslMaxResults = 50, tenruslLanguage: TenRuslSupportedLanguage = 'id'): TenRuslValidationResult {
  const { q: tenruslQ, level: tenruslLevel, limit: tenruslLimit } = tenruslQuery;
  if (typeof tenruslQ !== 'string' || !tenruslQ.trim()) return tenruslInvalid('q', tenruslLanguage, 'MISSING_PARAMETER');
  const normalized = tenruslNormalizeSearchText(tenruslQ);
  if (tenruslQ.length > tenruslMaxLength || normalized.length < 1 || normalized.length > tenruslMaxLength || /[\x00-\x1f\x7f\ufffd]/u.test(tenruslQ)) return tenruslInvalid('q', tenruslLanguage);
  const parents = TENRUSL_LEVELS.slice(0, 3).map(level => ({ level, id: tenruslQuery[`${level}_id`] })).filter(parent => parent.id !== undefined);
  for (let i = 0; i < parents.length; i++) { const parent = parents[i]; if (!tenruslValidateId(parent.id, parent.level, tenruslLanguage).valid || (i > 0 && !parent.id!.startsWith(parents[i - 1].id!))) return tenruslInvalid(`${parent.level}_id`, tenruslLanguage); }
  if (tenruslLevel !== undefined && ![...TENRUSL_LEVELS, 'all'].includes(tenruslLevel)) return tenruslInvalid('level', tenruslLanguage);
  if (tenruslLimit !== undefined && (!/^[1-9][0-9]*$/.test(tenruslLimit) || !Number.isSafeInteger(Number(tenruslLimit)) || Number(tenruslLimit) > tenruslMaxResults)) return tenruslInvalid('limit', tenruslLanguage);
  return { valid: true };
}
export function tenruslValidateDownloadQuery(tenruslQuery: TenRuslQuery, tenruslLanguage: TenRuslSupportedLanguage = 'id'): TenRuslValidationResult { return tenruslQuery.format === undefined || tenruslQuery.format === '' ? tenruslInvalid('format', tenruslLanguage, 'MISSING_PARAMETER') : ['json', 'csv', 'ndjson'].includes(tenruslQuery.format) ? { valid: true } : tenruslInvalid('format', tenruslLanguage); }
export function tenruslValidateLanguage(tenruslValue: string | undefined, tenruslLanguage: TenRuslSupportedLanguage = 'id'): TenRuslValidationResult { return tenruslValue === undefined || ['id', 'en', 'ar'].includes(tenruslValue) ? { valid: true } : tenruslInvalid('lang', tenruslLanguage); }
export function tenruslValidateCacheParam(tenruslValue: string | undefined, tenruslLanguage: TenRuslSupportedLanguage = 'id'): TenRuslValidationResult { return tenruslValue === undefined || ['true', 'false', '1', '0'].includes(tenruslValue.toLowerCase()) ? { valid: true } : tenruslInvalid('cache', tenruslLanguage); }
/** Parse before collapsing duplicate values; use a null-prototype object for user keys. */
export function tenruslParseQuery(tenruslParams: URLSearchParams): TenRuslQuery {
  const tenruslQuery: TenRuslQuery = Object.create(null);
  let tenruslCount = 0;
  for (const [tenruslKey, tenruslValue] of tenruslParams) {
    if (++tenruslCount > 64 || !/^[a-zA-Z][a-zA-Z0-9_]{0,63}$/.test(tenruslKey) || ['constructor', 'prototype'].includes(tenruslKey) || Object.hasOwn(tenruslQuery, tenruslKey) || tenruslValue.length > 4096 || /[\x00-\x1f\x7f\ufffd]/.test(tenruslValue)) throw new TenRuslValidationError('Invalid or repeated query parameter', tenruslKey, undefined, 'INVALID_PARAMETER');
    tenruslQuery[tenruslKey] = tenruslValue;
  }
  return tenruslQuery;
}
export function tenruslExtractParentId(tenruslChild: string, tenruslLevel: TenRuslWilayahLevel): string | null { return tenruslValidateId(tenruslChild, tenruslLevel).valid && tenruslLevel !== 'provinsi' ? tenruslChild.slice(0, TENRUSL_LENGTHS[TENRUSL_PARENT[tenruslLevel]]) : null; }
export function tenruslGetLevelFromId(tenruslId: string): TenRuslWilayahLevel | null { return TENRUSL_LEVELS.find(tenruslLevel => tenruslValidateId(tenruslId, tenruslLevel).valid) ?? null; }
export function tenruslValidateAndSanitizeId(tenruslId: string | undefined, tenruslLevel: TenRuslWilayahLevel): TenRuslValidationResult { return tenruslValidateId(tenruslId, tenruslLevel); }
export function tenruslBuildValidationError(tenruslResult: TenRuslValidationResult): TenRuslApiErrorDetail | null { return tenruslResult.valid ? null : tenruslResult.error ?? tenruslErrorDetail('VALIDATION_ERROR'); }
/** Path is relative to canonical dataset root; never accepts user-supplied path fragments. */
export function tenruslCanonicalShardPath(level: TenRuslWilayahLevel, id?: string): string | null {
  if (level === 'provinsi') return id === undefined || tenruslValidateId(id, level).valid ? 'provinsi.json' : null;
  if (!Object.hasOwn(TENRUSL_PARENT, level) || !id) return null;
  const parent = tenruslExtractParentId(id, level);
  return parent === null ? null : `${level}/${parent}.json`;
}
export function tenruslCanonicalListPath(level: TenRuslWilayahLevel, parent?: string): string | null {
  if (level === 'provinsi') return parent === undefined ? 'provinsi.json' : null;
  if (!Object.hasOwn(TENRUSL_PARENT, level) || !parent || !tenruslValidateId(parent, TENRUSL_PARENT[level]).valid) return null;
  return `${level}/${parent}.json`;
}
export function tenruslValidateKemendagriCode(code: unknown, level: TenRuslWilayahLevel): boolean {
  return typeof code === 'string' && Object.hasOwn(TENRUSL_KEMENDAGRI_PATTERNS, level) && code.length === ({ provinsi: 2, kabupaten: 5, kecamatan: 8, kelurahan: 13 })[level] && TENRUSL_KEMENDAGRI_PATTERNS[level].test(code);
}
export function tenruslValidateBpsCode(code: unknown, level: TenRuslWilayahLevel): boolean {
  return Object.hasOwn(TENRUSL_BPS_LENGTHS, level) && (code === null || (typeof code === 'string' && code.length === TENRUSL_BPS_LENGTHS[level] && /^[0-9]+$/.test(code)));
}
function tenruslCanonicalText(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 && !/[\x00-\x1f\x7f\ufffd]/.test(value);
}
function tenruslCanonicalStrings(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(tenruslCanonicalText);
}
function tenruslCanonicalNumber(value: unknown): boolean {
  return value === null || (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0);
}
function tenruslExactObject(value: unknown, fields: readonly string[]): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value) &&
    (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null) &&
    Object.keys(value).length === fields.length && fields.every(key => Object.hasOwn(value, key));
}
export function tenruslValidatePostalCodes(value: unknown): value is string[] | null {
  return value === null || (Array.isArray(value) && value.length <= 1000 &&
    value.every(code => typeof code === 'string' && /^[0-9]{5}$/.test(code)) && new Set(value).size === value.length);
}
export function tenruslValidateLocalNumber(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$/.test(value);
}
function tenruslLocalName(value: unknown): boolean {
  return value === null || (tenruslCanonicalText(value) && value.length <= 512 && value === value.trim() && !/[\p{Cc}\p{Cf}]/u.test(value));
}
function tenruslSourceId(value: unknown): boolean {
  return typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(value);
}
export function tenruslValidateRukunWarga(value: unknown, kelurahanId: string): value is TenRuslRukunWarga[] | null {
  if (value === null) return true;
  if (!tenruslValidateId(kelurahanId, 'kelurahan').valid || !Array.isArray(value) || value.length > 10000) return false;
  const numbers = new Set<string>();
  for (const rw of value) {
    if (!tenruslExactObject(rw, ['id', 'kelurahan_id', 'nomor', 'jenis', 'nama', 'source_id', 'rukun_tetangga']) ||
      !tenruslValidateLocalNumber(rw.nomor) || typeof rw.jenis !== 'string' || !['rw', 'equivalent'].includes(rw.jenis) ||
      rw.kelurahan_id !== kelurahanId || rw.id !== `${kelurahanId}:rw:${rw.nomor}` ||
      numbers.has(rw.nomor) || !tenruslLocalName(rw.nama) || !tenruslSourceId(rw.source_id)) return false;
    numbers.add(rw.nomor);
    if (rw.rukun_tetangga === null) continue;
    if (!Array.isArray(rw.rukun_tetangga) || rw.rukun_tetangga.length > 10000) return false;
    const rtNumbers = new Set<string>();
    for (const rt of rw.rukun_tetangga) {
      if (!tenruslExactObject(rt, ['id', 'rw_id', 'nomor', 'jenis', 'nama', 'source_id']) ||
        !tenruslValidateLocalNumber(rt.nomor) || typeof rt.jenis !== 'string' || !['rt', 'equivalent'].includes(rt.jenis) ||
        rt.rw_id !== rw.id || rt.id !== `${rw.id}:rt:${rt.nomor}` || rtNumbers.has(rt.nomor) ||
        !tenruslLocalName(rt.nama) || !tenruslSourceId(rt.source_id)) return false;
      rtNumbers.add(rt.nomor);
    }
  }
  return true;
}
export function tenruslValidatePostalQuery(query: TenRuslQuery, language: TenRuslSupportedLanguage = 'id'): TenRuslValidationResult {
  return Object.keys(query).every(key => ['kode_pos', 'lang', 'cache'].includes(key)) && typeof query.kode_pos === 'string' && /^[0-9]{5}$/.test(query.kode_pos) && tenruslValidateLanguage(query.lang, language).valid && tenruslValidateCacheParam(query.cache, language).valid
    ? { valid: true } : tenruslInvalid('kode_pos', language);
}
export function tenruslValidateRwQuery(query: TenRuslQuery, language: TenRuslSupportedLanguage = 'id'): TenRuslValidationResult {
  if (!Object.keys(query).every(key => ['kelurahan_id', 'lang', 'cache'].includes(key)) || !tenruslValidateLanguage(query.lang, language).valid || !tenruslValidateCacheParam(query.cache, language).valid) return tenruslInvalid('query', language);
  return tenruslValidateId(query.kelurahan_id, 'kelurahan', language);
}
export function tenruslValidateRtQuery(query: TenRuslQuery, language: TenRuslSupportedLanguage = 'id'): TenRuslValidationResult {
  const match = typeof query.rw_id === 'string' ? /^(\d{16}):rw:([A-Za-z0-9][A-Za-z0-9_-]{0,31})$/.exec(query.rw_id) : null;
  return match && tenruslValidateId(match[1], 'kelurahan', language).valid && Object.keys(query).every(key => ['rw_id', 'lang', 'cache'].includes(key)) && tenruslValidateLanguage(query.lang, language).valid && tenruslValidateCacheParam(query.cache, language).valid ? { valid: true } : tenruslInvalid('rw_id', language);
}
/** Structural guard. Membership and parent existence are dataset-level checks. */
export function tenruslIsCanonicalEntity(value: unknown): value is TenRuslWilayahEntity {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  const level = row.level as TenRuslWilayahLevel;
  if (!TENRUSL_LEVELS.includes(level)) return false;
  const fields: readonly string[] = TENRUSL_CANONICAL_FIELDS[level];
  if (Object.keys(row).length !== fields.length || !fields.every(field => Object.hasOwn(row, field))) return false;
  if (typeof row.id !== 'string' || !tenruslValidateId(row.id, level).valid || !tenruslCanonicalText(row.nama) || !tenruslCanonicalStrings(row.nama_singkat_lain)) return false;
  const id = row.id;
  if (row.kode_lokal !== id.slice(level === 'provinsi' ? -2 : -4)) return false;
  if (!tenruslValidateKemendagriCode(row.kode_kemendagri, level) || !tenruslValidateBpsCode(row.kode_bps, level)) return false;
  for (const ancestor of TENRUSL_LEVELS.slice(0, TENRUSL_LEVELS.indexOf(level) + 1)) {
    if (row[`${ancestor}_id`] !== id.slice(0, TENRUSL_LENGTHS[ancestor])) return false;
  }
  if (level !== 'provinsi' && !(TENRUSL_JENIS_BY_LEVEL[level] as readonly unknown[]).includes(row.jenis)) return false;
  if (!tenruslCanonicalNumber(row.luas_wilayah_m2)) return false;
  for (const field of ['tahun_berdiri', 'tahun_resmi']) if (row[field] !== null && (!Number.isSafeInteger(row[field]) || (row[field] as number) <= 0 || (row[field] as number) > 9999)) return false;
  for (const field of ['ibu_kota', 'logo', 'dasar_hukum']) if (row[field] !== null && !tenruslCanonicalText(row[field])) return false;
  if (level === 'kelurahan') {
    if (!tenruslValidatePostalCodes(row.kode_pos) || !tenruslValidateRukunWarga(row.rukun_warga, id)) return false;
  }
  return true;
}
/** Check immediate parent identity plus administrative prefix, independently of local ID. */
export function tenruslValidateCanonicalRelation(child: unknown, parent: unknown): boolean {
  if (!tenruslIsCanonicalEntity(child) || !tenruslIsCanonicalEntity(parent) || child.level === 'provinsi') return false;
  return tenruslValidateParentChild(child.id, child.level, parent.id, parent.level).valid && child.kode_kemendagri.startsWith(parent.kode_kemendagri + '.');
}

export { TENRUSL_ID_VALIDATION_RULES as ID_VALIDATION_RULES, tenruslValidateId as validateId, tenruslValidateIds as validateIds, tenruslValidateParentChild as validateParentChild, tenruslIsKabupatenInProvinsi as isKabupatenInProvinsi, tenruslIsKecamatanInKabupaten as isKecamatanInKabupaten, tenruslIsKelurahanInKecamatan as isKelurahanInKecamatan, tenruslValidateKabupatenQuery as validateKabupatenQuery, tenruslValidateKecamatanQuery as validateKecamatanQuery, tenruslValidateKelurahanQuery as validateKelurahanQuery, tenruslValidateSearchQuery as validateSearchQuery, tenruslValidateDownloadQuery as validateDownloadQuery, tenruslValidateLanguage as validateLanguage, tenruslValidateCacheParam as validateCacheParam, tenruslExtractParentId as extractParentId, tenruslGetLevelFromId as getLevelFromId, tenruslValidateAndSanitizeId as validateAndSanitizeId, tenruslBuildValidationError as buildValidationError };
