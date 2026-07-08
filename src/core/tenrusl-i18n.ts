/**
 * TenRusl API Wilayah Indonesia - Internationalization
 * 
 * I18n support untuk Bahasa Indonesia dan English.
 * 
 * @module tenrusl-i18n
 * @version 1.0.1
 */

import type { SupportedLanguage, TranslationKey, TranslationMap, LocalizedStrings } from './tenrusl-types.ts';

// ============================================================
// Translation Maps
// ============================================================

/**
 * Translations untuk Bahasa Indonesia
 */
export const TRANSLATIONS_ID: TranslationMap = {
  // Wilayah levels
  provinsi: 'Provinsi',
  kabupaten: 'Kabupaten/Kota',
  kecamatan: 'Kecamatan',
  kelurahan: 'Kelurahan/Desa',
  
  // English aliases
  provinces: 'Provinsi',
  regencies: 'Kabupaten/Kota',
  districts: 'Kecamatan',
  villages: 'Kelurahan/Desa',
  
  // Common terms
  search: 'Cari',
  download: 'Unduh',
  all: 'Semua',
  name: 'Nama',
  code: 'Kode',
  level: 'Level',
  type: 'Jenis',
  parent: 'Induk',
  children: 'Anak',
  postal_code: 'Kode Pos',
  
  // Actions
  list: 'Daftar',
  detail: 'Detail',
  not_found: 'Tidak ditemukan',
  error: 'Kesalahan',
  success: 'Berhasil',
  
  // Messages
  no_data: 'Tidak ada data',
  loading: 'Memuat...',
  please_wait: 'Mohon tunggu...',
  try_again: 'Coba lagi',
  
  // Errors
  invalid_id: 'ID tidak valid',
  missing_parameter: 'Parameter wajib tidak ditemukan',
  parent_not_found: 'Data induk tidak ditemukan',
  rate_limited: 'Terlalu banyak permintaan',
  internal_error: 'Kesalahan internal server',
};

/**
 * Translations untuk English
 */
export const TRANSLATIONS_EN: TranslationMap = {
  // Wilayah levels
  provinsi: 'Province',
  kabupaten: 'Regency/City',
  kecamatan: 'District',
  kelurahan: 'Village/Subdistrict',
  
  // English aliases
  provinces: 'Provinces',
  regencies: 'Regencies/Cities',
  districts: 'Districts',
  villages: 'Villages/Subdistricts',
  
  // Common terms
  search: 'Search',
  download: 'Download',
  all: 'All',
  name: 'Name',
  code: 'Code',
  level: 'Level',
  type: 'Type',
  parent: 'Parent',
  children: 'Children',
  postal_code: 'Postal Code',
  
  // Actions
  list: 'List',
  detail: 'Detail',
  not_found: 'Not found',
  error: 'Error',
  success: 'Success',
  
  // Messages
  no_data: 'No data available',
  loading: 'Loading...',
  please_wait: 'Please wait...',
  try_again: 'Try again',
  
  // Errors
  invalid_id: 'Invalid ID',
  missing_parameter: 'Required parameter missing',
  parent_not_found: 'Parent data not found',
  rate_limited: 'Too many requests',
  internal_error: 'Internal server error',
};

/**
 * All translations
 */
export const ALL_TRANSLATIONS: LocalizedStrings = {
  id: TRANSLATIONS_ID,
  en: TRANSLATIONS_EN,
};

// ============================================================
// Translation Functions
// ============================================================

/**
 * Translate key ke bahasa target
 */
export function translate(
  key: TranslationKey,
  language: SupportedLanguage = 'id'
): string {
  const translations = ALL_TRANSLATIONS[language];
  return translations[key] || key;
}

/**
 * Translate multiple keys
 */
export function translateMultiple(
  keys: TranslationKey[],
  language: SupportedLanguage = 'id'
): Record<TranslationKey, string> {
  const result: Record<string, string> = {};
  
  for (const key of keys) {
    result[key] = translate(key, language);
  }
  
  return result as Record<TranslationKey, string>;
}

/**
 * Get all translations untuk language
 */
export function getAllTranslations(language: SupportedLanguage): TranslationMap {
  return { ...ALL_TRANSLATIONS[language] };
}

// ============================================================
// Language Detection
// ============================================================

/**
 * Detect language dari Accept-Language header
 */
export function detectLanguage(
  acceptLanguage: string | undefined,
  supportedLanguages: SupportedLanguage[] = ['id', 'en'],
  defaultLanguage: SupportedLanguage = 'id'
): SupportedLanguage {
  if (!acceptLanguage) {
    return defaultLanguage;
  }
  
  // Parse Accept-Language header
  // Format: "en-US,en;q=0.9,id;q=0.8"
  const languages = acceptLanguage
    .split(',')
    .map(part => {
      const [lang, q] = part.trim().split(';');
      const quality = q ? parseFloat(q.split('=')[1]) : 1.0;
      return { lang: lang.trim().toLowerCase(), quality };
    })
    .sort((a, b) => b.quality - a.quality);
  
  // Find first supported language
  for (const { lang } of languages) {
    // Check exact match
    if (supportedLanguages.includes(lang as SupportedLanguage)) {
      return lang as SupportedLanguage;
    }
    
    // Check prefix match (e.g., en-US -> en)
    const prefix = lang.split('-')[0];
    if (supportedLanguages.includes(prefix as SupportedLanguage)) {
      return prefix as SupportedLanguage;
    }
  }
  
  return defaultLanguage;
}

/**
 * Get supported languages
 */
export function getSupportedLanguages(): SupportedLanguage[] {
  return ['id', 'en'];
}

