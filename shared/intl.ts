import './temporal'
import { fail } from './core'

/**
 * Bounded cache of Intl formatters. Keys hold only locales and options, never values or
 * viewers, so sharing a formatter between requests and tenants discloses nothing.
 */
const limit = 256
const cache = new Map<string, unknown>()

function cached<T>(key: string, create: () => T): T {
  const hit = cache.get(key)
  if (hit !== undefined) {
    cache.delete(key)
    cache.set(key, hit)
    return hit as T
  }
  const made = create()
  cache.set(key, made)
  if (cache.size > limit) cache.delete(cache.keys().next().value!)
  return made
}

/** Number of cached formatters; never more than 256. */
export function formatterCacheSize(): number {
  return cache.size
}

export function dateTimeFormat(locale: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  return cached('dtf|' + locale + '|' + JSON.stringify(options), () => new Intl.DateTimeFormat(locale, options))
}

export function relativeTimeFormat(locale: string, options: Intl.RelativeTimeFormatOptions): Intl.RelativeTimeFormat {
  return cached('rtf|' + locale + '|' + JSON.stringify(options), () => new Intl.RelativeTimeFormat(locale, options))
}

type DurationFormatter = { format(duration: unknown): string }
type DurationFormatConstructor = new (locale: string, options: { style: string }) => DurationFormatter
export function durationFormat(locale: string, style: string): DurationFormatter {
  const DurationFormat = (Intl as unknown as { DurationFormat: DurationFormatConstructor }).DurationFormat
  return cached('df|' + locale + '|' + style, () => new DurationFormat(locale, { style }))
}

/**
 * The locale formatting actually uses. A requested BCP 47 tag is matched against the runtime's
 * supported locales by removing subtags from the end; if none matches, the fallback is used,
 * and failing that `en-GB`. An invalid or oversized tag fails with CLOCK_INVALID_CONFIG.
 */
export function resolveLocale(requested: string = 'en-GB', fallback: string = 'en-GB'): string {
  if (typeof requested !== 'string' || !requested || requested.length > 64) return fail('CLOCK_INVALID_CONFIG')
  let tag: string
  try { tag = Intl.getCanonicalLocales(requested)[0]! }
  catch { return fail('CLOCK_INVALID_CONFIG') }
  return cached('locale|' + tag + '|' + fallback, () => {
    if (Intl.DateTimeFormat.supportedLocalesOf([tag], { localeMatcher: 'lookup' }).length)
      return new Intl.DateTimeFormat(tag, { localeMatcher: 'lookup' }).resolvedOptions().locale
    if (fallback !== tag && fallback !== 'en-GB') return resolveLocale(fallback, 'en-GB')
    return 'en-GB'
  })
}
