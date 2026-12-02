import { normaliseError, type Catalogue, type Category, type Context, type Disclosure } from '@nuxt-layers/error-normalisation'
import { ClockError, type ClockErrorCode } from './core'

const categories: Record<ClockErrorCode, Category> = {
  CLOCK_INVALID_CONFIG: 'invalid',
  CLOCK_INVALID_PATTERN: 'invalid',
  CLOCK_INVALID_INPUT: 'invalid',
  CLOCK_INVALID_TIME_ZONE: 'invalid',
  CLOCK_AMBIGUOUS_LOCAL_TIME: 'conflict',
  CLOCK_NONEXISTENT_LOCAL_TIME: 'invalid',
  CLOCK_INCOMPATIBLE_TYPES: 'invalid',
  CLOCK_UNSUPPORTED_OPERATION: 'invalid',
}
const catalogue: Catalogue = {
  schemaVersion: 1, source: 'clock', revision: '1',
  definitions: [
    ...Object.entries(categories).map(([code, category]) => ({
      inputCode: code, code, category, messageKey: 'clock.error.' + code.toLowerCase(),
      retry: 'no' as const, severity: 'warning' as const,
    })),
    { inputCode: 'CLOCK_PROVIDER_UNAVAILABLE', code: 'CLOCK_PROVIDER_UNAVAILABLE', category: 'unavailable',
      messageKey: 'clock.error.provider-unavailable', retry: 'conditional', severity: 'error' },
  ],
}

/** Source-owned code extraction. Never inspect raw provider text or ClockError.params. */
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
