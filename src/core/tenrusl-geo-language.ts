/**
 * TenRusl API Wilayah Indonesia - Geographic Language Handler
 * 
 * Wrapper untuk i18n dengan geographic-specific translations.
 * Level names, plural forms, localized error messages untuk wilayah.
 * 
 * @module tenrusl-geo-language
 * @version 1.0.1
 */

import type { SupportedLanguage, WilayahLevel, WilayahEntity, WilayahJenis } from './tenrusl-types.ts';
import {
  translate,
  getLevelName,
  getLevelNamePlural,
  getAllLevelNames,
  formatMessage,
  getLocalizedMessage,
  MESSAGE_TEMPLATES,
  detectLanguage,
} from './tenrusl-i18n.ts';

// ============================================================
// Geographic Level Names
// ============================================================

/**
 * Get localized name untuk wilayah level (singular)
 */
export function getGeoLevelName(
  level: WilayahLevel,
  language: SupportedLanguage = 'id'
): string {
  return getLevelName(level, language);
}

/**
 * Get localized name untuk wilayah level (plural)
 */
export function getGeoLevelNamePlural(
  level: WilayahLevel,
  language: SupportedLanguage = 'id'
): string {
  return getLevelNamePlural(level, language);
}

/**
 * Get all geographic level names
 */
export function getAllGeoLevelNames(language: SupportedLanguage = 'id'): Record<WilayahLevel, string> {
  return {
    provinsi: getGeoLevelName('provinsi', language),
    kabupaten: getGeoLevelName('kabupaten', language),
    kecamatan: getGeoLevelName('kecamatan', language),
    kelurahan: getGeoLevelName('kelurahan', language),
  };
}

/**
 * Get all geographic level names (plural)
 */
export function getAllGeoLevelNamesPlural(language: SupportedLanguage = 'id'): Record<WilayahLevel, string> {
  return {
    provinsi: getGeoLevelNamePlural('provinsi', language),
    kabupaten: getGeoLevelNamePlural('kabupaten', language),
    kecamatan: getGeoLevelNamePlural('kecamatan', language),
    kelurahan: getGeoLevelNamePlural('kelurahan', language),
  };
}

// ============================================================
// Jenis Wilayah Names
// ============================================================

/**
 * Get localized jenis name
 */
export function getJenisName(
  jenis: WilayahJenis,
  language: SupportedLanguage = 'id'
): string {
  const translations: Record<SupportedLanguage, Record<WilayahJenis, string>> = {
    id: {
      Kabupaten: 'Kabupaten',
      Kota: 'Kota',
      Kelurahan: 'Kelurahan',
      Desa: 'Desa',
    },
    en: {
      Kabupaten: 'Regency',
      Kota: 'City',
      Kelurahan: 'Urban Village',
      Desa: 'Village',
    },
  };
  
  return translations[language][jenis] || jenis;
}

/**
 * Get all jenis names
 */
export function getAllJenisNames(language: SupportedLanguage = 'id'): Record<WilayahJenis, string> {
  return {
    Kabupaten: getJenisName('Kabupaten', language),
    Kota: getJenisName('Kota', language),
    Kelurahan: getJenisName('Kelurahan', language),
    Desa: getJenisName('Desa', language),
  };
}

// ============================================================
// Entity Display Helpers
// ============================================================

/**
 * Get display name untuk entity (with level prefix if needed)
 */
export function getEntityDisplayName(
  entity: WilayahEntity,
  language: SupportedLanguage = 'id',
  options: { includeLevel?: boolean; includeCode?: boolean } = {}
): string {
  let name = entity.nama;
  
  if (options.includeCode) {
    name = `${entity.kode} - ${name}`;
  }
  
  if (options.includeLevel) {
    const levelName = getGeoLevelName(entity.level, language);
    name = `[${levelName}] ${name}`;
  }
  
  return name;
}

/**
 * Get short display name untuk entity
 */
export function getEntityShortName(
  entity: WilayahEntity,
  language: SupportedLanguage = 'id'
): string {
  return entity.nama_normal || entity.nama;
}

/**
 * Get full path name untuk entity (e.g., "Provinsi Jawa Barat > Kabupaten Bandung > Kecamatan Cibiru > Kelurahan Cibiru")
 */
export function getEntityFullPath(
  entity: WilayahEntity,
  ancestors: WilayahEntity[],
  language: SupportedLanguage = 'id'
): string {
  const parts = ancestors.map(a => getEntityDisplayName(a, language));
  parts.push(getEntityDisplayName(entity, language));
  return parts.join(' > ');
}

