/**
 * TenRusl Language Detector
 * Detects user's preferred language using multiple strategies:
 * 1. Manual selection (stored in localStorage/cookie)
 * 2. Geo/Country header (CF-IPCountry, X-Forwarded-For)
 * 3. Browser language (navigator.language)
 * 4. Fallback to English
 */

// ─── Types ──────────────────────────────────────────────────────────────────

export type SupportedLang =
  | 'id' | 'en' | 'ar' | 'zh-CN' | 'ko'
  | 'ja' | 'de' | 'fr' | 'hi' | 'th';

export interface DetectionOptions {
  geoCountry?: string | null;
  browserLang?: string | null;
  supportedLanguages: readonly SupportedLang[];
  fallbackLang: SupportedLang;
}

export interface DetectionResult {
  lang: SupportedLang;
  source: 'url' | 'storage' | 'cookie' | 'geo' | 'browser' | 'fallback';
  confidence: number; // 0-1
}

// ─── Country → Language Mapping ─────────────────────────────────────────────

const COUNTRY_LANG_MAP: Record<string, SupportedLang> = {
  // Southeast Asia
  'ID': 'id',   // Indonesia → Indonesian
  'TH': 'th',   // Thailand → Thai

  // East Asia
  'CN': 'zh-CN', // China → Simplified Chinese
  'TW': 'zh-CN', // Taiwan → Simplified Chinese (closest match)
  'HK': 'zh-CN', // Hong Kong → Simplified Chinese (closest match)
  'MO': 'zh-CN', // Macau → Simplified Chinese (closest match)
  'KR': 'ko',   // South Korea → Korean
  'JP': 'ja',   // Japan → Japanese

  // Middle East
  'SA': 'ar',   // Saudi Arabia → Arabic
  'AE': 'ar',   // UAE → Arabic
  'EG': 'ar',   // Egypt → Arabic
  'QA': 'ar',   // Qatar → Arabic
  'BH': 'ar',   // Bahrain → Arabic
  'KW': 'ar',   // Kuwait → Arabic
  'OM': 'ar',   // Oman → Arabic
  'JO': 'ar',   // Jordan → Arabic
  'LB': 'ar',   // Lebanon → Arabic
  'IQ': 'ar',   // Iraq → Arabic
  'SY': 'ar',   // Syria → Arabic
  'YE': 'ar',   // Yemen → Arabic
  'PS': 'ar',   // Palestine → Arabic
  'LY': 'ar',   // Libya → Arabic
  'TN': 'ar',   // Tunisia → Arabic
  'DZ': 'ar',   // Algeria → Arabic
  'MA': 'ar',   // Morocco → Arabic
  'SD': 'ar',   // Sudan → Arabic

  // South Asia
  'IN': 'hi',   // India → Hindi

  // Europe
  'DE': 'de',   // Germany → German
  'AT': 'de',   // Austria → German
  'CH': 'de',   // Switzerland → German (majority)
  'FR': 'fr',   // France → French
  'BE': 'fr',   // Belgium → French (majority)
  'LU': 'fr',   // Luxembourg → French
  'MC': 'fr',   // Monaco → French

  // Americas, Oceania, others
  'US': 'en',   // USA → English
  'GB': 'en',   // UK → English
  'AU': 'en',   // Australia → English
  'NZ': 'en',   // New Zealand → English
  'CA': 'en',   // Canada → English (majority)
  'SG': 'en',   // Singapore → English
  'MY': 'en',   // Malaysia → English
  'PH': 'en',   // Philippines → English
};

// ─── Browser Language → Supported Language Mapping ──────────────────────────

const BROWSER_LANG_MAP: Record<string, SupportedLang> = {
  'id': 'id',
  'id-id': 'id',
  'en': 'en',
  'en-us': 'en',
  'en-gb': 'en',
  'en-au': 'en',
  'en-nz': 'en',
  'en-sg': 'en',
  'ar': 'ar',
  'ar-sa': 'ar',
  'ar-eg': 'ar',
  'ar-ae': 'ar',
  'zh': 'zh-CN',
  'zh-cn': 'zh-CN',
  'zh-hans': 'zh-CN',
  'zh-hans-cn': 'zh-CN',
  'ko': 'ko',
  'ko-kr': 'ko',
  'ja': 'ja',
  'ja-jp': 'ja',
  'de': 'de',
  'de-de': 'de',
  'de-at': 'de',
  'de-ch': 'de',
  'fr': 'fr',
  'fr-fr': 'fr',
  'fr-be': 'fr',
  'fr-ch': 'fr',
  'hi': 'hi',
  'hi-in': 'hi',
  'th': 'th',
  'th-th': 'th',
};

// ─── Detection Functions ────────────────────────────────────────────────────

/**
 * Detect language from browser navigator.language
 */
export function detectFromBrowser(browserLang: string | null): SupportedLang | null {
  if (!browserLang) return null;

  const normalized = browserLang.toLowerCase().trim();

  // Exact match
  if (BROWSER_LANG_MAP[normalized]) {
    return BROWSER_LANG_MAP[normalized];
  }

  // Partial match (e.g., "en-US" → "en")
  const langPart = normalized.split('-')[0];
  if (BROWSER_LANG_MAP[langPart]) {
    return BROWSER_LANG_MAP[langPart];
  }

  return null;
}

/**
 * Detect language from geo/country header
 */
export function detectFromGeo(geoCountry: string | null): SupportedLang | null {
  if (!geoCountry) return null;

  const code = geoCountry.toUpperCase().trim();
  return COUNTRY_LANG_MAP[code] ?? null;
}

/**
 * Detect language with primary cascade:
 * URL param → localStorage → cookie → geo header → browser language → fallback
 */
export function detectLanguage(
  geoCountry: string | null,
  browserLang: string | null,
  supportedLanguages: readonly SupportedLang[],
  fallbackLang: SupportedLang = 'en'
): SupportedLang {
  // Try geo detection first
  const geoLang = detectFromGeo(geoCountry);
  if (geoLang && supportedLanguages.includes(geoLang)) {
    return geoLang;
  }

  // Try browser language
  const browserDetected = detectFromBrowser(browserLang);
  if (browserDetected && supportedLanguages.includes(browserDetected)) {
    return browserDetected;
  }

  // Fallback
  return fallbackLang;
}

/**
 * Get a full detection result with source and confidence
 */
export function detectLanguageDetailed(
  options: DetectionOptions
): DetectionResult {
  const { geoCountry, browserLang, supportedLanguages, fallbackLang } = options;

  // Browser language detection
  const browserDetected = detectFromBrowser(browserLang ?? null);
  if (browserDetected && (supportedLanguages as readonly string[]).includes(browserDetected)) {
    return {
      lang: browserDetected,
      source: 'browser',
      confidence: 0.6
    };
  }

  // Geo country detection
  const geoDetected = detectFromGeo(geoCountry ?? null);
  if (geoDetected && (supportedLanguages as readonly string[]).includes(geoDetected)) {
    return {
      lang: geoDetected,
      source: 'geo',
      confidence: 0.7
    };
  }

  // Fallback
  return {
    lang: fallbackLang,
    source: 'fallback',
    confidence: 0.1
  };
}

export default detectLanguage;
