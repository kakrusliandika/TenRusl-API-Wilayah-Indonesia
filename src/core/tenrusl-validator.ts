/**
 * TenRusl API Wilayah Indonesia - Validator
 * 
 * Input validation untuk ID, query parameters, dan parent-child relationships.
 * 
 * @module tenrusl-validator
 * @version 1.0.1
 */

import type {
  WilayahLevel,
  ValidationResult,
  IdValidationRules,
  ApiErrorDetail,
} from './tenrusl-types.ts';
import { createInvalidParameterError, createMissingParameterError } from './tenrusl-errors.ts';

// ============================================================
// ID Validation Rules
// ============================================================

/**
 * Validation rules untuk setiap level wilayah
 */
export const ID_VALIDATION_RULES: Record<WilayahLevel, IdValidationRules> = {
  provinsi: {
    pattern: /^\d{2}$/,
    minLength: 2,
    maxLength: 2,
    name: 'Provinsi',
    nameEn: 'Province',
  },
  kabupaten: {
    pattern: /^\d{4}$/,
    minLength: 4,
    maxLength: 4,
    name: 'Kabupaten/Kota',
    nameEn: 'Regency/City',
  },
  kecamatan: {
    pattern: /^\d{6}$/,
    minLength: 6,
    maxLength: 6,
    name: 'Kecamatan',
    nameEn: 'District',
  },
  kelurahan: {
    pattern: /^\d{10}$/,
    minLength: 10,
    maxLength: 10,
    name: 'Kelurahan/Desa',
    nameEn: 'Village/Subdistrict',
  },
};

// ============================================================
// ID Validation
// ============================================================

/**
 * Validate wilayah ID
 */
export function validateId(id: string, level: WilayahLevel): ValidationResult {
  const rules = ID_VALIDATION_RULES[level];
  
  if (!id || typeof id !== 'string') {
    return {
      valid: false,
      error: createMissingParameterError(`${level}_id`),
    };
  }
  
  if (id.length < rules.minLength || id.length > rules.maxLength) {
    return {
      valid: false,
      error: createInvalidParameterError(
        `Format ID ${rules.name} tidak valid: ${id} (harus ${rules.minLength} digit angka)`,
        `${level}_id`
      ),
    };
  }
  
  if (!rules.pattern.test(id)) {
    return {
      valid: false,
      error: createInvalidParameterError(
        `Format ID ${rules.name} tidak valid: ${id} (harus berupa angka)`,
        `${level}_id`
      ),
    };
  }
  
  return { valid: true };
}

/**
 * Validate multiple IDs
 */
export function validateIds(ids: Record<string, string | undefined>): ValidationResult {
  for (const [key, value] of Object.entries(ids)) {
    if (value === undefined) continue;
    
    const level = key.replace('_id', '') as WilayahLevel;
    if (['provinsi', 'kabupaten', 'kecamatan', 'kelurahan'].includes(level)) {
      const result = validateId(value, level);
      if (!result.valid) {
        return result;
      }
    }
  }
  
  return { valid: true };
}

// ============================================================
// Parent-Child Relationship Validation
// ============================================================

/**
 * Check if kabupaten belongs to provinsi
 */
export function isKabupatenInProvinsi(kabupatenId: string, provinsiId: string): boolean {
  return kabupatenId.startsWith(provinsiId);
}

/**
 * Check if kecamatan belongs to kabupaten
 */
export function isKecamatanInKabupaten(kecamatanId: string, kabupatenId: string): boolean {
  return kecamatanId.startsWith(kabupatenId);
}

/**
 * Check if kelurahan belongs to kecamatan
 */
export function isKelurahanInKecamatan(kelurahanId: string, kecamatanId: string): boolean {
  return kelurahanId.startsWith(kecamatanId);
}

/**
 * Validate parent-child relationship
 */
