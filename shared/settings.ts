import declarations from '../settings/declarations.json'
import { ClockError, createClock, formatPattern, parse, type ClockSettings, type DisplayCalendar, type HourCycle } from './core'

/** The effective presentation preferences a host resolves for a viewer and passes to Clock. */
export type ClockPreferences = {
  locale: string
  timeZone: string
  hourCycle: HourCycle
  firstDayOfWeek: number
  calendar: DisplayCalendar
  datePattern: string
  timePattern: string
  dateTimePattern: string
}
export type ClockSettingDeclaration = (typeof declarations)['settings'][number]

/** Clock's declared settings for Configuration, published as `settings/declarations.json`. */
function freezeDeclaration<T>(value: T): T {
  if (value !== null && typeof value === 'object') {
    for (const child of Object.values(value)) freezeDeclaration(child)
    Object.freeze(value)
  }
  return value
}
export const clockSettingDeclarations = freezeDeclaration(declarations)

const preference = (key: string) => declarations.settings.find(setting => setting.key === `clock.${key}`)!.default
/** Clock's own defaults, the last level of precedence. */
export const clockPreferenceDefaults: Readonly<ClockPreferences> = Object.freeze({
  locale: preference('locale') as string,
  timeZone: preference('timeZone') as string,
  hourCycle: preference('hourCycle') as HourCycle,
  firstDayOfWeek: preference('firstDayOfWeek') as number,
  calendar: preference('calendar') as DisplayCalendar,
  datePattern: preference('datePattern') as string,
  timePattern: preference('timePattern') as string,
  dateTimePattern: preference('dateTimePattern') as string,
})

const keys = Object.keys(clockPreferenceDefaults) as (keyof ClockPreferences)[]
const samples = { datePattern: ['date', '2026-11-30'], timePattern: ['time', '12:30:00'], dateTimePattern: ['localDateTime', '2026-11-30T12:30:00'] } as const

/**
 * Validate effective preferences exactly as Clock and Configuration must, applying Clock's
 * defaults to missing values. Any invalid value fails with CLOCK_INVALID_CONFIG and nothing
 * is partly applied. Unknown keys are refused.
 */
export function validateClockPreferences(values: Partial<ClockPreferences> = {}): ClockPreferences {
  if (!values || typeof values !== 'object' || Array.isArray(values)) throw new ClockError('CLOCK_INVALID_CONFIG')
  if (Object.keys(values).some(key => !keys.includes(key as keyof ClockPreferences))) throw new ClockError('CLOCK_INVALID_CONFIG')
  const effective = { ...clockPreferenceDefaults } as ClockPreferences
  for (const key of keys) if (values[key] !== undefined) (effective as Record<string, unknown>)[key] = values[key]
  try {
    const settings: ClockSettings = { locale: effective.locale, timeZone: effective.timeZone, hourCycle: effective.hourCycle, firstDayOfWeek: effective.firstDayOfWeek, calendar: effective.calendar }
    createClock(settings)
    for (const [key, [kind, sample]] of Object.entries(samples)) {
      const pattern = effective[key as keyof typeof samples]
      if (typeof pattern !== 'string' || pattern.length > 128) throw new ClockError('CLOCK_INVALID_CONFIG')
      formatPattern(parse(kind, sample), pattern)
    }
  } catch { throw new ClockError('CLOCK_INVALID_CONFIG') }
  return effective
}

/** Validate one declared setting value, as Configuration does before accepting it. */
export function validateClockSetting(key: string, value: unknown): void {
  if (key === 'clock.diagnostics.route') {
    if (typeof value !== 'boolean') throw new ClockError('CLOCK_INVALID_CONFIG')
    return
  }
  if (value === undefined || typeof key !== 'string' || !key.startsWith('clock.') || !keys.includes(key.slice(6) as keyof ClockPreferences)) throw new ClockError('CLOCK_INVALID_CONFIG')
  validateClockPreferences({ [key.slice(6)]: value })
}

/** Source-owner validation callback for Configuration's governed declaration API. */
export function createClockSettingValidator(key: string): (context: { value: unknown }) => Promise<boolean> {
  if (!clockSettingDeclarations.settings.some(setting => setting.key === key)) throw new ClockError('CLOCK_INVALID_CONFIG')
  return async ({ value }) => {
    try { validateClockSetting(key, value); return true }
    catch (error) { if (error instanceof ClockError && error.code === 'CLOCK_INVALID_CONFIG') return false; throw error }
  }
}
