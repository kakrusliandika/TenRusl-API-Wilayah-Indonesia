/**
 * TenRusl API Wilayah Indonesia - Configuration
 * 
 * Configuration management dengan type-safe defaults dan environment overrides.
 * 
 * @module tenrusl-config
 * @version 1.0.1
 */

import type { ApiConfig, AllowedMethod } from './tenrusl-types.ts';

type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P];
};

// ============================================================
// Default Configuration
// ============================================================

/**
 * Default API Configuration
 * 
 * Immutable default configuration yang bisa di-override
 * melalui environment variables atau runtime config.
 */
export const DEFAULT_CONFIG: ApiConfig = {
  // App info
  appName: 'TenRusl Wilayah Indonesia Edge API',
  prefix: 'TenRusl',
  version: '1.0.1',
  dataVersion: 'v1.0.1',

  // Paths
  publicDir: './public',
  dataDir: './public/data/v1.0.1',

  // Security
  allowedMethods: ['GET', 'HEAD', 'OPTIONS'] as AllowedMethod[],
  allowedOrigins: ['*'], // Bisa di-override untuk production
  maxQueryLength: 100, // Maximum length untuk query parameter
  maxSearchResults: 50, // Maximum hasil search

  // Cache
  cache: {
    enabled: true,
    ttl: 3600, // 1 hour in seconds
    maxSize: 1000, // Maximum 1000 cache entries
  },

  // CORS
  cors: {
    enabled: true,
    origins: ['*'], // Bisa di-restrict untuk production
    methods: ['GET', 'HEAD', 'OPTIONS'],
    headers: [
      'Content-Type',
      'Authorization',
      'X-Requested-With',
      'Accept',
      'Origin',
      'Cache-Control',
      'If-None-Match',
    ],
    credentials: false, // No credentials untuk public API
  },

  // Custom Headers
  customHeaders: {
    'X-TenRusl-Version': '1.0.1',
    'X-TenRusl-Data-Version': 'v1.0.1',
    'X-Powered-By': 'TenRusl Edge API',
  },

  // Rate limiting (optional, disabled by default)
  rateLimit: {
    enabled: false,
    maxRequests: 100,
    windowMs: 60000, // 1 minute
  },
};

// ============================================================
// Environment Variable Mapping
// ============================================================

/**
 * Environment variable keys mapping
 */
const ENV_KEYS = {
  // App
  APP_NAME: 'TENRUSL_APP_NAME',
  VERSION: 'TENRUSL_VERSION',
  DATA_VERSION: 'TENRUSL_DATA_VERSION',

  // Paths
  PUBLIC_DIR: 'TENRUSL_PUBLIC_DIR',
  DATA_DIR: 'TENRUSL_DATA_DIR',

  // Security
  MAX_QUERY_LENGTH: 'TENRUSL_MAX_QUERY_LENGTH',
  MAX_SEARCH_RESULTS: 'TENRUSL_MAX_SEARCH_RESULTS',

  // Cache
  CACHE_ENABLED: 'TENRUSL_CACHE_ENABLED',
  CACHE_TTL: 'TENRUSL_CACHE_TTL',
  CACHE_MAX_SIZE: 'TENRUSL_CACHE_MAX_SIZE',

  // CORS
  CORS_ENABLED: 'TENRUSL_CORS_ENABLED',
  CORS_ORIGINS: 'TENRUSL_CORS_ORIGINS',

  // Rate Limit
  RATE_LIMIT_ENABLED: 'TENRUSL_RATE_LIMIT_ENABLED',
  RATE_LIMIT_MAX_REQUESTS: 'TENRUSL_RATE_LIMIT_MAX_REQUESTS',
  RATE_LIMIT_WINDOW_MS: 'TENRUSL_RATE_LIMIT_WINDOW_MS',
} as const;

// ============================================================
// Configuration Loader
// ============================================================

/**
 * Load configuration dari environment variables
 * 
 * @param env - Environment object (process.env atau custom)
 * @returns Parsed environment configuration
 */
