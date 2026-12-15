/**
 * TenRusl API Wilayah Indonesia - Geographic Language Handler
 * 
 * Wrapper untuk i18n dengan geographic-specific translations.
 * Level names, plural forms, localized error messages untuk wilayah.
 * 
 * @module tenrusl-geo-language
 * @version 1.0.1
 */

import type { TenRuslSupportedLanguage, TenRuslWilayahLevel, TenRuslWilayahEntity, TenRuslWilayahJenis, TenRuslLegacyWilayahJenis } from './types.ts';
import {
  tenruslTranslate,
  TENRUSL_JENIS_LABELS,
  tenruslGetLevelName,
  tenruslGetLevelNamePlural,
  tenruslTranslateGeoError,
  tenruslNegotiateLanguage as tenruslCanonicalNegotiateLanguage,
} from './i18n.ts';

// ============================================================
// Geographic Level Names
// ============================================================

/**
 * Get localized name untuk wilayah level (singular)
 */
export function tenruslGetGeoLevelName(
  tenruslLevel: TenRuslWilayahLevel,
  tenruslLanguage: TenRuslSupportedLanguage = 'id'
): string {
  return tenruslGetLevelName(tenruslLevel, tenruslLanguage);
}

/**
 * Get localized name untuk wilayah level (plural)
 */
export function tenruslGetGeoLevelNamePlural(
  tenruslLevel: TenRuslWilayahLevel,
  tenruslLanguage: TenRuslSupportedLanguage = 'id'
): string {
  return tenruslGetLevelNamePlural(tenruslLevel, tenruslLanguage);
}

/**
 * Get all geographic level names
 */
export function tenruslGetAllGeoLevelNames(tenruslLanguage: TenRuslSupportedLanguage = 'id'): Record<TenRuslWilayahLevel, string> {
  return {
    provinsi: tenruslGetGeoLevelName('provinsi', tenruslLanguage),
    kabupaten: tenruslGetGeoLevelName('kabupaten', tenruslLanguage),
    kecamatan: tenruslGetGeoLevelName('kecamatan', tenruslLanguage),
    kelurahan: tenruslGetGeoLevelName('kelurahan', tenruslLanguage),
  };
}

/**
 * Get all geographic level names (plural)
 */
export function tenruslGetAllGeoLevelNamesPlural(tenruslLanguage: TenRuslSupportedLanguage = 'id'): Record<TenRuslWilayahLevel, string> {
  return {
    provinsi: tenruslGetGeoLevelNamePlural('provinsi', tenruslLanguage),
    kabupaten: tenruslGetGeoLevelNamePlural('kabupaten', tenruslLanguage),
    kecamatan: tenruslGetGeoLevelNamePlural('kecamatan', tenruslLanguage),
    kelurahan: tenruslGetGeoLevelNamePlural('kelurahan', tenruslLanguage),
  };
}

// ============================================================
// Jenis Wilayah Names
// ============================================================

/**
 * Get localized jenis name
 */
export function tenruslGetJenisName(
  tenruslJenis: TenRuslWilayahJenis | TenRuslLegacyWilayahJenis,
  tenruslLanguage: TenRuslSupportedLanguage = 'id'
): string {
  const key = tenruslJenis.toLowerCase() as TenRuslWilayahJenis;
  return TENRUSL_JENIS_LABELS[key]?.[tenruslLanguage === 'ar' ? 2 : tenruslLanguage === 'en' ? 1 : 0] ?? tenruslJenis;
}

/**
 * Get all jenis names
 */
export function tenruslGetAllJenisNames(tenruslLanguage: TenRuslSupportedLanguage = 'id'): Record<TenRuslWilayahJenis | TenRuslLegacyWilayahJenis, string> {
  const labels = Object.fromEntries(Object.keys(TENRUSL_JENIS_LABELS).flatMap(value => { const key = value as TenRuslWilayahJenis, label = tenruslGetJenisName(key, tenruslLanguage); return [[key, label], [key[0].toUpperCase() + key.slice(1), label]]; }));
  return labels as Record<TenRuslWilayahJenis | TenRuslLegacyWilayahJenis, string>;
}

// ============================================================
// Entity Display Helpers
// ============================================================

