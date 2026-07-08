/**
 * TenRusl API Wilayah Indonesia - Error Handling
 * 
 * Custom error classes dan error factory functions.
 * 
 * @module tenrusl-errors
 * @version 1.0.1
 */

import type { ErrorCode, ApiErrorDetail } from './tenrusl-types.ts';

// ============================================================
// Error Classes
// ============================================================

/**
 * Base error class untuk TenRusl errors
 */
export class TenRuslError extends Error {
  public readonly code: ErrorCode;
  public readonly hint?: string;
  public readonly field?: string;
  public readonly received?: string;
  public readonly statusCode: number;

  constructor(
    message: string,
    code: ErrorCode = 'INTERNAL_ERROR',
    statusCode: number = 500,
    hint?: string,
    field?: string,
    received?: string
  ) {
    super(message);
    this.name = 'TenRuslError';
    this.code = code;
    this.statusCode = statusCode;
    this.hint = hint;
    this.field = field;
    this.received = received;
  }

  toApiError(): ApiErrorDetail {
    return {
      code: this.code,
      message: this.message,
      hint: this.hint,
      field: this.field,
      received: this.received,
    };
  }
}

/**
 * Validation error
 */
export class ValidationError extends TenRuslError {
  constructor(message: string, field?: string, received?: string) {
    super(message, 'VALIDATION_ERROR', 400, undefined, field, received);
    this.name = 'ValidationError';
  }
}

/**
 * Not found error
 */
export class NotFoundError extends TenRuslError {
  constructor(message: string, field?: string) {
    super(message, 'NOT_FOUND', 404, undefined, field);
    this.name = 'NotFoundError';
  }
}

/**
 * Method not allowed error
 */
export class MethodNotAllowedError extends TenRuslError {
  constructor(method: string) {
    super(`Method ${method} tidak diizinkan`, 'METHOD_NOT_ALLOWED', 405);
    this.name = 'MethodNotAllowedError';
  }
}

/**
 * Rate limit error
 */
export class RateLimitError extends TenRuslError {
  constructor(limit: number, windowMs: number) {
    super(
      `Terlalu banyak permintaan. Batas ${limit} requests per ${Math.floor(windowMs / 1000)} detik`,
      'RATE_LIMITED',
      429,
      'Coba lagi nanti'
    );
    this.name = 'RateLimitError';
  }
}

/**
 * Internal error
 */
export class InternalError extends TenRuslError {
  constructor(message: string = 'Terjadi kesalahan internal.') {
    super(message, 'INTERNAL_ERROR', 500, 'Coba lagi nanti');
    this.name = 'InternalError';
  }
}

// ============================================================
// Error Factory Functions
// ============================================================

/**
 * Create missing parameter error
 */
export function createMissingParameterError(field: string): ValidationError {
  return new ValidationError(
    `Parameter ${field} wajib diisi`,
    field
  );
}

/**
 * Create invalid parameter error
 */
export function createInvalidParameterError(
  message: string,
  field: string,
  received?: string
): ValidationError {
  return new ValidationError(message, field, received);
}

/**
 * Create invalid ID error
 */
export function createInvalidIdError(
  idType: string,
  received: string
): ValidationError {
  return new ValidationError(
    `Format ID ${idType} tidak valid: ${received}`,
    `${idType}_id`,
    received
  );
}

/**
 * Create parent mismatch error
 */
export function createParentMismatchError(
  childType: string,
  parentType: string
): ValidationError {
  return new ValidationError(
    `Parameter ${parentType} wajib diisi untuk mengambil data ${childType}`,
    parentType
  );
}

/**
 * Create not found error
 */
export function createNotFoundError(
  entityType: string,
  id: string
): NotFoundError {
  return new NotFoundError(
    `${entityType} dengan ID ${id} tidak ditemukan`,
    `${entityType.toLowerCase()}_id`
  );
}

/**
 * Sanitize error - prevent internal error leakage
 */
export function sanitizeError(error: unknown): ApiErrorDetail {
  if (error instanceof TenRuslError) {
    return error.toApiError();
  }

  // Never expose internal error details
  return {
    code: 'INTERNAL_ERROR',
    message: 'Terjadi kesalahan internal',
    hint: 'Coba lagi nanti atau hubungi administrator',
  };
}

/**
 * Get status code from error
 */
export function getStatusCodeFromError(error: unknown): number {
  if (error instanceof TenRuslError) {
    return error.statusCode;
  }
  return 500;
}

/**
 * Format error for logging (internal only, never sent to client)
 */
export function formatErrorForLogging(error: unknown): string {
  if (error instanceof Error) {
    return `[${error.name}] ${error.message}${error.stack ? '\n' + error.stack : ''}`;
  }
  return `[Unknown Error] ${String(error)}`;
}