export function loadEnvConfig(
  env: Record<string, string | undefined> = {}
): DeepPartial<ApiConfig> {
  const envConfig: DeepPartial<ApiConfig> = {};

  // App info
  if (env[ENV_KEYS.APP_NAME]) {
    envConfig.appName = env[ENV_KEYS.APP_NAME];
  }
  if (env[ENV_KEYS.VERSION]) {
    envConfig.version = env[ENV_KEYS.VERSION];
  }
  if (env[ENV_KEYS.DATA_VERSION]) {
    envConfig.dataVersion = env[ENV_KEYS.DATA_VERSION];
  }

  // Paths
  if (env[ENV_KEYS.PUBLIC_DIR]) {
    envConfig.publicDir = env[ENV_KEYS.PUBLIC_DIR];
  }
  if (env[ENV_KEYS.DATA_DIR]) {
    envConfig.dataDir = env[ENV_KEYS.DATA_DIR];
  }

  // Security
  if (env[ENV_KEYS.MAX_QUERY_LENGTH]) {
    const tenrusl_val = parseInt(env[ENV_KEYS.MAX_QUERY_LENGTH]!, 10);
    if (!isNaN(tenrusl_val)) envConfig.maxQueryLength = tenrusl_val;
  }
  if (env[ENV_KEYS.MAX_SEARCH_RESULTS]) {
    const tenrusl_val = parseInt(env[ENV_KEYS.MAX_SEARCH_RESULTS]!, 10);
    if (!isNaN(tenrusl_val)) envConfig.maxSearchResults = tenrusl_val;
  }

  // Cache
  if (env[ENV_KEYS.CACHE_ENABLED]) {
    envConfig.cache = envConfig.cache || {};
    envConfig.cache.enabled = env[ENV_KEYS.CACHE_ENABLED] === 'true';
  }
  if (env[ENV_KEYS.CACHE_TTL]) {
    const tenrusl_val = parseInt(env[ENV_KEYS.CACHE_TTL]!, 10);
    if (!isNaN(tenrusl_val)) {
      envConfig.cache = envConfig.cache || {};
      envConfig.cache.ttl = tenrusl_val;
    }
  }
  if (env[ENV_KEYS.CACHE_MAX_SIZE]) {
    const tenrusl_val = parseInt(env[ENV_KEYS.CACHE_MAX_SIZE]!, 10);
    if (!isNaN(tenrusl_val)) {
      envConfig.cache = envConfig.cache || {};
      envConfig.cache.maxSize = tenrusl_val;
    }
  }

  // CORS
  if (env[ENV_KEYS.CORS_ENABLED]) {
    envConfig.cors = envConfig.cors || {} as any;
    envConfig.cors!.enabled = env[ENV_KEYS.CORS_ENABLED] === 'true';
  }
  if (env[ENV_KEYS.CORS_ORIGINS]) {
    envConfig.cors = envConfig.cors || {} as any;
    envConfig.cors!.origins = env[ENV_KEYS.CORS_ORIGINS]!.split(',').map((o) =>
      o.trim()
    );
  }

  // Rate Limit
  if (env[ENV_KEYS.RATE_LIMIT_ENABLED]) {
    envConfig.rateLimit = envConfig.rateLimit || {} as any;
    envConfig.rateLimit!.enabled = env[ENV_KEYS.RATE_LIMIT_ENABLED] === 'true';
  }
  if (env[ENV_KEYS.RATE_LIMIT_MAX_REQUESTS]) {
    const tenrusl_val = parseInt(env[ENV_KEYS.RATE_LIMIT_MAX_REQUESTS]!, 10);
    if (!isNaN(tenrusl_val)) {
      envConfig.rateLimit = envConfig.rateLimit || {} as any;
      envConfig.rateLimit!.maxRequests = tenrusl_val;
    }
  }
  if (env[ENV_KEYS.RATE_LIMIT_WINDOW_MS]) {
    const tenrusl_val = parseInt(env[ENV_KEYS.RATE_LIMIT_WINDOW_MS]!, 10);
    if (!isNaN(tenrusl_val)) {
      envConfig.rateLimit = envConfig.rateLimit || {} as any;
      envConfig.rateLimit!.windowMs = tenrusl_val;
    }
  }

  return envConfig;
}

