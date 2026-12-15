import type { ApiErrorDetail as TenRuslApiErrorDetail, ErrorCode as TenRuslErrorCode, SupportedLanguage as TenRuslSupportedLanguage, TranslationKey as TenRuslTranslationKey } from './types.ts';
import { tenruslTranslate } from './i18n.ts';
const TENRUSL_ERROR_STATUS: Readonly<Record<TenRuslErrorCode, number>> = Object.freeze({ VALIDATION_ERROR: 400, MISSING_PARAMETER: 400, INVALID_PARAMETER: 400, NOT_FOUND: 404, METHOD_NOT_ALLOWED: 405, RATE_LIMITED: 429, INTERNAL_ERROR: 500, SERVICE_UNAVAILABLE: 503, PAYLOAD_TOO_LARGE: 413 });
const TENRUSL_ERROR_KEYS: Readonly<Record<TenRuslErrorCode, TenRuslTranslationKey>> = Object.freeze({ VALIDATION_ERROR: 'validation_error', MISSING_PARAMETER: 'missing_parameter', INVALID_PARAMETER: 'invalid_parameter', NOT_FOUND: 'not_found', METHOD_NOT_ALLOWED: 'method_not_allowed', RATE_LIMITED: 'rate_limited', INTERNAL_ERROR: 'internal_error', SERVICE_UNAVAILABLE: 'service_unavailable', PAYLOAD_TOO_LARGE: 'payload_too_large' });
function tenruslSafeField(tenruslField?: string): string | undefined { return tenruslField && /^[a-zA-Z][a-zA-Z0-9_]{0,63}$/.test(tenruslField) ? tenruslField : undefined; }
/** Internal messages are never passed through to public error responses. */
export class TenRuslError extends Error {
  readonly code: TenRuslErrorCode;
  readonly statusCode: number;
  readonly hint?: string;
  readonly field?: string;
  readonly received?: string;
  readonly messageKey: TenRuslTranslationKey;
  constructor(tenruslMessage: string, tenruslCode: TenRuslErrorCode = 'INTERNAL_ERROR', _tenruslStatus = 500, tenruslHint?: string, tenruslField?: string, _tenruslReceived?: string, tenruslKey?: TenRuslTranslationKey) {
    super(tenruslMessage);
    this.name = 'TenRuslError';
    this.code = Object.hasOwn(TENRUSL_ERROR_STATUS, tenruslCode) ? tenruslCode : 'INTERNAL_ERROR';
    this.statusCode = TENRUSL_ERROR_STATUS[this.code];
    this.hint = tenruslHint;
    this.field = tenruslSafeField(tenruslField);
    this.messageKey = this.statusCode >= 500 ? TENRUSL_ERROR_KEYS[this.code] : tenruslKey ?? TENRUSL_ERROR_KEYS[this.code];
  }
  toApiError(tenruslLanguage: TenRuslSupportedLanguage = 'id'): TenRuslApiErrorDetail {
    return tenruslErrorDetail(this.code, this.field, tenruslLanguage, this.messageKey);
  }
}
export function tenruslErrorDetail(tenruslCode: TenRuslErrorCode, tenruslField?: string, tenruslLanguage: TenRuslSupportedLanguage = 'id', tenruslKey?: TenRuslTranslationKey): TenRuslApiErrorDetail {
  const tenruslSafeCode = Object.hasOwn(TENRUSL_ERROR_STATUS, tenruslCode) ? tenruslCode : 'INTERNAL_ERROR';
  const tenruslSafeKey = TENRUSL_ERROR_STATUS[tenruslSafeCode] >= 500 ? TENRUSL_ERROR_KEYS[tenruslSafeCode] : tenruslKey ?? TENRUSL_ERROR_KEYS[tenruslSafeCode];
  const tenruslSafe = TENRUSL_ERROR_STATUS[tenruslSafeCode] < 500 ? tenruslSafeField(tenruslField) : undefined;
  return { code: tenruslSafeCode, message: tenruslTranslate(tenruslSafeKey, tenruslLanguage), ...(tenruslSafe ? { field: tenruslSafe } : {}), ...(TENRUSL_ERROR_STATUS[tenruslSafeCode] >= 500 || tenruslSafeCode === 'RATE_LIMITED' ? { hint: tenruslTranslate('retry_later', tenruslLanguage) } : {}) };
}
export class TenRuslValidationError extends TenRuslError {
  constructor(tenruslMessage: string, tenruslField?: string, tenruslReceived?: string, tenruslCode: 'VALIDATION_ERROR' | 'INVALID_PARAMETER' | 'MISSING_PARAMETER' = 'VALIDATION_ERROR', tenruslKey?: TenRuslTranslationKey) {
    super(tenruslMessage, tenruslCode, 400, undefined, tenruslField, tenruslReceived, tenruslKey); this.name = 'TenRuslValidationError';
  }
}
export class TenRuslNotFoundError extends TenRuslError { constructor(tenruslMessage: string, tenruslField?: string) { super(tenruslMessage, 'NOT_FOUND', 404, undefined, tenruslField); this.name = 'TenRuslNotFoundError'; } }
export class TenRuslMethodNotAllowedError extends TenRuslError { constructor(_tenruslMethod: string) { super('Method not allowed', 'METHOD_NOT_ALLOWED', 405); this.name = 'TenRuslMethodNotAllowedError'; } }
export class TenRuslRateLimitError extends TenRuslError { constructor(_tenruslLimit: number, _tenruslWindowMs: number) { super('Rate limited', 'RATE_LIMITED', 429); this.name = 'TenRuslRateLimitError'; } }
export class TenRuslInternalError extends TenRuslError { constructor(tenruslMessage = 'Internal error') { super(tenruslMessage, 'INTERNAL_ERROR', 500); this.name = 'TenRuslInternalError'; } }
export function tenruslCreateMissingParameterError(tenruslField: string): TenRuslValidationError { return new TenRuslValidationError('Missing parameter', tenruslField, undefined, 'MISSING_PARAMETER'); }
export function tenruslCreateInvalidParameterError(tenruslMessage: string, tenruslField: string, tenruslReceived?: string): TenRuslValidationError { return new TenRuslValidationError(tenruslMessage, tenruslField, tenruslReceived, 'INVALID_PARAMETER'); }
export function tenruslCreateInvalidIdError(tenruslType: string, _tenruslReceived: string): TenRuslValidationError { return new TenRuslValidationError('Invalid ID', `${tenruslType}_id`, undefined, 'INVALID_PARAMETER', 'invalid_id'); }
export function tenruslCreateParentMismatchError(_tenruslChild: string, tenruslParent: string): TenRuslValidationError { return new TenRuslValidationError('Parent mismatch', tenruslParent, undefined, 'INVALID_PARAMETER', 'parent_mismatch'); }
export function tenruslCreateNotFoundError(tenruslType: string, _tenruslId: string): TenRuslNotFoundError { return new TenRuslNotFoundError('Entity not found', `${tenruslType.toLowerCase()}_id`); }
export function tenruslSanitizeError(tenruslError: unknown, tenruslLanguage: TenRuslSupportedLanguage = 'id'): TenRuslApiErrorDetail { return tenruslError instanceof TenRuslError ? tenruslError.toApiError(tenruslLanguage) : tenruslErrorDetail('INTERNAL_ERROR', undefined, tenruslLanguage); }
export function tenruslGetStatusCodeFromError(tenruslError: unknown): number { return tenruslError instanceof TenRuslError ? tenruslError.statusCode : 500; }
/** Safe diagnostic summary: no raw exception message, path, credentials or stack. */
export function tenruslFormatErrorForLogging(tenruslError: unknown): string { return tenruslError instanceof TenRuslError ? `[TenRuslError] ${tenruslError.code} (${tenruslError.statusCode})` : '[TenRuslError] INTERNAL_ERROR (500)'; }
export { TenRuslValidationError as ValidationError, TenRuslNotFoundError as NotFoundError, TenRuslMethodNotAllowedError as MethodNotAllowedError, TenRuslRateLimitError as RateLimitError, TenRuslInternalError as InternalError, tenruslCreateMissingParameterError as createMissingParameterError, tenruslCreateInvalidParameterError as createInvalidParameterError, tenruslCreateInvalidIdError as createInvalidIdError, tenruslCreateParentMismatchError as createParentMismatchError, tenruslCreateNotFoundError as createNotFoundError, tenruslSanitizeError as sanitizeError, tenruslGetStatusCodeFromError as getStatusCodeFromError, tenruslFormatErrorForLogging as formatErrorForLogging };