// ============================================================
// Localized Error Messages
// ============================================================

/**
 * Get localized error message untuk geographic errors
 */
export function getGeoErrorMessage(
  code: string,
  params: Record<string, string | number> = {},
  language: SupportedLanguage = 'id'
): string {
  const geoMessages: Record<SupportedLanguage, Record<string, string>> = {
    id: {
      PROVINSI_NOT_FOUND: 'Provinsi dengan ID {id} tidak ditemukan',
      KABUPATEN_NOT_FOUND: 'Kabupaten/Kota dengan ID {id} tidak ditemukan',
      KECAMATAN_NOT_FOUND: 'Kecamatan dengan ID {id} tidak ditemukan',
      KELURAHAN_NOT_FOUND: 'Kelurahan/Desa dengan ID {id} tidak ditemukan',
      KABUPATEN_NOT_IN_PROVINSI: 'Kabupaten/Kota {kabupaten_id} tidak berada di Provinsi {provinsi_id}',
      KECAMATAN_NOT_IN_KABUPATEN: 'Kecamatan {kecamatan_id} tidak berada di Kabupaten/Kota {kabupaten_id}',
      KELURAHAN_NOT_IN_KECAMATAN: 'Kelurahan/Desa {kelurahan_id} tidak berada di Kecamatan {kecamatan_id}',
      INVALID_PROVINSI_ID: 'Format ID Provinsi tidak valid: {received} (harus 2 digit angka)',
      INVALID_KABUPATEN_ID: 'Format ID Kabupaten/Kota tidak valid: {received} (harus 4 digit angka)',
      INVALID_KECAMATAN_ID: 'Format ID Kecamatan tidak valid: {received} (harus 6 digit angka)',
      INVALID_KELURAHAN_ID: 'Format ID Kelurahan/Desa tidak valid: {received} (harus 10 digit angka)',
      PROVINSI_REQUIRED: 'Parameter provinsi_id wajib diisi untuk mengambil data Kabupaten/Kota',
      KABUPATEN_REQUIRED: 'Parameter kabupaten_id wajib diisi untuk mengambil data Kecamatan',
      KECAMATAN_REQUIRED: 'Parameter kecamatan_id wajib diisi untuk mengambil data Kelurahan/Desa',
      NO_CHILDREN_FOUND: 'Tidak ada {child_level} ditemukan di {parent_level} {parent_id}',
      SEARCH_NO_RESULTS: 'Tidak ditemukan {level} untuk pencarian "{query}"',
      DOWNLOAD_NOT_AVAILABLE: 'Format unduh {format} tidak tersedia',
      DATA_VERSION_MISMATCH: 'Versi data tidak cocok: expected {expected}, got {received}',
    },
    en: {
      PROVINSI_NOT_FOUND: 'Province with ID {id} not found',
      KABUPATEN_NOT_FOUND: 'Regency/City with ID {id} not found',
      KECAMATAN_NOT_FOUND: 'District with ID {id} not found',
      KELURAHAN_NOT_FOUND: 'Village/Subdistrict with ID {id} not found',
      KABUPATEN_NOT_IN_PROVINSI: 'Regency/City {kabupaten_id} not found in Province {provinsi_id}',
      KECAMATAN_NOT_IN_KABUPATEN: 'District {kecamatan_id} not found in Regency/City {kabupaten_id}',
      KELURAHAN_NOT_IN_KECAMATAN: 'Village/Subdistrict {kelurahan_id} not found in District {kecamatan_id}',
      INVALID_PROVINSI_ID: 'Invalid Province ID format: {received} (must be 2 digits)',
      INVALID_KABUPATEN_ID: 'Invalid Regency/City ID format: {received} (must be 4 digits)',
      INVALID_KECAMATAN_ID: 'Invalid District ID format: {received} (must be 6 digits)',
      INVALID_KELURAHAN_ID: 'Invalid Village/Subdistrict ID format: {received} (must be 10 digits)',
      PROVINSI_REQUIRED: 'provinsi_id parameter is required to fetch Regency/City data',
      KABUPATEN_REQUIRED: 'kabupaten_id parameter is required to fetch District data',
      KECAMATAN_REQUIRED: 'kecamatan_id parameter is required to fetch Village/Subdistrict data',
      NO_CHILDREN_FOUND: 'No {child_level} found in {parent_level} {parent_id}',
      SEARCH_NO_RESULTS: 'No {level} found for search "{query}"',
      DOWNLOAD_NOT_AVAILABLE: 'Download format {format} not available',
      DATA_VERSION_MISMATCH: 'Data version mismatch: expected {expected}, got {received}',
    },
  };
  
  const messages = geoMessages[language];
  const template = messages[code];
  
  if (!template) {
    // Fallback to generic message
    return code;
  }
  
  return formatMessage(template, params);
}

