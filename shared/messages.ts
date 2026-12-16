import enGB from '../i18n/en-GB.json'

/** Clock's source-owned interface messages, keyed by stable `clock.*` message key. */
export type ClockMessages = Readonly<Record<string, string>>
export type ClockMessageParams = Readonly<Record<string, string | number>>

/** The source `en-GB` catalogue, the initial locale and final fallback. */
export const clockMessages: ClockMessages = Object.freeze({ ...enGB })

const key = /^clock\.[A-Za-z0-9_.-]+$/
const placeholder = /\{([A-Za-z][A-Za-z0-9]*)\}/g

/**
 * Resolve Clock messages with host-supplied translations or overrides applied
 * after the source defaults. Only `clock.*` keys may be overridden, and only
 * with strings. A missing key renders as the key itself, so a gap is visible
 * rather than silently blank. Parameters are substituted as plain text.
 */
export function createClockMessages(overrides: Readonly<Record<string, unknown>> = {}) {
  const catalogue: Record<string, string> = { ...clockMessages }
  for (const [name, text] of Object.entries(overrides ?? {})) {
    if (key.test(name) && typeof text === 'string') catalogue[name] = text
  }
  return (messageKey: string, params: ClockMessageParams = {}): string => {
    const text = catalogue[messageKey]
    if (text === undefined) return messageKey
    return text.replace(placeholder, (match, name: string) => Object.hasOwn(params, name) ? String(params[name]) : match)
  }
}

/** Resolve the requested locale, its language, then source en-GB, with explicit overrides last. */
export function createLocalisedClockMessages(locale: string, catalogues: Readonly<Record<string, Readonly<Record<string, unknown>>>> = {}, overrides: Readonly<Record<string, unknown>> = {}) {
  let requested: string
  try { requested = Intl.getCanonicalLocales(locale)[0] ?? 'en-GB' } catch { requested = 'en-GB' }
  const language = requested.split('-')[0]!
  return createClockMessages({ ...catalogues['en-GB'], ...catalogues[language], ...catalogues[requested], ...overrides })
}