/**
 * Deep merge two objects
 * 
 * @param target - Target object
 * @param source - Source object
 * @returns Merged object
 */
function deepMerge<T extends object>(target: T, source: DeepPartial<T>): T {
  const result = { ...target };

  for (const key in source) {
    if (Object.prototype.hasOwnProperty.call(source, key)) {
      const sourceValue = source[key];
      const targetValue = result[key];

      if (
        sourceValue &&
        typeof sourceValue === 'object' &&
        !Array.isArray(sourceValue) &&
        targetValue &&
        typeof targetValue === 'object' &&
        !Array.isArray(targetValue)
      ) {
        // Recursively merge objects
        result[key] = deepMerge(targetValue, sourceValue as any);
      } else if (sourceValue !== undefined) {
        // Override primitive values
        result[key] = sourceValue as any;
      }
    }
  }

  return result;
}

/**
 * Merge multiple configuration objects
 * 
 * Priority: custom > env > defaults
 * 
 * @param customConfig - Custom configuration overrides
 * @param env - Environment object
 * @returns Final merged configuration
 */
export function mergeConfig(
  customConfig: DeepPartial<ApiConfig> = {},
  env: Record<string, string | undefined> = {}
): ApiConfig {
  // Start with defaults
  let config = { ...DEFAULT_CONFIG };

  // Merge environment config
  const envConfig = loadEnvConfig(env);
  config = deepMerge(config, envConfig);

  // Merge custom config (highest priority)
  config = deepMerge(config, customConfig);

  return config;
}

/**
 * Validate configuration
 * 
 * Throws error jika configuration invalid.
 * 
 * @param config - Configuration to validate
 * @throws Error if configuration is invalid
 */
export function validateConfig(config: ApiConfig): void {
  // Validate app info
  if (!config.appName || config.appName.trim().length === 0) {
    throw new Error('Config validation error: appName is required');
  }
  if (!config.version || config.version.trim().length === 0) {
    throw new Error('Config validation error: version is required');
  }
  if (!config.dataVersion || config.dataVersion.trim().length === 0) {
    throw new Error('Config validation error: dataVersion is required');
  }

  // Validate paths
  if (!config.publicDir || config.publicDir.trim().length === 0) {
    throw new Error('Config validation error: publicDir is required');
  }
  if (!config.dataDir || config.dataDir.trim().length === 0) {
    throw new Error('Config validation error: dataDir is required');
  }

  // Validate security
  if (!Array.isArray(config.allowedMethods) || config.allowedMethods.length === 0) {
    throw new Error('Config validation error: allowedMethods must be non-empty array');
  }
  if (config.maxQueryLength < 1 || config.maxQueryLength > 1000) {
    throw new Error('Config validation error: maxQueryLength must be between 1 and 1000');
  }
  if (config.maxSearchResults < 1 || config.maxSearchResults > 100) {
    throw new Error('Config validation error: maxSearchResults must be between 1 and 100');
  }

  // Validate cache
  if (config.cache.ttl && (config.cache.ttl < 0 || config.cache.ttl > 86400)) {
    throw new Error('Config validation error: cache.ttl must be between 0 and 86400 seconds');
  }
  if (config.cache.maxSize && (config.cache.maxSize < 0 || config.cache.maxSize > 10000)) {
    throw new Error('Config validation error: cache.maxSize must be between 0 and 10000');
  }

  // Validate rate limit
  if (config.rateLimit?.enabled) {
    if (!config.rateLimit.maxRequests || config.rateLimit.maxRequests < 1) {
      throw new Error('Config validation error: rateLimit.maxRequests must be >= 1');
    }
    if (!config.rateLimit.windowMs || config.rateLimit.windowMs < 1000) {
      throw new Error('Config validation error: rateLimit.windowMs must be >= 1000ms');
    }
  }
}