/**
 * Get display name untuk entity (with level prefix if needed)
 */
export function tenruslGetEntityDisplayName(
  tenruslEntity: TenRuslWilayahEntity,
  tenruslLanguage: TenRuslSupportedLanguage = 'id',
  tenruslOptions: { includeLevel?: boolean; includeCode?: boolean } = {}
): string {
  let tenruslName = tenruslEntity.nama;

  if (tenruslOptions.includeCode) {
    tenruslName = `${tenruslEntity.kode_kemendagri} - ${tenruslName}`;
  }

  if (tenruslOptions.includeLevel) {
    const tenruslLevelName = tenruslGetGeoLevelName(tenruslEntity.level, tenruslLanguage);
    tenruslName = `[${tenruslLevelName}] ${tenruslName}`;
  }

  return tenruslName;
}

/**
 * Get short display name untuk entity
 */
export function tenruslGetEntityShortName(
  tenruslEntity: TenRuslWilayahEntity,
  _tenruslLanguage: TenRuslSupportedLanguage = 'id'
): string {
  return tenruslEntity.nama;
}

/**
 * Get full path name untuk entity (e.g., "Provinsi Jawa Barat > Kabupaten Bandung > Kecamatan Cibiru > Kelurahan Cibiru")
 */
export function tenruslGetEntityFullPath(
  tenruslEntity: TenRuslWilayahEntity,
  tenruslAncestors: TenRuslWilayahEntity[],
  tenruslLanguage: TenRuslSupportedLanguage = 'id'
): string {
  const tenruslParts = tenruslAncestors.map(tenruslA => tenruslGetEntityDisplayName(tenruslA, tenruslLanguage, { includeLevel: true }));
  tenruslParts.push(tenruslGetEntityDisplayName(tenruslEntity, tenruslLanguage, { includeLevel: true }));
  return tenruslParts.join(' > ');
}

// ============================================================
// Localized Error Messages
// ============================================================

/**
 * Get localized error message untuk geographic errors
 */
export function tenruslGetGeoErrorMessage(
  tenruslCode: string,
  tenruslParams: Record<string, string | number> = {},
  tenruslLanguage: TenRuslSupportedLanguage = 'id'
): string {
  return tenruslTranslateGeoError(tenruslCode, tenruslParams, tenruslLanguage);
}

// ============================================================
// Response Meta Localization
// ============================================================

/**
 * Build localized meta untuk response
 */
export function tenruslBuildLocalizedMeta(
  tenruslBaseMeta: Record<string, unknown>,
  tenruslLanguage: TenRuslSupportedLanguage = 'id'
): Record<string, unknown> {
  const tenruslLevelNames = tenruslGetAllGeoLevelNames(tenruslLanguage);
  const tenruslLevelNamesPlural = tenruslGetAllGeoLevelNamesPlural(tenruslLanguage);

  return {
    ...tenruslBaseMeta,
    _localized: {
      levels: tenruslLevelNames,
      levels_plural: tenruslLevelNamesPlural,
      jenis: tenruslGetAllJenisNames(tenruslLanguage),
      messages: {
        no_data: tenruslTranslate('no_data', tenruslLanguage),
        not_found: tenruslTranslate('not_found', tenruslLanguage),
        error: tenruslTranslate('error', tenruslLanguage),
        success: tenruslTranslate('success', tenruslLanguage),
      },
    },
  };
}

// ============================================================
// Search Result Localization
// ============================================================

/**
 * Localize search result item
 */
export function tenruslLocalizeSearchResult(
  tenruslEntity: TenRuslWilayahEntity,
  tenruslLanguage: TenRuslSupportedLanguage = 'id',
  tenruslAncestors?: TenRuslWilayahEntity[]
): {
  display_name: string;
  level_name: string;
  level_name_plural: string;
  jenis_name?: string;
  full_path?: string;
} {
  const tenruslResult: { display_name: string; level_name: string; level_name_plural: string; jenis_name?: string; full_path?: string } = {
    display_name: tenruslGetEntityDisplayName(tenruslEntity, tenruslLanguage),
    level_name: tenruslGetGeoLevelName(tenruslEntity.level, tenruslLanguage),
    level_name_plural: tenruslGetGeoLevelNamePlural(tenruslEntity.level, tenruslLanguage),
  };

  if (tenruslEntity.level !== 'provinsi') {
    tenruslResult.jenis_name = tenruslGetJenisName(tenruslEntity.jenis as TenRuslWilayahJenis, tenruslLanguage);
  }

  if (tenruslAncestors) tenruslResult.full_path = tenruslGetEntityFullPath(tenruslEntity, tenruslAncestors, tenruslLanguage);
  return tenruslResult;
}