export function validateParentChild(
  childId: string,
  childLevel: WilayahLevel,
  parentId: string,
  parentLevel: WilayahLevel
): ValidationResult {
  // Validate IDs first
  const childValidation = validateId(childId, childLevel);
  if (!childValidation.valid) {
    return childValidation;
  }
  
  const parentValidation = validateId(parentId, parentLevel);
  if (!parentValidation.valid) {
    return parentValidation;
  }
  
  // Check relationship
  switch (childLevel) {
    case 'kabupaten':
      if (!isKabupatenInProvinsi(childId, parentId)) {
        return {
          valid: false,
          error: createInvalidParameterError(
            `Kabupaten ${childId} tidak berada di Provinsi ${parentId}`,
            `${parentLevel}_id`
          ),
        };
      }
      break;
    case 'kecamatan':
      if (!isKecamatanInKabupaten(childId, parentId)) {
        return {
          valid: false,
          error: createInvalidParameterError(
            `Kecamatan ${childId} tidak berada di Kabupaten ${parentId}`,
            `${parentLevel}_id`
          ),
        };
      }
      break;
    case 'kelurahan':
      if (!isKelurahanInKecamatan(childId, parentId)) {
        return {
          valid: false,
          error: createInvalidParameterError(
            `Kelurahan ${childId} tidak berada di Kecamatan ${parentId}`,
            `${parentLevel}_id`
          ),
        };
      }
      break;
  }
  
  return { valid: true };
}

// ============================================================
// Query Parameter Validation
// ============================================================

/**
 * Validate kabupaten query parameters
 */
export function validateKabupatenQuery(query: Record<string, string | undefined>): ValidationResult {
  const { provinsi_id } = query;
  
  if (!provinsi_id) {
    return {
      valid: false,
      error: createMissingParameterError('provinsi_id'),
    };
  }
  
  return validateId(provinsi_id, 'provinsi');
}

/**
 * Validate kecamatan query parameters
 */
export function validateKecamatanQuery(query: Record<string, string | undefined>): ValidationResult {
  const { provinsi_id, kabupaten_id } = query;
  
  if (!provinsi_id) {
    return {
      valid: false,
      error: createMissingParameterError('provinsi_id'),
    };
  }
  
  if (!kabupaten_id) {
    return {
      valid: false,
      error: createMissingParameterError('kabupaten_id'),
    };
  }
  
  const provinsiValidation = validateId(provinsi_id, 'provinsi');
  if (!provinsiValidation.valid) {
    return provinsiValidation;
  }
  
  const kabupatenValidation = validateId(kabupaten_id, 'kabupaten');
  if (!kabupatenValidation.valid) {
    return kabupatenValidation;
  }
  
  // Check parent-child relationship
  if (!isKabupatenInProvinsi(kabupaten_id, provinsi_id)) {
    return {
      valid: false,
      error: createInvalidParameterError(
        `Kabupaten ${kabupaten_id} tidak berada di Provinsi ${provinsi_id}`,
        'kabupaten_id'
      ),
    };
  }
  
  return { valid: true };
}

/**
 * Validate kelurahan query parameters
 */
export function validateKelurahanQuery(query: Record<string, string | undefined>): ValidationResult {
  const { provinsi_id, kabupaten_id, kecamatan_id } = query;
  
  if (!provinsi_id) {
    return {
      valid: false,
      error: createMissingParameterError('provinsi_id'),
    };
  }
  
  if (!kabupaten_id) {
    return {
      valid: false,
      error: createMissingParameterError('kabupaten_id'),
    };
  }
  
  if (!kecamatan_id) {
    return {
      valid: false,
      error: createMissingParameterError('kecamatan_id'),
    };
  }
  
  const provinsiValidation = validateId(provinsi_id, 'provinsi');
  if (!provinsiValidation.valid) {
    return provinsiValidation;
  }
  
  const kabupatenValidation = validateId(kabupaten_id, 'kabupaten');
  if (!kabupatenValidation.valid) {
    return kabupatenValidation;
  }
  
  const kecamatanValidation = validateId(kecamatan_id, 'kecamatan');
  if (!kecamatanValidation.valid) {
    return kecamatanValidation;
  }
  
  // Check parent-child relationships
  if (!isKabupatenInProvinsi(kabupaten_id, provinsi_id)) {
    return {
      valid: false,
      error: createInvalidParameterError(
        `Kabupaten ${kabupaten_id} tidak berada di Provinsi ${provinsi_id}`,
        'kabupaten_id'
      ),
    };
  }
  
  if (!isKecamatanInKabupaten(kecamatan_id, kabupaten_id)) {
    return {
      valid: false,
      error: createInvalidParameterError(
        `Kecamatan ${kecamatan_id} tidak berada di Kabupaten ${kabupaten_id}`,
        'kecamatan_id'
      ),
    };
  }
  
  return { valid: true };
}

/**
 * Validate search query parameters
 */
