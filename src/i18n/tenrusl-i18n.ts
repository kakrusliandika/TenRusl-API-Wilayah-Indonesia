/**
 * TenRusl i18n Module
 * Internationalization engine for the TenRusl API documentation landing page.
 * 
 * Supported languages: id, en, ar, zh-CN, ko, ja, de, fr, hi, th
 * Primary language: Indonesian (id)
 */

import { detectLanguage, type SupportedLang } from './tenrusl-language-detector.js';

// ─── Types ──────────────────────────────────────────────────────────────────

export type { SupportedLang };

export type TranslationNestedValue = string | number | boolean | TranslationNestedObject;
export interface TranslationNestedObject {
  [key: string]: TranslationNestedValue;
}

export interface I18nConfig {
  defaultLang: SupportedLang;
  fallbackLang: SupportedLang;
  localStorageKey: string;
  cookieName: string;
  cookieMaxAge: number; // seconds
  localeBasePath: string;
  supportedLanguages: readonly SupportedLang[];
}

export interface I18nState {
  currentLang: SupportedLang;
  translations: Record<string, TranslationNestedValue>;
  loadedLanguages: Set<SupportedLang>;
  isRTL: boolean;
}

// ─── Constants ──────────────────────────────────────────────────────────────

export const SUPPORTED_LANGUAGES: readonly SupportedLang[] = [
  'id', 'en', 'ar', 'zh-CN', 'ko', 'ja', 'de', 'fr', 'hi', 'th'
] as const;

export const RTL_LANGUAGES: readonly SupportedLang[] = ['ar'] as const;

export const DEFAULT_CONFIG: I18nConfig = {
  defaultLang: 'id',
  fallbackLang: 'en',
  localStorageKey: 'tenrusl-lang',
  cookieName: 'tenrusl_lang',
  cookieMaxAge: 365 * 24 * 60 * 60, // 1 year
  localeBasePath: '/locales',
  supportedLanguages: SUPPORTED_LANGUAGES
};

// ─── Language Name Map ──────────────────────────────────────────────────────

export const LANGUAGE_NAMES: Record<SupportedLang, string> = {
  'id': 'Bahasa Indonesia',
  'en': 'English',
  'ar': 'العربية',
  'zh-CN': '简体中文',
  'ko': '한국어',
  'ja': '日本語',
  'de': 'Deutsch',
  'fr': 'Français',
  'hi': 'हिन्दी',
  'th': 'ไทย'
};

export const LANGUAGE_FLAGS: Record<SupportedLang, string> = {
  'id': '🇮🇩',
  'en': '🇺🇸',
  'ar': '🇸🇦',
  'zh-CN': '🇨🇳',
  'ko': '🇰🇷',
  'ja': '🇯🇵',
  'de': '🇩🇪',
  'fr': '🇫🇷',
  'hi': '🇮🇳',
  'th': '🇹🇭'
};

// ─── Helper Functions ───────────────────────────────────────────────────────

/**
 * Resolve a nested translation key like "nav.home" or "hero.title"
 */
export function resolveTranslation(
  obj: Record<string, TranslationNestedValue>,
  path: string
): string | undefined {
  const keys = path.split('.');
  let current: TranslationNestedValue = obj;

  for (const key of keys) {
    if (typeof current !== 'object' || current === null) {
      return undefined;
    }
    current = (current as Record<string, TranslationNestedValue>)[key];
    if (current === undefined) return undefined;
  }

  return typeof current === 'string' ? current : String(current);
}

/**
 * Check if a language code is RTL
 */
export function isRTL(lang: SupportedLang): boolean {
  return RTL_LANGUAGES.includes(lang);
}

/**
 * Validate if a language code is supported
 */
export function isSupportedLanguage(lang: string): lang is SupportedLang {
  return SUPPORTED_LANGUAGES.includes(lang as SupportedLang);
}

// ─── I18n Class ─────────────────────────────────────────────────────────────

export class TenRuslI18n {
  private config: I18nConfig;
  private state: I18nState;
  private listeners: Array<(lang: SupportedLang) => void> = [];

  constructor(config: Partial<I18nConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.state = {
      currentLang: this.config.defaultLang,
      translations: {},
      loadedLanguages: new Set(),
      isRTL: false
    };
  }

  /**
   * Initialize the i18n system:
   * 1. Check manual selection (URL param)
   * 2. Check localStorage
   * 3. Check cookie
   * 4. Detect from geo/browser headers
   * 5. Fallback to English
   */
  async initialize(): Promise<SupportedLang> {
    // 1. URL parameter ?lang=xx
    const urlLang = this.getLangFromURL();
    if (urlLang) {
      await this.setLanguage(urlLang);
      return this.state.currentLang;
    }

    // 2. localStorage
    const storedLang = this.getLangFromStorage();
    if (storedLang) {
      await this.setLanguage(storedLang);
      return this.state.currentLang;
    }

    // 3. Cookie
    const cookieLang = this.getLangFromCookie();
    if (cookieLang) {
      await this.setLanguage(cookieLang);
      return this.state.currentLang;
    }

    // 4. Auto detection (geo header → browser language)
    const detectedLang = detectLanguage(
      this.getGeoHeader(),
      this.getBrowserLanguage(),
      this.config.supportedLanguages,
      this.config.fallbackLang
    );

    await this.setLanguage(detectedLang);
    return this.state.currentLang;
  }