// ============================================================
// Number Formatting
// ============================================================

/**
 * Format number sesuai locale
 */
export function formatNumber(
  num: number,
  language: SupportedLanguage = 'id'
): string {
  const locale = language === 'id' ? 'id-ID' : 'en-US';
  return new Intl.NumberFormat(locale).format(num);
}

/**
 * Format currency (IDR)
 */
export function formatCurrency(
  amount: number,
  language: SupportedLanguage = 'id'
): string {
  const locale = language === 'id' ? 'id-ID' : 'en-US';
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

// ============================================================
// Date Formatting
// ============================================================

/**
 * Format date sesuai locale
 */
export function formatDate(
  date: Date | string | number,
  language: SupportedLanguage = 'id',
  options: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }
): string {
  const locale = language === 'id' ? 'id-ID' : 'en-US';
  const dateObj = date instanceof Date ? date : new Date(date);
  return new Intl.DateTimeFormat(locale, options).format(dateObj);
}

/**
 * Format relative time (e.g., "2 hours ago")
 */
export function formatRelativeTime(
  date: Date | string | number,
  language: SupportedLanguage = 'id'
): string {
  const locale = language === 'id' ? 'id-ID' : 'en-US';
  const dateObj = date instanceof Date ? date : new Date(date);
  const now = new Date();
  const diffMs = now.getTime() - dateObj.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);
  
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  
  if (diffDay > 0) {
    return rtf.format(-diffDay, 'day');
  }
  if (diffHour > 0) {
    return rtf.format(-diffHour, 'hour');
  }
  if (diffMin > 0) {
    return rtf.format(-diffMin, 'minute');
  }
  return rtf.format(-diffSec, 'second');
}

// ============================================================
// Pluralization
// ============================================================

/**
 * Simple pluralization untuk Indonesian/English
 */
export function pluralize(
  count: number,
  singular: string,
  plural?: string,
  language: SupportedLanguage = 'id'
): string {
  if (count === 1) {
    return singular;
  }
  
  if (plural) {
    return plural;
  }
  
  // Default pluralization rules
  if (language === 'en') {
    // English: add 's' (simplified)
    return singular + 's';
  }
  
  // Indonesian: usually same word, but can add 'para' prefix for people
  return singular;
}

// ============================================================
// Message Templates
// ============================================================

/**
 * Message templates dengan placeholders
 */
export const MESSAGE_TEMPLATES = {
  id: {
    total_items: 'Total {count} {item}',
    showing_items: 'Menampilkan {start} - {end} dari {total} {item}',
    no_results: 'Tidak ditemukan {item} untuk "{query}"',
    search_results: 'Ditemukan {count} {item} untuk "{query}"',
    download_ready: 'File {format} siap diunduh ({size})',
    cache_hit: 'Data dari cache (umur: {age} detik)',
    cache_miss: 'Data dari sumber asli',
    rate_limit: 'Batas {limit} permintaan per {window} detik terlampaui',
    parent_required: '{child} memerlukan parameter {parent}',
    invalid_id_format: 'Format ID {level} tidak valid: {received}',
    id_not_found: '{level} dengan ID {id} tidak ditemukan',
  },
  en: {
    total_items: 'Total {count} {item}',
    showing_items: 'Showing {start} - {end} of {total} {item}',
    no_results: 'No {item} found for "{query}"',
    search_results: 'Found {count} {item} for "{query}"',
    download_ready: '{format} file ready for download ({size})',
    cache_hit: 'Data from cache (age: {age}s)',
    cache_miss: 'Data from source',
    rate_limit: 'Rate limit of {limit} requests per {window}s exceeded',
    parent_required: '{child} requires {parent} parameter',
    invalid_id_format: 'Invalid {level} ID format: {received}',
    id_not_found: '{level} with ID {id} not found',
  },
} as const;

/**
 * Format message template
 */
export function formatMessage(
  template: string,
  params: Record<string, string | number>
): string {
  return template.replace(/\{(\w+)\}/g, (match, key) => {
    return params[key]?.toString() || match;
  });
}

/**
 * Get localized message
 */
export function getLocalizedMessage(
  key: keyof typeof MESSAGE_TEMPLATES.id,
  params: Record<string, string | number>,
  language: SupportedLanguage = 'id'
): string {
  const templates = MESSAGE_TEMPLATES[language];
  const template = templates[key];
  
  if (!template) {
    return key;
  }
  
  return formatMessage(template, params);
}

// ============================================================
// Level Name Helpers
// ============================================================

/**
 * Get localized level name
 */
export function getLevelName(
  level: 'provinsi' | 'kabupaten' | 'kecamatan' | 'kelurahan',
  language: SupportedLanguage = 'id'
): string {
  return translate(level, language);
}

/**
 * Get localized level name (plural)
 */
export function getLevelNamePlural(
  level: 'provinsi' | 'kabupaten' | 'kecamatan' | 'kelurahan',
  language: SupportedLanguage = 'id'
): string {
  const pluralKey = level === 'provinsi' ? 'provinces' :
                    level === 'kabupaten' ? 'regencies' :
                    level === 'kecamatan' ? 'districts' : 'villages';
  return translate(pluralKey, language);
}

/**
 * Get all level names
 */
export function getAllLevelNames(language: SupportedLanguage = 'id'): Record<string, string> {
  return {
    provinsi: getLevelName('provinsi', language),
    kabupaten: getLevelName('kabupaten', language),
    kecamatan: getLevelName('kecamatan', language),
    kelurahan: getLevelName('kelurahan', language),
  };
}