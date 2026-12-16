import { normaliseError, type Catalogue, type Category, type Context, type Disclosure } from '@nuxt-layers/error-normalisation'
import { ClockError, type ClockErrorCode } from './core'

type Definition = { category: Category; retry: 'no' | 'conditional'; severity: 'warning' | 'error'; messageKey: string }
/** `clock.error.` + the code without its CLOCK_ prefix, in kebab case. */
const messageKey = (code: ClockErrorCode) => 'clock.error.' + code.slice('CLOCK_'.length).toLowerCase().replaceAll('_', '-')
const define = (code: ClockErrorCode, category: Category, retry: Definition['retry'] = 'no'): Definition =>
  ({ category, retry, severity: retry === 'no' ? 'warning' : 'error', messageKey: messageKey(code) })

/** Source-owned definitions for every public ClockErrorCode (catalogue revision 2). */
const definitions: Record<ClockErrorCode, Definition> = {
  CLOCK_INVALID_CONFIG: define('CLOCK_INVALID_CONFIG', 'invalid'),
  CLOCK_INVALID_PATTERN: define('CLOCK_INVALID_PATTERN', 'invalid'),
  CLOCK_INVALID_INPUT: define('CLOCK_INVALID_INPUT', 'invalid'),
  CLOCK_INVALID_TIME_ZONE: define('CLOCK_INVALID_TIME_ZONE', 'invalid'),
  CLOCK_AMBIGUOUS_LOCAL_TIME: define('CLOCK_AMBIGUOUS_LOCAL_TIME', 'conflict'),
  CLOCK_NONEXISTENT_LOCAL_TIME: define('CLOCK_NONEXISTENT_LOCAL_TIME', 'invalid'),
  CLOCK_INCOMPATIBLE_TYPES: define('CLOCK_INCOMPATIBLE_TYPES', 'invalid'),
  CLOCK_UNSUPPORTED_OPERATION: define('CLOCK_UNSUPPORTED_OPERATION', 'invalid'),
  CLOCK_OUT_OF_RANGE: define('CLOCK_OUT_OF_RANGE', 'invalid'),
  CLOCK_PROVIDER_UNAVAILABLE: define('CLOCK_PROVIDER_UNAVAILABLE', 'unavailable', 'conditional'),
  CLOCK_UNAUTHENTICATED: define('CLOCK_UNAUTHENTICATED', 'unauthenticated', 'conditional'),
  CLOCK_FORBIDDEN: define('CLOCK_FORBIDDEN', 'forbidden'),
  CLOCK_AUTHORISATION_UNAVAILABLE: define('CLOCK_AUTHORISATION_UNAVAILABLE', 'unavailable', 'conditional'),
}

export const clockErrorCatalogue: Catalogue = {
  schemaVersion: 1, source: 'clock', revision: '2',
  definitions: Object.entries(definitions).map(([code, definition]) => Object.freeze({ inputCode: code, code, ...definition })),
}
Object.freeze(clockErrorCatalogue.definitions)
Object.freeze(clockErrorCatalogue)

/** The interface message key for a Clock error code, or undefined for an unknown code. */
export function clockErrorMessageKey(code: unknown): string | undefined {
  return typeof code === 'string' && Object.hasOwn(definitions, code) ? definitions[code as ClockErrorCode].messageKey : undefined
}

/**
 * Source-owned code extraction. Never inspect raw provider text or ClockError.params.
 * `source: 'provider-unavailable'` remains supported for callers that classify a
 * provider failure themselves; Clock now raises CLOCK_PROVIDER_UNAVAILABLE directly.
 */
export function normaliseClockFailure(raw: unknown, context: Context = {}, disclosure: Disclosure = {}, source?: 'provider-unavailable') {
  let code: unknown
  if (source === 'provider-unavailable') code = 'CLOCK_PROVIDER_UNAVAILABLE'
  else {
    try {
      if (raw instanceof ClockError) code = Object.getOwnPropertyDescriptor(raw, 'code')?.value
    } catch { /* hostile error remains unclassified */ }
  }
  return normaliseError(raw, code, clockErrorCatalogue, context, disclosure)
}