// ============================================================
// Download File Localization
// ============================================================

/**
 * Get localized download file info
 */
export function tenruslGetDownloadFileInfo(
  tenruslFormat: 'json' | 'csv' | 'ndjson',
  tenruslLanguage: TenRuslSupportedLanguage = 'id'
): {
  name: string;
  description: string;
  mime_type: string;
  extension: string;
} {
  const tenruslFormats = {
    json: { name: 'JSON (Minified)', mime_type: 'application/json', extension: '.json' },
    csv: { name: 'CSV', mime_type: 'text/csv', extension: '.csv' },
    ndjson: { name: 'NDJSON', mime_type: 'application/x-ndjson', extension: '.ndjson' },
  } as const;
  const tenruslDescriptions = {
    id: { json: 'Data lengkap dalam format JSON ringkas', csv: 'Data CSV untuk spreadsheet', ndjson: 'Data NDJSON untuk streaming' },
    en: { json: 'Complete data in minified JSON format', csv: 'CSV data for spreadsheets', ndjson: 'NDJSON data for streaming' },
    ar: { json: 'البيانات الكاملة بصيغة JSON المصغرة', csv: 'بيانات CSV لجداول البيانات', ndjson: 'بيانات NDJSON للبث التدريجي' },
  } as const;
  return { ...tenruslFormats[tenruslFormat], description: (tenruslDescriptions[tenruslLanguage] ?? tenruslDescriptions.id)[tenruslFormat] };
}

// ============================================================
// Language Negotiation
// ============================================================

/**
 * Negotiate language dari request
 */
export function tenruslNegotiateLanguage(
  tenruslAcceptLanguage: string | undefined,
  tenruslQueryLanguage: string | undefined,
  tenruslHeaderLanguage: string | undefined,
  tenruslSupportedLanguages: TenRuslSupportedLanguage[] = ['id', 'en', 'ar'],
  tenruslDefaultLanguage: TenRuslSupportedLanguage = 'id'
): TenRuslSupportedLanguage {
  return tenruslCanonicalNegotiateLanguage(tenruslAcceptLanguage, tenruslQueryLanguage, tenruslHeaderLanguage, tenruslSupportedLanguages, tenruslDefaultLanguage);
}

// ============================================================
// Export all
// ============================================================

export {
  translate,
  getLevelName,
  getLevelNamePlural,
  getAllLevelNames,
  formatMessage,
  getLocalizedMessage,
  MESSAGE_TEMPLATES,
  detectLanguage,
  getSupportedLanguages,
  formatNumber,
  formatCurrency,
  formatDate,
  formatRelativeTime,
  pluralize,
} from './i18n.ts';
export { tenruslGetGeoLevelName as getGeoLevelName };
export { tenruslGetGeoLevelNamePlural as getGeoLevelNamePlural };
export { tenruslGetAllGeoLevelNames as getAllGeoLevelNames };
export { tenruslGetAllGeoLevelNamesPlural as getAllGeoLevelNamesPlural };
export { tenruslGetJenisName as getJenisName };
export { tenruslGetAllJenisNames as getAllJenisNames };
export { tenruslGetEntityDisplayName as getEntityDisplayName };
export { tenruslGetEntityShortName as getEntityShortName };
export { tenruslGetEntityFullPath as getEntityFullPath };
export { tenruslGetGeoErrorMessage as getGeoErrorMessage };
export { tenruslBuildLocalizedMeta as buildLocalizedMeta };
export { tenruslLocalizeSearchResult as localizeSearchResult };
export { tenruslGetDownloadFileInfo as getDownloadFileInfo };
export { tenruslNegotiateLanguage as negotiateLanguage };