  /**
   * Set language and load translations
   */
  async setLanguage(lang: SupportedLang): Promise<void> {
    if (!isSupportedLanguage(lang)) {
      lang = this.config.fallbackLang;
    }

    // Load translations if not already loaded
    if (!this.state.loadedLanguages.has(lang)) {
      await this.loadTranslations(lang);
    }

    this.state.currentLang = lang;
    this.state.translations = this.getTranslations(lang);
    this.state.isRTL = isRTL(lang);

    // Persist selection
    this.saveToStorage(lang);
    this.saveToCookie(lang);

    // Update HTML attributes
    this.updateHTMLAttributes(lang);

    // Notify listeners
    this.listeners.forEach(fn => fn(lang));
  }

  /**
   * Get translation by nested key
   */
  t(key: string, fallback?: string): string {
    const value = resolveTranslation(this.state.translations, key);
    if (value !== undefined) return value;

    // Try fallback language
    if (this.state.currentLang !== this.config.fallbackLang) {
      const fallbackTranslations = this.getTranslations(this.config.fallbackLang);
      const fallbackValue = resolveTranslation(fallbackTranslations, key);
      if (fallbackValue !== undefined) return fallbackValue;
    }

    return fallback ?? key;
  }

  /**
   * Get current language
   */
  getCurrentLang(): SupportedLang {
    return this.state.currentLang;
  }

  /**
   * Check if current language is RTL
   */
  isCurrentRTL(): boolean {
    return this.state.isRTL;
  }

  /**
   * Subscribe to language changes
   */
  onLanguageChange(fn: (lang: SupportedLang) => void): () => void {
    this.listeners.push(fn);
    return () => {
      this.listeners = this.listeners.filter(l => l !== fn);
    };
  }

  /**
   * Get all supported languages with metadata
   */
  getSupportedLanguages(): Array<{ code: SupportedLang; name: string; flag: string }> {
    return this.config.supportedLanguages.map(code => ({
      code,
      name: LANGUAGE_NAMES[code],
      flag: LANGUAGE_FLAGS[code]
    }));
  }

  // ─── Private Methods ────────────────────────────────────────────────────

  private async loadTranslations(lang: SupportedLang): Promise<void> {
    try {
      const url = `${this.config.localeBasePath}/${lang}.json`;
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Failed to load locale: ${lang}`);
      }
      const data = await response.json();
      this.cacheTranslations(lang, data);
      this.state.loadedLanguages.add(lang);
    } catch (error) {
      console.warn(`[TenRusl i18n] Failed to load locale "${lang}":`, error);
      // If the requested language fails, ensure fallback is loaded
      if (lang !== this.config.fallbackLang && !this.state.loadedLanguages.has(this.config.fallbackLang)) {
        await this.loadTranslations(this.config.fallbackLang);
      }
    }
  }

  private translationCache: Record<SupportedLang, Record<string, TranslationNestedValue>> = {} as any;

  private cacheTranslations(lang: SupportedLang, data: Record<string, TranslationNestedValue>): void {
    this.translationCache[lang] = data;
  }

  private getTranslations(lang: SupportedLang): Record<string, TranslationNestedValue> {
    return this.translationCache[lang] ?? {};
  }

  private getLangFromURL(): SupportedLang | null {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    const lang = params.get('lang');
    if (lang && isSupportedLanguage(lang)) return lang;
    return null;
  }

  private getLangFromStorage(): SupportedLang | null {
    if (typeof window === 'undefined') return null;
    try {
      const stored = localStorage.getItem(this.config.localStorageKey);
      if (stored && isSupportedLanguage(stored)) return stored;
    } catch {
      // localStorage not available
    }
    return null;
  }

  private saveToStorage(lang: SupportedLang): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(this.config.localStorageKey, lang);
    } catch {
      // localStorage not available
    }
  }

  private getLangFromCookie(): SupportedLang | null {
    if (typeof document === 'undefined') return null;
    const cookies = document.cookie.split(';');
    for (const cookie of cookies) {
      const [name, value] = cookie.trim().split('=');
      if (name === this.config.cookieName && isSupportedLanguage(value)) {
        return value;
      }
    }
    return null;
  }

  private saveToCookie(lang: SupportedLang): void {
    if (typeof document === 'undefined') return;
    const expires = new Date(Date.now() + this.config.cookieMaxAge * 1000).toUTCString();
    document.cookie = `${this.config.cookieName}=${lang};expires=${expires};path=/;SameSite=Lax`;
  }

  private getGeoHeader(): string | null {
    // In browser context, this would typically come from server-side headers
    // For client-side detection, we rely on browser language
    if (typeof window !== 'undefined') {
      return (window as any).__TENRUSL_GEO_COUNTRY__ ?? null;
    }
    return null;
  }

  private getBrowserLanguage(): string | null {
    if (typeof navigator !== 'undefined') {
      return navigator.language || (navigator as any).userLanguage || null;
    }
    return null;
  }

  private updateHTMLAttributes(lang: SupportedLang): void {
    if (typeof document === 'undefined') return;
    const html = document.documentElement;
    html.setAttribute('lang', lang);
    html.setAttribute('dir', isRTL(lang) ? 'rtl' : 'ltr');
  }
}

// ─── Singleton ──────────────────────────────────────────────────────────────

let instance: TenRuslI18n | null = null;

export function getI18nInstance(config?: Partial<I18nConfig>): TenRuslI18n {
  if (!instance) {
    instance = new TenRuslI18n(config);
  }
  return instance;
}

export default TenRuslI18n;