export function validateSearchQuery(
  query: Record<string, string | undefined>,
  maxQueryLength: number = 100,
  maxResults: number = 50
): ValidationResult {
  const { q, level, limit } = query;
  
  // Validate search query
  if (!q || q.trim().length === 0) {
    return {
      valid: false,
      error: createMissingParameterError('q'),
    };
  }
  
  if (q.length > maxQueryLength) {
    return {
      valid: false,
      error: createInvalidParameterError(
        `Query terlalu panjang: ${q.length} karakter (maksimal ${maxQueryLength})`,
        'q'
      ),
    };
  }
  
  // Validate level if provided
  if (level && !['provinsi', 'kabupaten', 'kecamatan', 'kelurahan', 'all'].includes(level)) {
    return {
      valid: false,
      error: createInvalidParameterError(
        `Level tidak valid: ${level} (harus provinsi, kabupaten, kecamatan, kelurahan, atau all)`,
        'level'
      ),
    };
  }
  
  // Validate limit if provided
  if (limit) {
    const limitNum = parseInt(limit, 10);
    if (isNaN(limitNum) || limitNum < 1 || limitNum > maxResults) {
      return {
        valid: false,
        error: createInvalidParameterError(
          `Limit tidak valid: ${limit} (harus antara 1 dan ${maxResults})`,
          'limit'
        ),
      };
    }
  }
  
  return { valid: true };
}

/**
 * Validate download query parameters
 */
export function validateDownloadQuery(query: Record<string, string | undefined>): ValidationResult {
  const { format } = query;
  
  if (!format) {
    return {
      valid: false,
      error: createMissingParameterError('format'),
    };
  }
  
  if (!['json', 'csv', 'ndjson'].includes(format)) {
    return {
      valid: false,
      error: createInvalidParameterError(
        `Format tidak valid: ${format} (harus json, csv, atau ndjson)`,
        'format'
      ),
    };
  }
  
  return { valid: true };
}

// ============================================================
// Language Validation
// ============================================================

/**
 * Validate language parameter
 */
export function validateLanguage(language: string | undefined): ValidationResult {
  if (!language) {
    return { valid: true };
  }
  
  if (!['id', 'en'].includes(language)) {
    return {
      valid: false,
      error: createInvalidParameterError(
        `Bahasa tidak valid: ${language} (harus id atau en)`,
        'language'
      ),
    };
  }
  
  return { valid: true };
}

// ============================================================
// Cache Parameter Validation
// ============================================================

/**
 * Validate cache parameter
 */
export function validateCacheParam(cache: string | undefined): ValidationResult {
  if (!cache) {
    return { valid: true };
  }
  
  if (!['true', 'false', '1', '0'].includes(cache.toLowerCase())) {
    return {
      valid: false,
      error: createInvalidParameterError(
        `Parameter cache tidak valid: ${cache} (harus true/false atau 1/0)`,
        'cache'
      ),
    };
  }
  
  return { valid: true };
}

// ============================================================
// Utility Functions
// ============================================================

/**
 * Extract parent ID from child ID
 */
export function extractParentId(childId: string, childLevel: WilayahLevel): string | null {
  switch (childLevel) {
    case 'kabupaten':
      return childId.substring(0, 2);
    case 'kecamatan':
      return childId.substring(0, 4);
    case 'kelurahan':
      return childId.substring(0, 6);
    default:
      return null;
  }
}

/**
 * Get level from ID length
 */
export function getLevelFromId(id: string): WilayahLevel | null {
  switch (id.length) {
    case 2:
      return 'provinsi';
    case 4:
      return 'kabupaten';
    case 6:
      return 'kecamatan';
    case 10:
      return 'kelurahan';
    default:
      return null;
  }
}

/**
 * Validate and sanitize ID
 */
export function validateAndSanitizeId(id: string | undefined, level: WilayahLevel): ValidationResult {
  if (!id) {
    return {
      valid: false,
      error: createMissingParameterError(`${level}_id`),
    };
  }
  
  // Remove any non-digit characters
  const sanitized = id.replace(/\D/g, '');
  
  if (sanitized !== id) {
    return {
      valid: false,
      error: createInvalidParameterError(
        `ID mengandung karakter tidak valid: ${id}`,
        `${level}_id`
      ),
    };
  }
  
  return validateId(sanitized, level);
}

/**
 * Build validation error response
 */
export function buildValidationError(validation: ValidationResult): ApiErrorDetail | null {
  if (validation.valid) {
    return null;
  }
  
  return validation.error || {
    code: 'VALIDATION_ERROR',
    message: 'Parameter tidak valid',
  };
}
