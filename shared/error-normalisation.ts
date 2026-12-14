import { normaliseError, type Catalogue, type Category, type Context, type Disclosure } from '@nuxt-layers/error-normalisation'
import { ClockError, type ClockErrorCode } from './core'

type Definition = { category: Category; retry: 'no' | 'conditional'; severity: 'warning' | 'error'; messageKey: string }
const rejected = (category: Category, code: string): Definition =>
  ({ category, retry: 'no', severity: 'warning', messageKey: 'clock.error.' + code.toLowerCase() })

/** Source-owned definitions for every public ClockErrorCode (catalogue revision 1). */
const definitions: Record<ClockErrorCode, Definition> = {
  CLOCK_INVALID_CONFIG: rejected('invalid', 'CLOCK_INVALID_CONFIG'),
  CLOCK_INVALID_PATTERN: rejected('invalid', 'CLOCK_INVALID_PATTERN'),
  CLOCK_INVALID_INPUT: rejected('invalid', 'CLOCK_INVALID_INPUT'),
  CLOCK_INVALID_TIME_ZONE: rejected('invalid', 'CLOCK_INVALID_TIME_ZONE'),
  CLOCK_AMBIGUOUS_LOCAL_TIME: rejected('conflict', 'CLOCK_AMBIGUOUS_LOCAL_TIME'),
  CLOCK_NONEXISTENT_LOCAL_TIME: rejected('invalid', 'CLOCK_NONEXISTENT_LOCAL_TIME'),
  CLOCK_INCOMPATIBLE_TYPES: rejected('invalid', 'CLOCK_INCOMPATIBLE_TYPES'),
  CLOCK_UNSUPPORTED_OPERATION: rejected('invalid', 'CLOCK_UNSUPPORTED_OPERATION'),
  CLOCK_PROVIDER_UNAVAILABLE: { category: 'unavailable', retry: 'conditional', severity: 'error', messageKey: 'clock.error.provider-unavailable' },
}

const catalogue: Catalogue = {
  schemaVersion: 1, source: 'clock', revision: '1',
  definitions: Object.entries(definitions).map(([code, definition]) => ({ inputCode: code, code, ...definition })),
}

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
  return normaliseError(raw, code, catalogue, context, disclosure)
}
