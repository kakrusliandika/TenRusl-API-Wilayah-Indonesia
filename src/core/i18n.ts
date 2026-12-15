/**
 * TenRusl API Wilayah Indonesia - Internationalization
 * 
 * I18n support untuk Bahasa Indonesia, English, dan العربية.
 * 
 * @module tenrusl-i18n
 * @version 1.0.1
 */

import type { TenRuslSupportedLanguage, TenRuslTranslationKey, TenRuslTranslationMap, TenRuslLocalizedStrings } from './types.ts';

// ============================================================
// Translation Maps
// ============================================================

/**
 * Translations untuk Bahasa Indonesia
 */
export const TENRUSL_TRANSLATIONS_ID: TenRuslTranslationMap = {
  validation_error: "Parameter tidak valid",
  invalid_parameter: "Parameter tidak valid",
  method_not_allowed: "Metode tidak diizinkan",
  service_unavailable: "Layanan sementara tidak tersedia",
  payload_too_large: "Permintaan terlalu besar",
  regency: "Kabupaten",
  city: "Kota",
  urban_village: "Kelurahan",
  village: "Desa",
  retry_later: "Coba lagi nanti",
  parent_mismatch: "Relasi wilayah induk tidak sesuai",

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
export const TENRUSL_TRANSLATIONS_EN: TenRuslTranslationMap = {
  validation_error: "Invalid parameter",
  invalid_parameter: "Invalid parameter",
  method_not_allowed: "Method not allowed",
  service_unavailable: "Service temporarily unavailable",
  payload_too_large: "Request too large",
  regency: "Regency",
  city: "City",
  urban_village: "Urban Village",
  village: "Village",
  retry_later: "Try again later",
  parent_mismatch: "Parent region does not match",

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
export const TENRUSL_TRANSLATIONS_AR: TenRuslTranslationMap = {
  "validation_error": "معامل غير صالح",
  "invalid_parameter": "معامل غير صالح",
  "method_not_allowed": "الطريقة غير مسموح بها",
  "service_unavailable": "الخدمة غير متاحة مؤقتًا",
  "payload_too_large": "الطلب كبير جدًا",
  "regency": "مقاطعة إدارية",
  "city": "مدينة",
  "urban_village": "حي حضري",
  "village": "قرية",
  "retry_later": "حاول مرة أخرى لاحقًا",
  "parent_mismatch": "المنطقة الأم غير مطابقة",
  "provinsi": "محافظة",
  "kabupaten": "مقاطعة إدارية / مدينة",
  "kecamatan": "ناحية",
  "kelurahan": "قرية / حي حضري",
  "provinces": "المحافظات",
  "regencies": "المقاطعات الإدارية / المدن",
  "districts": "النواحي",
  "villages": "القرى / الأحياء الحضرية",
  "search": "بحث",
  "download": "تنزيل",
  "all": "الكل",
  "name": "الاسم",
  "code": "الرمز",
  "level": "المستوى",
  "type": "النوع",
  "parent": "المنطقة الأم",
  "children": "المناطق التابعة",
  "postal_code": "الرمز البريدي",
  "list": "قائمة",
  "detail": "التفاصيل",
  "not_found": "غير موجود",
  "error": "خطأ",
  "success": "نجاح",
  "no_data": "لا توجد بيانات",
  "loading": "جارٍ التحميل...",
  "please_wait": "يرجى الانتظار...",
  "try_again": "حاول مرة أخرى",
  "invalid_id": "معرّف غير صالح",
  "missing_parameter": "المعامل المطلوب مفقود",
  "parent_not_found": "بيانات المنطقة الأم غير موجودة",
  "rate_limited": "طلبات كثيرة جدًا",
  "internal_error": "خطأ داخلي في الخادم",
};

export const TENRUSL_ALL_TRANSLATIONS: TenRuslLocalizedStrings = Object.freeze({
  id: Object.freeze(TENRUSL_TRANSLATIONS_ID),
  en: Object.freeze(TENRUSL_TRANSLATIONS_EN),
  ar: Object.freeze(TENRUSL_TRANSLATIONS_AR),
});

// ============================================================
// Translation Functions
// ============================================================

/**
 * Translate key ke bahasa target
 */
export function tenruslTranslate(
  tenruslKey: TenRuslTranslationKey,
  tenruslLanguage: TenRuslSupportedLanguage = 'id'
): string {
  const tenruslTranslations = Object.hasOwn(TENRUSL_ALL_TRANSLATIONS, tenruslLanguage) ? TENRUSL_ALL_TRANSLATIONS[tenruslLanguage] : TENRUSL_ALL_TRANSLATIONS.id;
  return Object.hasOwn(tenruslTranslations, tenruslKey) ? tenruslTranslations[tenruslKey] : String(tenruslKey);
}

/**
 * Translate multiple keys
 */
export function tenruslTranslateMultiple(
  tenruslKeys: TenRuslTranslationKey[],
  tenruslLanguage: TenRuslSupportedLanguage = 'id'
): Record<TenRuslTranslationKey, string> {
  const tenruslResult: Record<string, string> = Object.create(null);

  for (const tenruslKey of tenruslKeys) {
    tenruslResult[tenruslKey] = tenruslTranslate(tenruslKey, tenruslLanguage);
  }

  return tenruslResult as Record<TenRuslTranslationKey, string>;
}

/**
 * Get all translations untuk language
 */
export function tenruslGetAllTranslations(tenruslLanguage: TenRuslSupportedLanguage): TenRuslTranslationMap {
  return { ...(Object.hasOwn(TENRUSL_ALL_TRANSLATIONS, tenruslLanguage) ? TENRUSL_ALL_TRANSLATIONS[tenruslLanguage] : TENRUSL_ALL_TRANSLATIONS.id) };
}

// ============================================================
// Language Detection
// ============================================================

/**
 * Detect language dari Accept-Language header
 */
export function tenruslDetectLanguage(
  tenruslAcceptLanguage: string | undefined,
  tenruslSupportedLanguages: TenRuslSupportedLanguage[] = ['id', 'en', 'ar'],
  tenruslDefaultLanguage: TenRuslSupportedLanguage = 'id'
): TenRuslSupportedLanguage {
  const tenruslFallback = tenruslSupportedLanguages.includes(tenruslDefaultLanguage) ? tenruslDefaultLanguage : tenruslSupportedLanguages[0] ?? 'id';
  if (!tenruslAcceptLanguage || tenruslAcceptLanguage.length > 8192) return tenruslFallback;
  const tenruslRanges = tenruslAcceptLanguage.split(',').map((tenruslPart, tenruslIndex) => {
    const tenruslMatch = /^\s*(\*|[a-z]{1,8}(?:-[a-z0-9]{1,8})*)\s*(?:;\s*q\s*=\s*(0(?:\.\d{0,3})?|1(?:\.0{0,3})?))?\s*$/i.exec(tenruslPart);
    return tenruslMatch ? { tag: tenruslMatch[1].toLowerCase(), q: Number(tenruslMatch[2] ?? 1), index: tenruslIndex } : null;
  }).filter(tenruslPart => tenruslPart !== null);
  const tenruslCandidates = tenruslSupportedLanguages.map(tenruslLanguage => {
    const tenruslExact = tenruslRanges.filter(tenruslRange => tenruslRange.tag === tenruslLanguage);
    const tenruslRegional = tenruslRanges.filter(tenruslRange => tenruslRange.tag.startsWith(`${tenruslLanguage}-`));
    const tenruslMatches = tenruslExact.length ? tenruslExact : tenruslRegional.length ? tenruslRegional : tenruslRanges.filter(tenruslRange => tenruslRange.tag === '*');
    const tenruslBest = tenruslMatches.sort((tenruslA, tenruslB) => tenruslB.q - tenruslA.q || tenruslA.index - tenruslB.index)[0];
    return { language: tenruslLanguage, q: tenruslBest?.q ?? -1, index: tenruslBest?.index ?? Infinity };
  }).filter(tenruslCandidate => tenruslCandidate.q > 0).sort((tenruslA, tenruslB) => tenruslB.q - tenruslA.q || tenruslA.index - tenruslB.index || Number(tenruslB.language === tenruslFallback) - Number(tenruslA.language === tenruslFallback));
  // If none match, serve a documented fallback rather than claim a negotiated match.
  return tenruslCandidates[0]?.language ?? tenruslFallback;
}

/**
 * Get supported languages
 */
export function tenruslGetSupportedLanguages(): TenRuslSupportedLanguage[] {
  return ['id', 'en', 'ar'];
}

// ============================================================
// Number Formatting
// ============================================================

/**
 * Format number sesuai locale
 */
export function tenruslLocaleFor(language: TenRuslSupportedLanguage): string { return language === 'ar' ? 'ar' : language === 'en' ? 'en-US' : 'id-ID'; }
export function tenruslDirection(language: TenRuslSupportedLanguage): 'ltr' | 'rtl' { return language === 'ar' ? 'rtl' : 'ltr'; }
/** Arabic cardinal categories require explicit forms rather than an English suffix. */
export function tenruslSelectPlural(count: number, forms: Partial<Record<Intl.LDMLPluralRule, string>> & { other: string }, language: TenRuslSupportedLanguage = 'id'): string {
  return forms[new Intl.PluralRules(tenruslLocaleFor(language)).select(count)] ?? forms.other;
}
export function tenruslFormatNumber(
  tenruslNum: number,
  tenruslLanguage: TenRuslSupportedLanguage = 'id'
): string {
  const tenruslLocale = tenruslLocaleFor(tenruslLanguage);
  return new Intl.NumberFormat(tenruslLocale).format(tenruslNum);
}

/**
 * Format currency (IDR)
 */
export function tenruslFormatCurrency(
  tenruslAmount: number,
  tenruslLanguage: TenRuslSupportedLanguage = 'id'
): string {
  const tenruslLocale = tenruslLocaleFor(tenruslLanguage);
  return new Intl.NumberFormat(tenruslLocale, {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(tenruslAmount);
}

// ============================================================
// Date Formatting
// ============================================================

/**
 * Format date sesuai locale
 */
export function tenruslFormatDate(
  tenruslDate: Date | string | number,
  tenruslLanguage: TenRuslSupportedLanguage = 'id',
  tenruslOptions: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }
): string {
  const tenruslLocale = tenruslLocaleFor(tenruslLanguage);
  const tenruslDateObj = tenruslDate instanceof Date ? tenruslDate : new Date(tenruslDate);
  return new Intl.DateTimeFormat(tenruslLocale, tenruslOptions).format(tenruslDateObj);
}

/**
 * Format relative time (e.g., "2 hours ago")
 */
export function tenruslFormatRelativeTime(
  tenruslDate: Date | string | number,
  tenruslLanguage: TenRuslSupportedLanguage = 'id'
): string {
  const tenruslLocale = tenruslLocaleFor(tenruslLanguage);
  const tenruslDateObj = tenruslDate instanceof Date ? tenruslDate : new Date(tenruslDate);
  const tenruslSeconds = (tenruslDateObj.getTime() - Date.now()) / 1000;
  const tenruslRtf = new Intl.RelativeTimeFormat(tenruslLocale, { numeric: 'auto' });
  const tenruslUnits = [[86400, 'day'], [3600, 'hour'], [60, 'minute'], [1, 'second']] as const;
  for (const [tenruslSize, tenruslUnit] of tenruslUnits) {
    if (Math.abs(tenruslSeconds) >= tenruslSize || tenruslUnit === 'second') return tenruslRtf.format(Math.trunc(tenruslSeconds / tenruslSize), tenruslUnit);
  }
  return tenruslRtf.format(0, 'second');
}

// ============================================================
// Pluralization
// ============================================================

/**
 * Simple pluralization untuk Indonesian/English
 */
export function tenruslPluralize(
  tenruslCount: number,
  tenruslSingular: string,
  tenruslPlural?: string,
  tenruslLanguage: TenRuslSupportedLanguage = 'id'
): string {
  if (new Intl.PluralRules(tenruslLocaleFor(tenruslLanguage)).select(tenruslCount) === 'one' || tenruslCount === 1) {
    return tenruslSingular;
  }

  if (tenruslPlural) {
    return tenruslPlural;
  }

  // Default pluralization rules
  if (tenruslLanguage === 'en') {
    // English: add 's' (simplified)
    return tenruslSingular + 's';
  }

  // Indonesian: usually same word, but can add 'para' prefix for people
  return tenruslSingular;
}

// ============================================================
// Message Templates
// ============================================================

/**
 * Message templates dengan placeholders
 */
export const TENRUSL_MESSAGE_TEMPLATES = {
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
  ar: {
    "total_items": "إجمالي {count} {item}",
    "showing_items": "عرض {start} - {end} من {total} {item}",
    "no_results": "لم يتم العثور على {item} للبحث «{query}»",
    "search_results": "تم العثور على {count} {item} للبحث «{query}»",
    "download_ready": "ملف {format} جاهز للتنزيل ({size})",
    "cache_hit": "بيانات من ذاكرة التخزين المؤقت (العمر: {age} ثانية)",
    "cache_miss": "بيانات من المصدر",
    "rate_limit": "تم تجاوز حد {limit} طلبًا لكل {window} ثانية",
    "parent_required": "يتطلب {child} المعامل {parent}",
    "invalid_id_format": "تنسيق معرّف {level} غير صالح: {received}",
    "id_not_found": "لم يتم العثور على {level} بالمعرّف {id}",
  },
} as const;

/**
 * Format message template
 */
export function tenruslFormatMessage(
  tenruslTemplate: string,
  tenruslParams: Record<string, string | number>
): string {
  return tenruslTemplate.replace(/\{(\w+)\}/g, (tenruslMatch, tenruslKey) => {
    return Object.hasOwn(tenruslParams, tenruslKey) ? String(tenruslParams[tenruslKey]) : tenruslMatch;
  });
}

/**
 * Get localized message
 */
export function tenruslGetLocalizedMessage(
  tenruslKey: keyof typeof TENRUSL_MESSAGE_TEMPLATES.id,
  tenruslParams: Record<string, string | number>,
  tenruslLanguage: TenRuslSupportedLanguage = 'id'
): string {
  const tenruslTemplates = (Object.hasOwn(TENRUSL_MESSAGE_TEMPLATES, tenruslLanguage) ? TENRUSL_MESSAGE_TEMPLATES[tenruslLanguage] : TENRUSL_MESSAGE_TEMPLATES.id);
  const tenruslTemplate = Object.hasOwn(tenruslTemplates, tenruslKey) ? tenruslTemplates[tenruslKey] : undefined;

  if (!tenruslTemplate) {
    return tenruslKey;
  }

  return tenruslFormatMessage(tenruslTemplate, tenruslParams);
}

// ============================================================
// Level Name Helpers
// ============================================================

/**
 * Get localized level name
 */
export function tenruslGetLevelName(
  tenruslLevel: 'provinsi' | 'kabupaten' | 'kecamatan' | 'kelurahan',
  tenruslLanguage: TenRuslSupportedLanguage = 'id'
): string {
  return tenruslTranslate(tenruslLevel, tenruslLanguage);
}

/**
 * Get localized level name (plural)
 */
export function tenruslGetLevelNamePlural(
  tenruslLevel: 'provinsi' | 'kabupaten' | 'kecamatan' | 'kelurahan',
  tenruslLanguage: TenRuslSupportedLanguage = 'id'
): string {
  const tenruslPluralKey = tenruslLevel === 'provinsi' ? 'provinces' :
    tenruslLevel === 'kabupaten' ? 'regencies' :
      tenruslLevel === 'kecamatan' ? 'districts' : 'villages';
  return tenruslTranslate(tenruslPluralKey, tenruslLanguage);
}

/**
 * Get all level names
 */
export function tenruslGetAllLevelNames(tenruslLanguage: TenRuslSupportedLanguage = 'id'): Record<string, string> {
  return {
    provinsi: tenruslGetLevelName('provinsi', tenruslLanguage),
    kabupaten: tenruslGetLevelName('kabupaten', tenruslLanguage),
    kecamatan: tenruslGetLevelName('kecamatan', tenruslLanguage),
    kelurahan: tenruslGetLevelName('kelurahan', tenruslLanguage),
  };
}
/** Explicit locale > saved/browser preference > Accept-Language > fallback. */
export function tenruslNegotiateLanguage(tenruslAcceptLanguage: string | undefined, tenruslQueryLanguage: string | undefined, tenruslPreferredLanguage: string | undefined, tenruslSupportedLanguages: TenRuslSupportedLanguage[] = ['id', 'en', 'ar'], tenruslDefaultLanguage: TenRuslSupportedLanguage = 'id'): TenRuslSupportedLanguage {
  for (const tenruslValue of [tenruslQueryLanguage, tenruslPreferredLanguage]) {
    const tag = tenruslValue?.trim().toLowerCase();
    const tenruslLocale = tag && /^[a-z]{2}(?:-[a-z0-9]{1,8})*$/.test(tag) ? tag.split('-')[0] as TenRuslSupportedLanguage : undefined;
    if (tenruslLocale && tenruslSupportedLanguages.includes(tenruslLocale)) return tenruslLocale;
  }
  return tenruslDetectLanguage(tenruslAcceptLanguage, tenruslSupportedLanguages, tenruslDefaultLanguage);
}

const TENRUSL_GEO_MESSAGES = {
  id: {
    PROVINSI_NOT_FOUND: 'Provinsi dengan ID {id} tidak ditemukan',
    KABUPATEN_NOT_FOUND: 'Kabupaten/Kota dengan ID {id} tidak ditemukan',
    KECAMATAN_NOT_FOUND: 'Kecamatan dengan ID {id} tidak ditemukan',
    KELURAHAN_NOT_FOUND: 'Kelurahan/Desa dengan ID {id} tidak ditemukan',
    KABUPATEN_NOT_IN_PROVINSI: 'Kabupaten/Kota {kabupaten_id} tidak berada di Provinsi {provinsi_id}',
    KECAMATAN_NOT_IN_KABUPATEN: 'Kecamatan {kecamatan_id} tidak berada di Kabupaten/Kota {kabupaten_id}',
    KELURAHAN_NOT_IN_KECAMATAN: 'Kelurahan/Desa {kelurahan_id} tidak berada di Kecamatan {kecamatan_id}',
    INVALID_PROVINSI_ID: 'Format ID Provinsi tidak valid: {received} (harus 4 digit angka)',
    INVALID_KABUPATEN_ID: 'Format ID Kabupaten/Kota tidak valid: {received} (harus 8 digit angka)',
    INVALID_KECAMATAN_ID: 'Format ID Kecamatan tidak valid: {received} (harus 12 digit angka)',
    INVALID_KELURAHAN_ID: 'Format ID Kelurahan/Desa tidak valid: {received} (harus 16 digit angka)',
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
    INVALID_PROVINSI_ID: 'Invalid Province ID format: {received} (must be 4 digits)',
    INVALID_KABUPATEN_ID: 'Invalid Regency/City ID format: {received} (must be 8 digits)',
    INVALID_KECAMATAN_ID: 'Invalid District ID format: {received} (must be 12 digits)',
    INVALID_KELURAHAN_ID: 'Invalid Village/Subdistrict ID format: {received} (must be 16 digits)',
    PROVINSI_REQUIRED: 'provinsi_id parameter is required to fetch Regency/City data',
    KABUPATEN_REQUIRED: 'kabupaten_id parameter is required to fetch District data',
    KECAMATAN_REQUIRED: 'kecamatan_id parameter is required to fetch Village/Subdistrict data',
    NO_CHILDREN_FOUND: 'No {child_level} found in {parent_level} {parent_id}',
    SEARCH_NO_RESULTS: 'No {level} found for search "{query}"',
    DOWNLOAD_NOT_AVAILABLE: 'Download format {format} not available',
    DATA_VERSION_MISMATCH: 'Data version mismatch: expected {expected}, got {received}',
  },
  ar: {
    "PROVINSI_NOT_FOUND": "المحافظة ذات المعرّف {id} غير موجودة",
    "KABUPATEN_NOT_FOUND": "المقاطعة الإدارية أو المدينة ذات المعرّف {id} غير موجودة",
    "KECAMATAN_NOT_FOUND": "الناحية ذات المعرّف {id} غير موجودة",
    "KELURAHAN_NOT_FOUND": "القرية أو الحي الحضري ذو المعرّف {id} غير موجود",
    "KABUPATEN_NOT_IN_PROVINSI": "المقاطعة الإدارية أو المدينة {kabupaten_id} غير تابعة للمحافظة {provinsi_id}",
    "KECAMATAN_NOT_IN_KABUPATEN": "الناحية {kecamatan_id} غير تابعة للمقاطعة الإدارية أو المدينة {kabupaten_id}",
    "KELURAHAN_NOT_IN_KECAMATAN": "القرية أو الحي الحضري {kelurahan_id} غير تابع للناحية {kecamatan_id}",
    "INVALID_PROVINSI_ID": "تنسيق معرّف المحافظة غير صالح: {received} (يجب أن يكون 4 أرقام)",
    "INVALID_KABUPATEN_ID": "تنسيق معرّف المقاطعة الإدارية أو المدينة غير صالح: {received} (يجب أن يكون 8 أرقام)",
    "INVALID_KECAMATAN_ID": "تنسيق معرّف الناحية غير صالح: {received} (يجب أن يكون 12 رقمًا)",
    "INVALID_KELURAHAN_ID": "تنسيق معرّف القرية أو الحي غير صالح: {received} (يجب أن يكون 16 رقمًا)",
    "PROVINSI_REQUIRED": "المعامل provinsi_id مطلوب لجلب بيانات المقاطعات الإدارية والمدن",
    "KABUPATEN_REQUIRED": "المعامل kabupaten_id مطلوب لجلب بيانات النواحي",
    "KECAMATAN_REQUIRED": "المعامل kecamatan_id مطلوب لجلب بيانات القرى والأحياء الحضرية",
    "NO_CHILDREN_FOUND": "لا يوجد {child_level} في {parent_level} {parent_id}",
    "SEARCH_NO_RESULTS": "لم يتم العثور على {level} للبحث «{query}»",
    "DOWNLOAD_NOT_AVAILABLE": "صيغة التنزيل {format} غير متاحة",
    "DATA_VERSION_MISMATCH": "إصدار البيانات غير مطابق: المتوقع {expected}، المستلم {received}",
  },
} as const;
export function tenruslTranslateGeoError(tenruslCode: string, tenruslParams: Record<string, string | number> = {}, tenruslLanguage: TenRuslSupportedLanguage = 'id'): string {
  const tenruslMessages: Readonly<Record<string, string>> = (Object.hasOwn(TENRUSL_GEO_MESSAGES, tenruslLanguage) ? TENRUSL_GEO_MESSAGES[tenruslLanguage] : TENRUSL_GEO_MESSAGES.id);
  if (!Object.hasOwn(tenruslMessages, tenruslCode) || tenruslCode === 'DATA_VERSION_MISMATCH') return tenruslTranslate('internal_error', tenruslLanguage);
  const tenruslSafeParams: Record<string, string | number> = Object.create(null);
  for (const [tenruslKey, tenruslValue] of Object.entries(tenruslParams)) {
    if (typeof tenruslValue === 'number' && Number.isSafeInteger(tenruslValue)) tenruslSafeParams[tenruslKey] = tenruslValue;
    else if (typeof tenruslValue === 'string' && /^[\p{L}\p{N} .,_-]{1,100}$/u.test(tenruslValue) && !tenruslValue.includes('..') && !['received', 'expected', 'query'].includes(tenruslKey)) tenruslSafeParams[tenruslKey] = tenruslValue;
  }
  return tenruslFormatMessage(tenruslMessages[tenruslCode], tenruslSafeParams).replace(/\{\w+\}/g, '—');
}

const TENRUSL_UI_ID = {
  "verification_pending": "Menunggu tinjauan resmi",
  "verification_approved": "Paritas administratif ditinjau; bukan verifikasi semua field",
  "excel_secure_context": "Gunakan HTTPS atau localhost untuk verifikasi SHA-256.",
  "excel_stale_release": "Release berubah. Muat ulang data Excel sebelum mengunduh.",
  "excel_invalid_data": "Data atau metadata release tidak valid. Muat ulang atau coba lagi nanti.",
  "excel_incomplete": "Transfer CSV tidak lengkap. Muat ulang data Excel.",
  "excel_integrity": "Integritas CSV tidak dapat dibuktikan. Unduhan dibatalkan.",
  "excel_limit": "Data melebihi batas ekspor Excel.",
  "hero_tag": "⚡ Edge-Native Zero-Database API",
  "hero_h1_1": "Data Wilayah Indonesia",
  "hero_h1_2": "Akses Data Wilayah",
  "hero_p": "API publik data administratif Indonesia berbasis JSON berversi.",
  "btn_explore": "🚀 Coba API Interaktif",
  "btn_json": "📄 Data Provinsi (JSON)",
  "stat_prov": "Provinsi Lengkap",
  "stat_kab": "Kabupaten / Kota",
  "stat_kec": "Kecamatan",
  "stat_kel": "Kelurahan / Desa",
  "exp_title": "Region Explorer",
  "exp_desc": "Pilih hierarki wilayah secara dinamis untuk menguji endpoint dan respon JSON langsung dari server.",
  "lbl_prov": "1. Provinsi",
  "lbl_kab": "2. Kabupaten / Kota",
  "lbl_kec": "3. Kecamatan",
  "lbl_kel": "4. Kelurahan / Desa",
  "opt_load": "Memuat Provinsi...",
  "opt_pick_prov": "— Pilih Provinsi Dahulu —",
  "opt_pick_kab": "— Pilih Kabupaten Dahulu —",
  "opt_pick_kec": "— Pilih Kecamatan Dahulu —",
  "ph_search": "Cari nama daerah langsung (cth: Gambir, Bandung, Menteng)...",
  "btn_copy": "Salin JSON",
  "feat_1_t": "Zero Runtime Dependency",
  "feat_1_d": "Core menggunakan TypeScript dan API standar.",
  "feat_2_t": "Keamanan API",
  "feat_2_d": "Kebijakan validasi, CORS dan pembatasan permintaan bergantung pada konfigurasi deployment.",
  "feat_3_t": "Multi-Runtime Multi-Adapter",
  "feat_3_d": "Adapter runtime tersedia; dukungan production bergantung pada verifikasi masing-masing platform.",
  "feat_4_t": "High-Performance LRU Cache",
  "feat_4_d": "Cache dan ETag membantu mengurangi transfer berulang jika diaktifkan.",
  "feat_5_t": "Multilingual (ID / EN / AR)",
  "feat_5_d": "Antarmuka Indonesia, Inggris dan Arab; nama resmi wilayah dipertahankan.",
  "feat_6_t": "Static JSON Sharding",
  "feat_6_d": "Data JSON dikelompokkan menurut ID induk.",
  "toast_copied": "Tersalin ke clipboard!",
  "load_1": "Inisialisasi sistem...",
  "load_2": "Menyiapkan aplikasi...",
  "load_3": "Memuat data...",
  "load_4": "Sistem siap!",
  "theme_system": "Sistem",
  "theme_dark": "Gelap",
  "theme_light": "Terang",
  "copy_error": "Gagal menyalin",
  "search_empty": "Tidak ada hasil",
  "request_error": "Permintaan gagal",
  "documentation": "Dokumentasi API",
  "language_label": "Bahasa",
  "theme_label": "Tema",
  "statistics": "Statistik dataset",
  "select_region": "— Pilih wilayah —",
  "search_hint": "Minimal 2 karakter. Maksimal 20 hasil. Pilih cakupan provinsi untuk pencarian yang lebih terarah. Kata pendek nasional bisa lebih lambat.",
  "search_scope": "Cakupan pencarian",
  "search_scope_all": "Seluruh Indonesia",
  "search_scope_province": "Provinsi terpilih",
  "search_scope_required": "Pilih provinsi pada penjelajah terlebih dahulu.",
  "search_busy": "Pencarian sementara sibuk atau gagal. Coba lagi atau persempit cakupan.",
  "search_retry": "Ulangi pencarian",
  "download_integrity_note": "API memeriksa SHA-256 sebelum transfer dan memverifikasi blok selama transfer. Simpan hanya unduhan yang selesai; bandingkan SHA-256 file dengan katalog checksum release tepercaya. Health adalah pemeriksaan kesiapan sampel, bukan audit seluruh data.",
  "search_results": "Hasil pencarian",
  "json_response": "Respons JSON",
  "manual_copy": "Clipboard tidak tersedia. Salin teks yang dipilih secara manual (Ctrl+C / Cmd+C atau menu perangkat).",
  "features": "Fitur",
  "api_note": "API membutuhkan adapter aktif pada origin yang sama. Hosting statis saja tidak menjalankan router, pencarian atau ekspor API.",
  "data_note": "Statistik berasal dari metadata API saat ini, bukan bukti kesesuaian dengan sumber pemerintah.",
  "alias_note": "Alias EN: provinces, regencies, districts, villages. Parameter lang=id, lang=en atau lang=ar mengatur bahasa respons. Nama wilayah tidak diterjemahkan.",
  "skip": "Lewati ke konten",
  "menu": "Menu",
  "toc": "Pada halaman ini",
  "home": "Beranda",
  "docs": "Dokumentasi",
  "playground": "Playground",
  "downloads": "Unduhan",
  "getting_started": "Memulai",
  "api_reference": "Referensi API",
  "developers": "Developer",
  "docs_search": "Cari dokumentasi",
  "examples": "Contoh",
  "parameters": "Parameter",
  "required": "Wajib",
  "optional": "Opsional",
  "type": "Tipe",
  "http_status": "Status HTTP",
  "run": "Jalankan",
  "cancel": "Batalkan",
  "copy": "Salin",
  "loading": "Memuat…",
  "not_available": "Belum tersedia",
  "select_endpoint": "Pilih endpoint",
  "request_builder": "Penyusun request",
  "result": "Hasil",
  "request_url": "URL request",
  "search": "Cari",
  "search_label": "Nama atau kode wilayah",
  "download": "Unduh",
  "version": "Versi data",
  "bytes": "Byte",
  "checksum": "Checksum (SHA-256)",
  "data_status": "Status verifikasi resmi",
  "coverage": "Coverage aktif",
  "empty": "Tidak ada data",
  "cancelled": "Permintaan dibatalkan",
  "timeout": "Waktu permintaan habis",
  "response_too_large": "Respons terlalu besar; gunakan unduhan.",
  "openapi_spec": "Spesifikasi OpenAPI (source)",
  "api_status_note": "Ekstensi memerlukan release terpin; lihat status aktif.",
  "no_js": "Aktifkan JavaScript untuk memilih bahasa, tema dan mencoba API. Dokumentasi Indonesia tetap tersedia.",
  "download_digest_note": "SHA-256 hex dari Repr-Digest (HEAD), bukan approval independen.",
  "download_pin_status": "Status pin runtime",
  "download_pin_configured": "Pin runtime tersedia; approval independen tidak ditampilkan.",
  "download_pin_unknown": "Pin runtime tidak tersedia atau tidak dapat diverifikasi.",
  "download_json_desc": "Integrasi aplikasi dan pertukaran data",
  "excel_title": "Excel (.xlsx) per wilayah",
  "excel_desc": "Muat CSV release aktif, pilih cakupan bertingkat dan jenis data. Semua kode disimpan sebagai teks. File Excel dibuat di browser setelah verifikasi integritas CSV; bukan bukti persetujuan resmi.",
  "excel_load": "Muat data Excel",
  "excel_save": "Unduh Excel (.xlsx)",
  "excel_all": "Semua level (sheet terpisah)",
  "excel_level": "Jenis data",
  "excel_scope": "Cakupan: kosong berarti seluruh Indonesia",
  "excel_loading": "Memuat dan memverifikasi CSV release…",
  "excel_ready": "Data siap",
  "excel_building": "Membuat workbook Excel…",
  "excel_saved": "Unduhan Excel dimulai",
  "excel_error": "Ekspor Excel gagal",
  "download_csv_desc": "Spreadsheet dan analisis tabular",
  "download_ndjson_desc": "Pemrosesan streaming per baris",
  "download_digest_pending": "Belum diperiksa",
  "download_digest_invalid": "Digest atau versi respons tidak cocok; periksa ulang metadata.",
  "download_copy_digest": "Salin SHA-256",
  "download_refresh": "Muat ulang metadata",
  "download_ready": "Metadata format tersedia. Verifikasi file setelah unduh.",
  "download_missing": "Metadata sebagian format tidak tersedia.",
  "quality_sources": "Provenance release aktif",
  "quality_raw": "Laporan coverage JSON",
  "changelog_source": "Buka CHANGELOG.md di repository",
  "back_home": "Kembali ke beranda",
  "status_check": "Periksa status",
  "theme_current": "Tema aktif",
  "locale_current": "Bahasa aktif",
  "reset_request": "Reset",
  "primary_nav": "Navigasi utama",
  "footer_nav": "Navigasi footer",
  "docs_nav": "Navigasi dokumentasi",
  "toc_nav": "Daftar isi",
  "docs_menu": "Menu dokumentasi",
  "pg_search_title": "Pencarian wilayah",
  "pg_search_scope": "Cakupan provinsi",
  "pg_search_all": "Seluruh Indonesia",
  "pg_search_hint": "Maksimal 20 hasil per request. Pilih hasil untuk melihat detail.",
  "pg_preview": "Preview URL",
  "pg_response_source": "Operasi",
  "pg_cancel_all": "Batalkan semua request aktif",
  "pg_copy_url": "Salin URL request",
  "pg_retry_regions": "Muat ulang provinsi",
  "pg_idle": "Belum ada respons",
  "pg_request_hint": "GET dari OpenAPI; bahasa mengikuti menu global.",
  "pg_search_limit": "Maksimal 100 karakter pencarian."
} as const;
type TenRuslUiBaseKey = keyof typeof TENRUSL_UI_ID;
type TenRuslRegionUiKey = `region_${'kabupaten' | 'kota' | 'kabupaten_administrasi' | 'kota_administrasi'}`;
export type TenRuslUiKey = TenRuslUiBaseKey | TenRuslRegionUiKey;
const TENRUSL_UI_EN: Record<TenRuslUiBaseKey, string> = {
  "verification_pending": "Official review pending",
  "verification_approved": "Administrative parity reviewed; not all fields verified",
  "excel_secure_context": "Use HTTPS or localhost for SHA-256 verification.",
  "excel_stale_release": "Release changed. Reload Excel data before downloading.",
  "excel_invalid_data": "Invalid release data or metadata. Reload or try again later.",
  "excel_incomplete": "CSV transfer incomplete. Reload Excel data.",
  "excel_integrity": "CSV integrity could not be established. Download cancelled.",
  "excel_limit": "Data exceeds the Excel export limit.",
  "hero_tag": "⚡ Edge-Native Zero-Database API",
  "hero_h1_1": "Indonesia Regional Data",
  "hero_h1_2": "Explore Regional Data",
  "hero_p": "Public Indonesian administrative data API backed by versioned JSON.",
  "btn_explore": "🚀 Try Interactive API",
  "btn_json": "📄 Provinces Data (JSON)",
  "stat_prov": "Complete Provinces",
  "stat_kab": "Regencies / Cities",
  "stat_kec": "Districts",
  "stat_kel": "Villages",
  "exp_title": "Region Explorer",
  "exp_desc": "Dynamically select region hierarchies to inspect live endpoints and JSON responses from the server.",
  "lbl_prov": "1. Province",
  "lbl_kab": "2. Regency / City",
  "lbl_kec": "3. District",
  "lbl_kel": "4. Village",
  "opt_load": "Loading Provinces...",
  "opt_pick_prov": "— Select Province First —",
  "opt_pick_kab": "— Select Regency First —",
  "opt_pick_kec": "— Select District First —",
  "ph_search": "Quick search regions (e.g., Gambir, Bandung, Menteng)...",
  "btn_copy": "Copy JSON",
  "feat_1_t": "Zero Runtime Dependency",
  "feat_1_d": "The core uses TypeScript and standard APIs.",
  "feat_2_t": "API Security",
  "feat_2_d": "Validation, CORS and rate limiting depend on deployment configuration.",
  "feat_3_t": "Multi-Runtime Multi-Adapter",
  "feat_3_d": "Runtime adapters are available; production support depends on platform verification.",
  "feat_4_t": "High-Performance LRU Cache",
  "feat_4_d": "Cache and ETags reduce repeated transfers when enabled.",
  "feat_5_t": "Multilingual (ID / EN / AR)",
  "feat_5_d": "Indonesian, English and Arabic interface; official region names remain unchanged.",
  "feat_6_t": "Static JSON Sharding",
  "feat_6_d": "JSON data is grouped by parent ID.",
  "toast_copied": "Copied to clipboard!",
  "load_1": "Initializing system...",
  "load_2": "Preparing application...",
  "load_3": "Loading data...",
  "load_4": "System ready!",
  "theme_system": "System",
  "theme_dark": "Dark",
  "theme_light": "Light",
  "copy_error": "Copy failed",
  "search_empty": "No results",
  "request_error": "Request failed",
  "documentation": "API documentation",
  "language_label": "Language",
  "theme_label": "Theme",
  "statistics": "Dataset statistics",
  "select_region": "— Select region —",
  "search_hint": "At least 2 characters. Up to 20 results. Select a province scope for more focused results. Short nationwide searches may be slower.",
  "search_scope": "Search scope",
  "search_scope_all": "All Indonesia",
  "search_scope_province": "Selected province",
  "search_scope_required": "Select a province in the explorer first.",
  "search_busy": "Search is temporarily busy or failed. Retry or narrow the scope.",
  "search_retry": "Retry search",
  "download_integrity_note": "The API checks SHA-256 before transfer and verifies blocks during transfer. Keep only completed downloads; compare the file SHA-256 with the trusted release checksum catalog. Health is sampled readiness, not a whole-dataset audit.",
  "search_results": "Search results",
  "json_response": "JSON response",
  "manual_copy": "Clipboard unavailable. Copy the selected text manually (Ctrl+C / Cmd+C or the device menu).",
  "features": "Features",
  "api_note": "The API requires an active adapter on the same origin. Static-only hosting does not run the router, search, or API exports.",
  "data_note": "Statistics come from current API metadata, not proof of alignment with government sources.",
  "alias_note": "English aliases: provinces, regencies, districts, villages. Use lang=id, lang=en or lang=ar for response language. Region names are not translated.",
  "skip": "Skip to content",
  "menu": "Menu",
  "toc": "On this page",
  "home": "Home",
  "docs": "Documentation",
  "playground": "Playground",
  "downloads": "Downloads",
  "getting_started": "Getting started",
  "api_reference": "API reference",
  "developers": "Developers",
  "docs_search": "Search documentation",
  "examples": "Examples",
  "parameters": "Parameters",
  "required": "Required",
  "optional": "Optional",
  "type": "Type",
  "http_status": "HTTP status",
  "run": "Run",
  "cancel": "Cancel",
  "copy": "Copy",
  "loading": "Loading…",
  "not_available": "Unavailable",
  "select_endpoint": "Select endpoint",
  "request_builder": "Request builder",
  "result": "Result",
  "request_url": "Request URL",
  "search": "Search",
  "search_label": "Region name or code",
  "download": "Download",
  "version": "Data version",
  "bytes": "Bytes",
  "checksum": "Checksum (SHA-256)",
  "data_status": "Official verification status",
  "coverage": "Active coverage",
  "empty": "No data",
  "cancelled": "Request cancelled",
  "timeout": "Request timed out",
  "response_too_large": "Response too large; use downloads.",
  "openapi_spec": "OpenAPI specification (source)",
  "api_status_note": "Extensions require a pinned release; check live status.",
  "no_js": "Enable JavaScript for language, theme and API interaction. Indonesian documentation remains available.",
  "download_digest_note": "SHA-256 hex from Repr-Digest (HEAD), not independent approval.",
  "download_pin_status": "Runtime pin status",
  "download_pin_configured": "Runtime pin available; independent approval is not shown.",
  "download_pin_unknown": "Runtime pin unavailable or could not be checked.",
  "download_json_desc": "Application integration and data exchange",
  "excel_title": "Excel (.xlsx) by region",
  "excel_desc": "Load the active release CSV, select a hierarchical scope and data level. All codes are stored as text. Excel is built in the browser after CSV integrity verification; this is not official approval.",
  "excel_load": "Load Excel data",
  "excel_save": "Download Excel (.xlsx)",
  "excel_all": "All levels (separate sheets)",
  "excel_level": "Data level",
  "excel_scope": "Scope: leave empty for all Indonesia",
  "excel_loading": "Loading and verifying release CSV…",
  "excel_ready": "Data ready",
  "excel_building": "Building Excel workbook…",
  "excel_saved": "Excel download started",
  "excel_error": "Excel export failed",
  "download_csv_desc": "Spreadsheets and tabular analysis",
  "download_ndjson_desc": "Line-by-line stream processing",
  "download_digest_pending": "Not checked yet",
  "download_digest_invalid": "Digest or response version mismatch; recheck metadata.",
  "download_copy_digest": "Copy SHA-256",
  "download_refresh": "Refresh metadata",
  "download_ready": "Format metadata available. Verify the completed download.",
  "download_missing": "Some format metadata is unavailable.",
  "quality_sources": "Active release provenance",
  "quality_raw": "Coverage JSON report",
  "changelog_source": "Open CHANGELOG.md in the repository",
  "back_home": "Back to home",
  "status_check": "Check status",
  "theme_current": "Current theme",
  "locale_current": "Current language",
  "reset_request": "Reset",
  "primary_nav": "Primary navigation",
  "footer_nav": "Footer navigation",
  "docs_nav": "Documentation navigation",
  "toc_nav": "Table of contents",
  "docs_menu": "Documentation menu",
  "pg_search_title": "Region search",
  "pg_search_scope": "Province scope",
  "pg_search_all": "All Indonesia",
  "pg_search_hint": "Up to 20 results per request. Select a result to view details.",
  "pg_preview": "URL preview",
  "pg_response_source": "Operation",
  "pg_cancel_all": "Cancel all active requests",
  "pg_copy_url": "Copy request URL",
  "pg_retry_regions": "Reload provinces",
  "pg_idle": "No response yet",
  "pg_request_hint": "GET from OpenAPI; language follows the global menu.",
  "pg_search_limit": "Search text: up to 100 characters."
};
const TENRUSL_UI_AR: Record<TenRuslUiBaseKey, string> = {
  "verification_pending": "المراجعة الرسمية قيد الانتظار",
  "verification_approved": "تمت مراجعة التطابق الإداري؛ لا يعني التحقق من جميع الحقول",
  "excel_secure_context": "استخدم HTTPS أو localhost للتحقق باستخدام SHA-256.",
  "excel_stale_release": "تغيّر الإصدار. أعد تحميل بيانات Excel قبل التنزيل.",
  "excel_invalid_data": "بيانات الإصدار أو بياناته الوصفية غير صالحة. أعد التحميل أو حاول لاحقًا.",
  "excel_incomplete": "نقل CSV غير مكتمل. أعد تحميل بيانات Excel.",
  "excel_integrity": "تعذر إثبات سلامة CSV. أُلغي التنزيل.",
  "excel_limit": "تتجاوز البيانات حد تصدير Excel.",
  "hero_tag": "⚡ واجهة برمجة تطبيقات طرفية بلا قاعدة بيانات تشغيلية",
  "hero_h1_1": "بيانات المناطق الإندونيسية",
  "hero_h1_2": "استكشف بيانات المناطق",
  "hero_p": "واجهة عامة للبيانات الإدارية الإندونيسية تعتمد على ملفات JSON ذات إصدارات.",
  "btn_explore": "🚀 جرّب الواجهة التفاعلية",
  "btn_json": "📄 بيانات المحافظات (JSON)",
  "stat_prov": "المحافظات",
  "stat_kab": "المقاطعات الإدارية / المدن",
  "stat_kec": "النواحي",
  "stat_kel": "القرى / الأحياء الحضرية",
  "exp_title": "مستكشف المناطق",
  "exp_desc": "اختر التسلسل الإداري لعرض نقاط النهاية واستجابات JSON مباشرة من الخادم.",
  "lbl_prov": "1. المحافظة",
  "lbl_kab": "2. المقاطعة الإدارية / المدينة",
  "lbl_kec": "3. الناحية",
  "lbl_kel": "4. القرية / الحي الحضري",
  "opt_load": "جارٍ تحميل المحافظات...",
  "opt_pick_prov": "— اختر المحافظة أولًا —",
  "opt_pick_kab": "— اختر المقاطعة الإدارية أولًا —",
  "opt_pick_kec": "— اختر الناحية أولًا —",
  "ph_search": "ابحث عن منطقة (مثل Gambir أو Bandung أو Menteng)...",
  "btn_copy": "نسخ JSON",
  "feat_1_t": "دون تبعيات وقت التشغيل",
  "feat_1_d": "تستخدم النواة TypeScript وواجهات برمجة التطبيقات القياسية.",
  "feat_2_t": "أمان واجهة برمجة التطبيقات",
  "feat_2_d": "يعتمد التحقق من الطلبات وسياسة CORS وتقييد المعدل على إعدادات النشر.",
  "feat_3_t": "دعم بيئات تشغيل متعددة",
  "feat_3_d": "تتوفر محولات لبيئات تشغيل متعددة، ويعتمد دعم الإنتاج على التحقق من كل منصة.",
  "feat_4_t": "ذاكرة LRU عالية الأداء",
  "feat_4_d": "تقلل ذاكرة التخزين المؤقت ووسوم ETag عمليات النقل المتكررة عند تفعيلها.",
  "feat_5_t": "ثلاث لغات (ID / EN / AR)",
  "feat_5_d": "واجهة بالإندونيسية والإنجليزية والعربية، مع الحفاظ على أسماء المناطق الرسمية.",
  "feat_6_t": "تجزئة JSON ثابتة",
  "feat_6_d": "تُجمع بيانات JSON بحسب معرّف المنطقة الأم.",
  "toast_copied": "تم النسخ إلى الحافظة!",
  "load_1": "جارٍ تهيئة النظام...",
  "load_2": "جارٍ إعداد التطبيق...",
  "load_3": "جارٍ تحميل البيانات...",
  "load_4": "النظام جاهز!",
  "theme_system": "النظام",
  "theme_dark": "داكن",
  "theme_light": "فاتح",
  "copy_error": "فشل النسخ",
  "search_empty": "لا توجد نتائج",
  "request_error": "فشل الطلب",
  "documentation": "وثائق واجهة برمجة التطبيقات",
  "language_label": "اللغة",
  "theme_label": "المظهر",
  "statistics": "إحصاءات مجموعة البيانات",
  "select_region": "— اختر المنطقة —",
  "search_hint": "حرفان على الأقل، وبحد أقصى 20 نتيجة. اختر محافظة لتضييق نطاق البحث. قد يكون البحث الوطني القصير أبطأ.",
  "search_scope": "نطاق البحث",
  "search_scope_all": "كل إندونيسيا",
  "search_scope_province": "المحافظة المحددة",
  "search_scope_required": "اختر محافظة في المستكشف أولًا.",
  "search_busy": "البحث مشغول مؤقتًا أو فشل. أعد المحاولة أو ضيّق النطاق.",
  "search_retry": "إعادة البحث",
  "download_integrity_note": "تتحقق الواجهة من SHA-256 قبل النقل ومن الكتل أثناء النقل. احتفظ فقط بالتنزيلات المكتملة وقارن SHA-256 للملف بكتالوج المجاميع الاختبارية الموثوق للإصدار. فحص الصحة عينة للجاهزية وليس تدقيقًا لكل البيانات.",
  "search_results": "نتائج البحث",
  "json_response": "استجابة JSON",
  "manual_copy": "الحافظة غير متاحة. انسخ النص المحدد يدويًا (Ctrl+C / Cmd+C أو قائمة الجهاز).",
  "features": "الميزات",
  "api_note": "تتطلب الواجهة محولًا نشطًا على المصدر نفسه. الاستضافة الثابتة وحدها لا تشغّل التوجيه أو البحث أو تصدير البيانات.",
  "data_note": "تأتي الإحصاءات من بيانات الواجهة الوصفية الحالية، ولا تثبت تطابقها مع المصادر الحكومية.",
  "alias_note": "الأسماء البديلة الإنجليزية: provinces وregencies وdistricts وvillages. استخدم lang=id أو lang=en أو lang=ar لتحديد لغة الاستجابة. لا تُترجم أسماء المناطق.",
  "skip": "انتقل إلى المحتوى",
  "menu": "القائمة",
  "toc": "في هذه الصفحة",
  "home": "الرئيسية",
  "docs": "الوثائق",
  "playground": "ساحة التجربة",
  "downloads": "التنزيلات",
  "getting_started": "البدء",
  "api_reference": "مرجع API",
  "developers": "المطورون",
  "docs_search": "ابحث في الوثائق",
  "examples": "أمثلة",
  "parameters": "المعاملات",
  "required": "مطلوب",
  "optional": "اختياري",
  "type": "النوع",
  "http_status": "حالة HTTP",
  "run": "تشغيل",
  "cancel": "إلغاء",
  "copy": "نسخ",
  "loading": "جارٍ التحميل…",
  "not_available": "غير متاح",
  "select_endpoint": "اختر المسار",
  "request_builder": "منشئ الطلب",
  "result": "النتيجة",
  "request_url": "عنوان الطلب",
  "search": "بحث",
  "search_label": "اسم المنطقة أو رمزها",
  "download": "تنزيل",
  "version": "إصدار البيانات",
  "bytes": "بايت",
  "checksum": "البصمة (SHA-256)",
  "data_status": "حالة التحقق الرسمي",
  "coverage": "التغطية الفعلية",
  "empty": "لا توجد بيانات",
  "cancelled": "أُلغي الطلب",
  "timeout": "انتهت مهلة الطلب",
  "response_too_large": "الاستجابة كبيرة جدًا؛ استخدم التنزيلات.",
  "openapi_spec": "مواصفات OpenAPI (المصدر)",
  "api_status_note": "تتطلب الإضافات إصدارًا مثبتًا؛ تحقق من الحالة الفعلية.",
  "no_js": "فعّل JavaScript لاختيار اللغة والسمة وتجربة الواجهة. تبقى الوثائق الإندونيسية متاحة.",
  "download_digest_note": "SHA-256 بالصيغة السداسية من Repr-Digest (HEAD) وليس اعتمادًا مستقلًا.",
  "download_pin_status": "حالة بصمة التشغيل",
  "download_pin_configured": "بصمة التشغيل متاحة؛ لا يظهر اعتماد مستقل.",
  "download_pin_unknown": "بصمة التشغيل غير متاحة أو تعذر فحصها.",
  "download_json_desc": "تكامل التطبيقات وتبادل البيانات",
  "excel_title": "Excel (.xlsx) حسب المنطقة",
  "excel_desc": "حمّل CSV للإصدار النشط واختر النطاق الهرمي ومستوى البيانات. تحفظ جميع الرموز كنص. ينشأ ملف Excel في المتصفح بعد التحقق من سلامة CSV؛ وهذا ليس اعتمادًا رسميًا.",
  "excel_load": "تحميل بيانات Excel",
  "excel_save": "تنزيل Excel (.xlsx)",
  "excel_all": "جميع المستويات (أوراق منفصلة)",
  "excel_level": "مستوى البيانات",
  "excel_scope": "النطاق: اتركه فارغًا لكل إندونيسيا",
  "excel_loading": "جارٍ تحميل CSV والتحقق منه…",
  "excel_ready": "البيانات جاهزة",
  "excel_building": "جارٍ إنشاء ملف Excel…",
  "excel_saved": "بدأ تنزيل Excel",
  "excel_error": "فشل تصدير Excel",
  "download_csv_desc": "جداول البيانات والتحليل الجدولي",
  "download_ndjson_desc": "معالجة التدفق سطرًا بسطر",
  "download_digest_pending": "لم تُفحص بعد",
  "download_digest_invalid": "البصمة أو إصدار الاستجابة غير مطابق؛ أعد فحص البيانات الوصفية.",
  "download_copy_digest": "نسخ SHA-256",
  "download_refresh": "تحديث البيانات الوصفية",
  "download_ready": "بيانات الصيغ متاحة. تحقق من الملف بعد اكتمال التنزيل.",
  "download_missing": "بعض بيانات الصيغ غير متاحة.",
  "quality_sources": "مصادر الإصدار النشط",
  "quality_raw": "تقرير التغطية JSON",
  "changelog_source": "افتح CHANGELOG.md في المستودع",
  "back_home": "العودة إلى الصفحة الرئيسية",
  "status_check": "تحقق من الحالة",
  "theme_current": "السمة الحالية",
  "locale_current": "اللغة الحالية",
  "reset_request": "إعادة ضبط",
  "primary_nav": "التنقل الرئيسي",
  "footer_nav": "التنقل في التذييل",
  "docs_nav": "التنقل في الوثائق",
  "toc_nav": "جدول المحتويات",
  "docs_menu": "قائمة الوثائق",
  "pg_search_title": "البحث عن المناطق",
  "pg_search_scope": "نطاق المحافظة",
  "pg_search_all": "جميع أنحاء إندونيسيا",
  "pg_search_hint": "حتى 20 نتيجة لكل طلب. اختر نتيجة لعرض التفاصيل.",
  "pg_preview": "معاينة العنوان",
  "pg_response_source": "العملية",
  "pg_cancel_all": "إلغاء جميع الطلبات النشطة",
  "pg_copy_url": "نسخ عنوان الطلب",
  "pg_retry_regions": "إعادة تحميل المحافظات",
  "pg_idle": "لا توجد استجابة بعد",
  "pg_request_hint": "طلبات GET من OpenAPI؛ تتبع اللغة القائمة العامة.",
  "pg_search_limit": "نص البحث: حتى 100 حرف."
};
export function tenruslGetUiDictionary(): Record<TenRuslSupportedLanguage, Record<TenRuslUiKey, string>> {
  const base = { id: TENRUSL_UI_ID, en: TENRUSL_UI_EN, ar: TENRUSL_UI_AR };
  const dictionary = {} as Record<TenRuslSupportedLanguage, Record<TenRuslUiKey, string>>;
  for (const [index, language] of (['id', 'en', 'ar'] as const).entries()) {
    dictionary[language] = { ...base[language], region_kabupaten: TENRUSL_JENIS_LABELS.kabupaten[index], region_kota: TENRUSL_JENIS_LABELS.kota[index], region_kabupaten_administrasi: TENRUSL_JENIS_LABELS.kabupaten_administrasi[index], region_kota_administrasi: TENRUSL_JENIS_LABELS.kota_administrasi[index] };
  }
  return dictionary;
}

export { tenruslTranslate as translate };
export { tenruslTranslateMultiple as translateMultiple };
export { tenruslGetAllTranslations as getAllTranslations };
export { tenruslDetectLanguage as detectLanguage };
export { tenruslGetSupportedLanguages as getSupportedLanguages };
export { tenruslFormatNumber as formatNumber };
export { tenruslFormatCurrency as formatCurrency };
export { tenruslFormatDate as formatDate };
export { tenruslFormatRelativeTime as formatRelativeTime };
export { tenruslPluralize as pluralize };
export { tenruslFormatMessage as formatMessage };
export { tenruslGetLocalizedMessage as getLocalizedMessage };
export { tenruslGetLevelName as getLevelName };
export { tenruslGetLevelNamePlural as getLevelNamePlural };
export { tenruslGetAllLevelNames as getAllLevelNames };
export { tenruslNegotiateLanguage as negotiateLanguage };
export { tenruslTranslateGeoError as translateGeoError };
export { TENRUSL_TRANSLATIONS_ID as TRANSLATIONS_ID };
export { TENRUSL_TRANSLATIONS_EN as TRANSLATIONS_EN };
export { TENRUSL_TRANSLATIONS_AR as TRANSLATIONS_AR };
export { TENRUSL_ALL_TRANSLATIONS as ALL_TRANSLATIONS };
export { TENRUSL_MESSAGE_TEMPLATES as MESSAGE_TEMPLATES };

/** Canonical administrative nomenclature. Proper names are never translated. */
export const TENRUSL_JENIS_LABELS = Object.freeze({
  kabupaten: ['Kabupaten', 'Regency', 'مقاطعة إدارية'], kota: ['Kota', 'City', 'مدينة'], kabupaten_administrasi: ['Kabupaten Administrasi', 'Administrative Regency', 'مقاطعة إدارية خاصة'], kota_administrasi: ['Kota Administrasi', 'Administrative City', 'مدينة إدارية'], kecamatan: ['Kecamatan', 'District', 'ناحية'], distrik: ['Distrik', 'District (Distrik)', 'ناحية (Distrik)'], kapanewon: ['Kapanewon', 'District (Kapanewon)', 'ناحية (Kapanewon)'], kemantren: ['Kemantren', 'District (Kemantren)', 'ناحية (Kemantren)'], desa: ['Desa', 'Village', 'قرية'], kelurahan: ['Kelurahan', 'Urban Village', 'حي حضري'], kalurahan: ['Kalurahan', 'Village (Kalurahan)', 'قرية (Kalurahan)'], kampung: ['Kampung', 'Village (Kampung)', 'قرية (Kampung)'], kampung_adat: ['Kampung Adat', 'Customary Village', 'قرية عرفية'], gampong: ['Gampong', 'Village (Gampong)', 'قرية (Gampong)'], nagari: ['Nagari', 'Village (Nagari)', 'قرية (Nagari)'], pekon: ['Pekon', 'Village (Pekon)', 'قرية (Pekon)'], nagori: ['Nagori', 'Village (Nagori)', 'قرية (Nagori)'], kute: ['Kute', 'Village (Kute)', 'قرية (Kute)'], lembang: ['Lembang', 'Village (Lembang)', 'قرية (Lembang)'], kepenghuluan: ['Kepenghuluan', 'Village (Kepenghuluan)', 'قرية (Kepenghuluan)'], dusun: ['Dusun', 'Hamlet', 'تجمع قروي'], tiyuh: ['Tiyuh', 'Village (Tiyuh)', 'قرية (Tiyuh)'], kampong: ['Kampong', 'Village (Kampong)', 'قرية (Kampong)']
} as const satisfies Record<import('./types.ts').TenRuslWilayahJenis, readonly [string, string, string]>);