/**
 * Create final configuration dengan validation
 * 
 * @param customConfig - Custom configuration overrides
 * @param env - Environment object
 * @returns Validated final configuration
 * @throws Error if configuration is invalid
 */
export function createConfig(
  customConfig: DeepPartial<ApiConfig> = {},
  env: Record<string, string | undefined> = {}
): ApiConfig {
  const config = mergeConfig(customConfig, env);
  validateConfig(config);
  return config;
}

// ============================================================
// Configuration Presets
// ============================================================

/**
 * Development configuration preset
 */
export const DEV_CONFIG: DeepPartial<ApiConfig> = {
  cache: {
    enabled: false, // Disable cache untuk development
  },
  cors: {
    enabled: true,
    origins: ['*'], // Allow all origins untuk development
  },
  rateLimit: {
    enabled: false, // Disable rate limiting untuk development
  },
  customHeaders: {
    'X-TenRusl-Environment': 'development',
  },
};

/**
 * Production configuration preset
 */
export const PROD_CONFIG: DeepPartial<ApiConfig> = {
  cache: {
    enabled: true,
    ttl: 3600, // 1 hour
    maxSize: 5000, // Larger cache untuk production
  },
  cors: {
    enabled: true,
    origins: ['https://tenrusl.com', 'https://api.tenrusl.com'], // Restrict origins
  },
  rateLimit: {
    enabled: true,
    maxRequests: 100,
    windowMs: 60000, // 100 requests per minute
  },
  customHeaders: {
    'X-TenRusl-Environment': 'production',
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'X-XSS-Protection': '1; mode=block',
  },
};

/**
 * Edge/Serverless configuration preset
 */
export const EDGE_CONFIG: DeepPartial<ApiConfig> = {
  cache: {
    enabled: true,
    ttl: 300, // 5 minutes (shorter untuk edge)
    maxSize: 500, // Smaller cache untuk edge
  },
  cors: {
    enabled: true,
    origins: ['*'],
  },
  rateLimit: {
    enabled: false, // Rate limiting biasanya handled by edge platform
  },
  customHeaders: {
    'X-TenRusl-Environment': 'edge',
  },
};

// ============================================================
// Helper Functions
// ============================================================

/**
 * Get configuration untuk environment tertentu
 * 
 * @param environment - Environment name
 * @param customConfig - Additional custom config
 * @param env - Environment variables
 * @returns Configuration untuk environment
 */
export function getConfigForEnvironment(
  environment: 'development' | 'production' | 'edge',
  customConfig: DeepPartial<ApiConfig> = {},
  env: Record<string, string | undefined> = {}
): ApiConfig {
  let preset: DeepPartial<ApiConfig>;

  switch (environment) {
    case 'development':
      preset = DEV_CONFIG;
      break;
    case 'production':
      preset = PROD_CONFIG;
      break;
    case 'edge':
      preset = EDGE_CONFIG;
      break;
    default:
      preset = {};
  }

  // Merge preset with custom config
  const mergedCustom = deepMerge(preset, customConfig);

  return createConfig(mergedCustom, env);
}

/**
 * Get cache control header value berdasarkan config
 * 
 * @param config - API configuration
 * @returns Cache-Control header value
 */
export function getCacheControlHeader(config: ApiConfig): string {
  if (!config.cache.enabled) {
    return 'no-store, no-cache, must-revalidate';
  }

  const maxAge = config.cache.ttl || 3600;
  return `public, max-age=${maxAge}, stale-while-revalidate=${maxAge * 2}`;
}

// isOriginAllowed: canonical location is tenrusl-security.ts
// Import from there: import { isOriginAllowed } from './tenrusl-security.ts';

/**
 * Load configuration from environment variables with defaults
 * 
 * Convenience function used by all adapters and tests.
 * Merges DEFAULT_CONFIG with environment variables.
 * 
 * @param env - Environment object (defaults to process.env)
 * @returns Merged configuration
 */
export function loadConfig(
  env: Record<string, string | undefined> = process.env
): ApiConfig {
  return mergeConfig({}, env);
}

/**
 * Export default config instance
 */
export const config = DEFAULT_CONFIG;