// ============================================================
// Response Meta Localization
// ============================================================

/**
 * Build localized meta untuk response
 */
export function buildLocalizedMeta(
  baseMeta: Record<string, unknown>,
  language: SupportedLanguage = 'id'
): Record<string, unknown> {
  const levelNames = getAllGeoLevelNames(language);
  const levelNamesPlural = getAllGeoLevelNamesPlural(language);
  
  return {
    ...baseMeta,
    _localized: {
      levels: levelNames,
      levels_plural: levelNamesPlural,
      jenis: getAllJenisNames(language),
      messages: {
        no_data: translate('no_data', language),
        not_found: translate('not_found', language),
        error: translate('error', language),
        success: translate('success', language),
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
export function localizeSearchResult(
  entity: WilayahEntity,
  language: SupportedLanguage = 'id'
): {
  display_name: string;
  level_name: string;
  level_name_plural: string;
  jenis_name?: string;
  full_path?: string;
} {
  const result: any = {
    display_name: getEntityDisplayName(entity, language),
    level_name: getGeoLevelName(entity.level, language),
    level_name_plural: getGeoLevelNamePlural(entity.level, language),
  };
  
  if (entity.level === 'kabupaten' || entity.level === 'kelurahan') {
    result.jenis_name = getJenisName(entity.jenis as WilayahJenis, language);
  }
  
  return result;
}

// ============================================================
// Download File Localization
// ============================================================

/**
 * Get localized download file info
 */
export function getDownloadFileInfo(
  format: 'json' | 'csv' | 'ndjson',
  language: SupportedLanguage = 'id'
): {
  name: string;
  description: string;
  mime_type: string;
  extension: string;
} {
  const info: Record<SupportedLanguage, Record<string, any>> = {
    id: {
      json: {
        name: 'JSON (Minified)',
        description: 'Data lengkap dalam format JSON terkompresi',
        mime_type: 'application/json',
        extension: '.json',
      },
      csv: {
        name: 'CSV',
        description: 'Data dalam format CSV untuk spreadsheet',
        mime_type: 'text/csv',
        extension: '.csv',
      },
      ndjson: {
        name: 'NDJSON',
        description: 'Data dalam format Newline Delimited JSON untuk streaming',
        mime_type: 'application/x-ndjson',
        extension: '.ndjson',
      },
    },
    en: {
      json: {
        name: 'JSON (Minified)',
        description: 'Complete data in minified JSON format',
        mime_type: 'application/json',
        extension: '.json',
      },
      csv: {
        name: 'CSV',
        description: 'Data in CSV format for spreadsheets',
        mime_type: 'text/csv',
        extension: '.csv',
      },
      ndjson: {
        name: 'NDJSON',
        description: 'Data in Newline Delimited JSON format for streaming',
        mime_type: 'application/x-ndjson',
        extension: '.ndjson',
      },
    },
  };
  
  return info[language][format] || info.id[format];
}

// ============================================================
// Language Negotiation
// ============================================================

/**
 * Negotiate language dari request
 */
export function negotiateLanguage(
  acceptLanguage: string | undefined,
  queryLanguage: string | undefined,
  headerLanguage: string | undefined,
  supportedLanguages: SupportedLanguage[] = ['id', 'en'],
  defaultLanguage: SupportedLanguage = 'id'
): SupportedLanguage {
  // Priority: query param > header > accept-language > default
  
  // 1. Check query parameter
  if (queryLanguage && supportedLanguages.includes(queryLanguage as SupportedLanguage)) {
    return queryLanguage as SupportedLanguage;
  }
  
  // 2. Check custom header
  if (headerLanguage && supportedLanguages.includes(headerLanguage as SupportedLanguage)) {
    return headerLanguage as SupportedLanguage;
  }
  
  // 3. Check Accept-Language header
  if (acceptLanguage) {
    const detected = detectLanguage(acceptLanguage, supportedLanguages, defaultLanguage);
    if (supportedLanguages.includes(detected)) {
      return detected;
    }
  }
  
  return defaultLanguage;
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
} from './tenrusl-i18n.ts';