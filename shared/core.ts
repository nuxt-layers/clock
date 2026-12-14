import { formatPattern, parsePattern } from './pattern'
import { ianaZones } from './time-zones'
export { formatPattern, parsePattern } from './pattern'
export type { PatternKind, PatternOptions } from './pattern'
import { formatInterchange, parseInterchangeAt, type InterchangeFormat } from './interchange'
export { formatInterchange }
export type { InterchangeFormat }
import './temporal'
import { dateTimeFormat, resolveLocale } from './intl'
import * as more from './temporal-more'
export { resolveLocale } from './intl'
export { calendarDifference, calendarFacts, civilDay, compareDurations, contains, describeZone, formatDuration, formatRange, formatRelative, htmlDateTime, intersect, intervalLength, isValidDuration, isValidInterval, negateDuration, overlaps, parseDuration, parseInterval, periodOf, round, runtimeZoneHint, serialiseDuration, serialiseInterval, totalDuration, transition } from './temporal-more'
export type { CalendarFacts, CalendarUnit, Duration, DurationCategory, DurationStyle, Interval, IntervalKind, PeriodUnit, RelativeOptions, RelativeUnit, RoundingMode, RoundingUnit, ZoneDescription } from './temporal-more'

export type Instant = string
export type CalendarDate = string
export type ClockTime = string
export type LocalDateTime = string
export type ZonedDateTime = string
export type TemporalKind = 'instant' | 'date' | 'time' | 'localDateTime' | 'zonedDateTime'
export type Value = { kind: TemporalKind; value: string }
export type Disambiguation = 'reject' | 'earlier' | 'later' | 'compatible'
export type DateUnits = { years?: number; months?: number; weeks?: number; days?: number }
export type TimeUnits = { hours?: number; minutes?: number; seconds?: number }
export type ArithmeticOptions = { disambiguation?: Disambiguation }
/** Calendars supported for presentation only; parsing and arithmetic always use the ISO calendar. */
export type DisplayCalendar = 'gregory' | 'buddhist' | 'japanese' | 'roc' | 'persian' | 'hebrew' | 'islamic-umalqura'
export const displayCalendars: readonly DisplayCalendar[] = Object.freeze(['gregory', 'buddhist', 'japanese', 'roc', 'persian', 'hebrew', 'islamic-umalqura'])
export type HourCycle = 'h11' | 'h12' | 'h23' | 'h24'
export type DisplayOptions = { locale?: string; timeZone?: string; hourCycle?: HourCycle; calendar?: DisplayCalendar; dateStyle?: 'full' | 'long' | 'medium' | 'short'; timeStyle?: 'full' | 'long' | 'medium' | 'short' }
export type ClockPort = { now(): string }
/** firstDayOfWeek: 1 (Monday, the ISO 8601 default) to 7 (Sunday). */
export type ClockSettings = Pick<DisplayOptions, 'locale' | 'timeZone' | 'hourCycle' | 'calendar'> & { firstDayOfWeek?: number }
export type ReadingSource = 'host-provider' | 'system-clock'
export type Reading = { readonly instant: Instant; readonly source: ReadingSource; readonly assurance: 'not-verified' }
export type ClockErrorCode = 'CLOCK_INVALID_CONFIG' | 'CLOCK_INVALID_PATTERN' | 'CLOCK_INVALID_INPUT' | 'CLOCK_INVALID_TIME_ZONE' | 'CLOCK_AMBIGUOUS_LOCAL_TIME' | 'CLOCK_NONEXISTENT_LOCAL_TIME' | 'CLOCK_INCOMPATIBLE_TYPES' | 'CLOCK_UNSUPPORTED_OPERATION' | 'CLOCK_OUT_OF_RANGE' | 'CLOCK_PROVIDER_UNAVAILABLE' | 'CLOCK_UNAUTHENTICATED' | 'CLOCK_FORBIDDEN' | 'CLOCK_AUTHORISATION_UNAVAILABLE'

export class ClockError extends Error {
  constructor(public readonly code: ClockErrorCode, public readonly params: Record<string, string | number> = {}) {
    super(code)
    this.name = 'ClockError'
  }
}
export const fail = (code: ClockErrorCode): never => { throw new ClockError(code) }
const d = '(?!0000)[0-9]{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12][0-9]|3[01])'
const t = '(?:[01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9](?:\\.[0-9]{1,9})?'
const patterns: Record<TemporalKind, RegExp> = {
  date: new RegExp('^' + d + '$'),
  time: new RegExp('^' + t + '$'),
  localDateTime: new RegExp('^' + d + 'T' + t + '$'),
  instant: new RegExp('^' + d + 'T' + t + 'Z$'),
  zonedDateTime: new RegExp('^' + d + 'T' + t + '[+-](?:[01][0-9]|2[0-3]):[0-5][0-9]\\[[A-Za-z0-9_+./-]+\\]$'),
}
/**
 * True only for an IANA zone name the runtime knows, spelt exactly as the runtime spells it.
 * Links (`Europe/Kiev`), `UTC` and `Etc/*` are accepted; offsets, empty strings, other
 * letter cases and non-strings are not. Never throws.
 */
export function isValidTimeZone(timeZone: string): boolean {
  if (typeof timeZone !== 'string' || !timeZone || timeZone.length > 64 || !/^[A-Za-z]/.test(timeZone)) return false
  try { return new Temporal.ZonedDateTime(0n, timeZone).timeZoneId === timeZone }
  catch { return false }
}
let zoneList: readonly string[] | undefined
/**
 * Sorted IANA primary Area/Location zones plus `UTC`, from Clock's fixed list (shared/time-zones.ts)
 * rather than the engine's, so every runtime spells them the same. Links are not listed. Never throws.
 */
export function timeZones(): readonly string[] {
  return zoneList ??= Object.freeze(ianaZones.filter(isValidTimeZone))
}
export function zone(name: string): string {
  return isValidTimeZone(name) ? name : fail('CLOCK_INVALID_TIME_ZONE')
}
export function object(kind: TemporalKind, input: string) {
  switch (kind) {
    case 'instant': return Temporal.Instant.from(input)
    case 'date': return Temporal.PlainDate.from(input, { overflow: 'reject' })
    case 'time': return Temporal.PlainTime.from(input, { overflow: 'reject' })
    case 'localDateTime': return Temporal.PlainDateTime.from(input, { overflow: 'reject' })
    case 'zonedDateTime': return Temporal.ZonedDateTime.from(input, { offset: 'reject', disambiguation: 'reject' })
  }
}
export function parse(kind: TemporalKind, input: string): Value {
  if (typeof input !== 'string' || !patterns[kind]?.test(input)) return fail('CLOCK_INVALID_INPUT')
  try {
    if (kind === 'zonedDateTime') zone(input.slice(input.lastIndexOf('[') + 1, -1))
    object(kind, input)
    return { kind, value: input }
  } catch (e) {
    if (e instanceof ClockError) throw e
    return fail('CLOCK_INVALID_INPUT')
  }
}
export function isValid(kind: TemporalKind, input: string): boolean {
  try { parse(kind, input); return true } catch { return false }
}
/**
 * A value computed by Clock: years outside 0001–9999 (Temporal writes them as `0000`
 * or with six signed digits) fail with CLOCK_OUT_OF_RANGE rather than invalid input.
 */
export function computed(kind: TemporalKind, text: string): Value {
  if (/^(?:[+-]\d{6}|0000)/.test(text)) return fail('CLOCK_OUT_OF_RANGE')
  return parse(kind, text)
}
/** Map a non-Clock exception from Temporal arithmetic: a RangeError means the result left Temporal's range. */
export function rethrow(e: unknown, otherwise: ClockErrorCode): never {
  if (e instanceof ClockError) throw e
  return fail(e instanceof RangeError ? 'CLOCK_OUT_OF_RANGE' : otherwise)
}
export const checked = (v: Value): Value => {
  if (!v || typeof v !== 'object') return fail('CLOCK_INVALID_INPUT')
  return parse(v.kind, v.value)
}
export const serialise = (v: Value): string => checked(v).value
export function toZone(value: Instant, timeZone: string): ZonedDateTime {
  parse('instant', value)
  const validatedZone = zone(timeZone)
  try {
    return computed('zonedDateTime', Temporal.Instant.from(value).toZonedDateTimeISO(validatedZone).toString()).value
  } catch (e) { return rethrow(e, 'CLOCK_INVALID_INPUT') }
}
export function toInstant(value: ZonedDateTime): Instant {
  parse('zonedDateTime', value)
  try {
    return computed('instant', Temporal.ZonedDateTime.from(value).toInstant().toString()).value
  } catch (e) { return rethrow(e, 'CLOCK_INVALID_INPUT') }
}
export function resolveLocal(local: LocalDateTime, timeZone: string, disambiguation: Disambiguation = 'reject'): ZonedDateTime {
  parse('localDateTime', local)
  zone(timeZone)
  if (!['reject', 'earlier', 'later', 'compatible'].includes(disambiguation)) return fail('CLOCK_INVALID_INPUT')
  const dt = Temporal.PlainDateTime.from(local)
  const fields = { timeZone, year: dt.year, month: dt.month, day: dt.day, hour: dt.hour, minute: dt.minute, second: dt.second, millisecond: dt.millisecond, microsecond: dt.microsecond, nanosecond: dt.nanosecond }
  try {
    if (disambiguation === 'reject') {
      const early = Temporal.ZonedDateTime.from(fields, { disambiguation: 'earlier' })
      const late = Temporal.ZonedDateTime.from(fields, { disambiguation: 'later' })
      if (!early.toPlainDateTime().equals(dt) || !late.toPlainDateTime().equals(dt)) return fail('CLOCK_NONEXISTENT_LOCAL_TIME')
      if (early.epochNanoseconds !== late.epochNanoseconds) return fail('CLOCK_AMBIGUOUS_LOCAL_TIME')
    }
    return computed('zonedDateTime', Temporal.ZonedDateTime.from(fields, { disambiguation }).toString()).value
  } catch (e) { return rethrow(e, 'CLOCK_INVALID_INPUT') }
}
/** Signed integer units of one category, or a duration of one category. */
export type Amount = DateUnits | TimeUnits | more.Duration
function amount(input: Amount): { date: boolean; time: boolean; units: DateUnits | TimeUnits | Temporal.Duration } {
  if (more.isDuration(input)) {
    const duration = more.durationObject(input)
    return { date: input.category === 'calendar', time: input.category === 'elapsed', units: duration }
  }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return fail('CLOCK_UNSUPPORTED_OPERATION')
  const keys = Object.keys(input)
  const dates = ['years', 'months', 'weeks', 'days']
  const times = ['hours', 'minutes', 'seconds']
  if (!keys.length || keys.some(k => ![...dates, ...times].includes(k) || !Number.isSafeInteger((input as Record<string, number>)[k]))) return fail('CLOCK_UNSUPPORTED_OPERATION')
  const date = keys.some(k => dates.includes(k))
  const time = keys.some(k => times.includes(k))
  if (date && time) return fail('CLOCK_UNSUPPORTED_OPERATION')
  return { date, time, units: input as DateUnits | TimeUnits }
}
export function add(value: Value, amountToAdd: Amount, options: ArithmeticOptions = {}): Value {
  checked(value)
  const { date, time, units } = amount(amountToAdd)
  if ((value.kind === 'date' && time) || (value.kind === 'time' && date) || (value.kind === 'instant' && date)) return fail('CLOCK_UNSUPPORTED_OPERATION')
  try {
    let result: string
    switch (value.kind) {
      case 'date': result = Temporal.PlainDate.from(value.value).add(units as DateUnits, { overflow: 'constrain' }).toString(); break
      case 'time': result = Temporal.PlainTime.from(value.value).add(units as TimeUnits).toString(); break
      case 'instant': result = Temporal.Instant.from(value.value).add(units as TimeUnits).toString(); break
      case 'localDateTime': result = Temporal.PlainDateTime.from(value.value).add(units, { overflow: 'constrain' }).toString(); break
      case 'zonedDateTime': {
        const z = Temporal.ZonedDateTime.from(value.value)
        if (time) {
          const moved = computed('instant', z.toInstant().add(units as TimeUnits).toString()).value
          result = Temporal.Instant.from(moved).toZonedDateTimeISO(z.timeZoneId).toString()
        } else {
          const local = Temporal.PlainDateTime.from(z.toPlainDateTime().add(units as DateUnits, { overflow: 'constrain' }))
          result = resolveLocal(computed('localDateTime', local.toString()).value, z.timeZoneId, options.disambiguation ?? 'reject')
        }
      }
    }
    return computed(value.kind, result)
  } catch (e) { return rethrow(e, 'CLOCK_UNSUPPORTED_OPERATION') }
}
export type ElapsedUnit = 'hours' | 'minutes' | 'seconds' | 'milliseconds'
export const nanosPer: Record<ElapsedUnit, bigint> = { hours: 3_600_000_000_000n, minutes: 60_000_000_000n, seconds: 1_000_000_000n, milliseconds: 1_000_000n }
export function epochNanos(v: Value): bigint {
  checked(v)
  try {
    if (v.kind === 'instant') return Temporal.Instant.from(v.value).epochNanoseconds
    if (v.kind === 'zonedDateTime') return (object(v.kind, v.value) as Temporal.ZonedDateTime).epochNanoseconds
  } catch { return fail('CLOCK_INVALID_INPUT') }
  return fail('CLOCK_INCOMPATIBLE_TYPES')
}
/** Elapsed time from `a` to `b` in whole units, truncated towards zero; negative when `b` is before `a`. */
export function difference(a: Value, b: Value, unit: ElapsedUnit): number {
  if (!Object.hasOwn(nanosPer, unit)) return fail('CLOCK_UNSUPPORTED_OPERATION')
  if (a?.kind !== b?.kind) { checked(a); checked(b); return fail('CLOCK_INCOMPATIBLE_TYPES') }
  return Number((epochNanos(b) - epochNanos(a)) / nanosPer[unit])
}
/** The instant halfway between two instants, to the nanosecond; an odd nanosecond rounds to the earlier instant. */
export function midpoint(a: Value, b: Value): Value {
  if (a?.kind !== 'instant' || b?.kind !== 'instant') { checked(a); checked(b); return fail('CLOCK_INCOMPATIBLE_TYPES') }
  const sum = epochNanos(a) + epochNanos(b)
  const half = sum / 2n - (sum < 0n && sum % 2n !== 0n ? 1n : 0n)
  return parse('instant', Temporal.Instant.fromEpochNanoseconds(half).toString())
}
export function compare(a: Value, b: Value): -1 | 0 | 1 {
  checked(a); checked(b)
  if (a.kind !== b.kind) return fail('CLOCK_INCOMPATIBLE_TYPES')
  try {
    const x = object(a.kind, a.value)!
    const y = object(b.kind, b.value)!
    let n: number
    switch (a.kind) {
      case 'date': n = Temporal.PlainDate.compare(x as Temporal.PlainDate, y as Temporal.PlainDate); break
      case 'time': n = Temporal.PlainTime.compare(x as Temporal.PlainTime, y as Temporal.PlainTime); break
      case 'instant': n = Temporal.Instant.compare(x as Temporal.Instant, y as Temporal.Instant); break
      case 'localDateTime': n = Temporal.PlainDateTime.compare(x as Temporal.PlainDateTime, y as Temporal.PlainDateTime); break
      case 'zonedDateTime': n = Temporal.ZonedDateTime.compare(x as Temporal.ZonedDateTime, y as Temporal.ZonedDateTime)
    }
    return Math.sign(n) as -1 | 0 | 1
  } catch (e) {
    if (e instanceof ClockError) throw e
    return fail('CLOCK_INVALID_INPUT')
  }
}
/** Validate display options common to every formatting operation. */
export function displayOptions(options: DisplayOptions): DisplayOptions {
  if (!options || typeof options !== 'object') return fail('CLOCK_INVALID_CONFIG')
  if (options.hourCycle !== undefined && !['h11', 'h12', 'h23', 'h24'].includes(options.hourCycle)) return fail('CLOCK_INVALID_CONFIG')
  if (options.calendar !== undefined && !displayCalendars.includes(options.calendar)) return fail('CLOCK_UNSUPPORTED_OPERATION')
  for (const style of [options.dateStyle, options.timeStyle])
    if (style !== undefined && !['full', 'long', 'medium', 'short'].includes(style)) return fail('CLOCK_INVALID_CONFIG')
  return options
}
/**
 * The Intl options and Temporal object that present a value. Instants and zoned values are
 * presented as instants in an explicit zone, so no result depends on the runtime's own zone.
 */
export function presentation(value: Value, options: DisplayOptions, fallbackLocale = 'en-GB') {
  checked(value)
  displayOptions(options)
  const opts: Intl.DateTimeFormatOptions = { hourCycle: options.hourCycle ?? 'h23', calendar: options.calendar ?? 'gregory' }
  if (options.dateStyle) opts.dateStyle = options.dateStyle
  if (options.timeStyle) opts.timeStyle = options.timeStyle
  if (!opts.dateStyle && !opts.timeStyle) {
    if (value.kind === 'date') opts.dateStyle = 'medium'
    else if (value.kind === 'time') opts.timeStyle = 'medium'
    else { opts.dateStyle = 'medium'; opts.timeStyle = 'short' }
  }
  if (value.kind === 'date') delete opts.timeStyle
  if (value.kind === 'time') delete opts.dateStyle
  const locale = resolveLocale(options.locale ?? fallbackLocale, fallbackLocale)
  let object: Temporal.Instant | Temporal.PlainDate | Temporal.PlainTime | Temporal.PlainDateTime
  switch (value.kind) {
    case 'instant':
      opts.timeZone = zone(options.timeZone ?? 'UTC')
      object = Temporal.Instant.from(value.value)
      break
    case 'zonedDateTime': {
      const z = Temporal.ZonedDateTime.from(value.value)
      opts.timeZone = options.timeZone ? zone(options.timeZone) : z.timeZoneId
      object = z.toInstant()
      break
    }
    case 'date': object = Temporal.PlainDate.from(value.value); break
    case 'time': object = Temporal.PlainTime.from(value.value); break
    default: object = Temporal.PlainDateTime.from(value.value)
  }
  return { locale, opts, object }
}
export function format(value: Value, options: DisplayOptions = {}): string {
  checked(value)
  if (!options || typeof options !== 'object') return fail('CLOCK_INVALID_CONFIG')
  const { locale, opts, object } = presentation(value, options)
  try { return dateTimeFormat(locale, opts).format(object as unknown as Date) }
  catch (e) { return rethrow(e, 'CLOCK_INVALID_CONFIG') }
}
function settingsOf(settings: ClockSettings) {
  if (!settings || typeof settings !== 'object') return fail('CLOCK_INVALID_CONFIG')
  const timeZone = zone(settings.timeZone ?? 'UTC')
  const hourCycle = settings.hourCycle ?? 'h23'
  const calendar = settings.calendar ?? 'gregory'
  const firstDayOfWeek = settings.firstDayOfWeek ?? 1
  if (!['h11', 'h12', 'h23', 'h24'].includes(hourCycle)) return fail('CLOCK_INVALID_CONFIG')
  if (!displayCalendars.includes(calendar)) return fail('CLOCK_INVALID_CONFIG')
  if (!Number.isInteger(firstDayOfWeek) || firstDayOfWeek < 1 || firstDayOfWeek > 7) return fail('CLOCK_INVALID_CONFIG')
  const locale = resolveLocale(settings.locale ?? 'en-GB')
  return { locale, timeZone, hourCycle, calendar, firstDayOfWeek }
}
const systemPort: ClockPort = { now: () => new Date().toISOString() }
export function createClock(settings: ClockSettings = {}, provider?: ClockPort) {
  const { locale, timeZone, hourCycle, calendar, firstDayOfWeek } = settingsOf(settings)
  const port = provider ?? systemPort
  const source: ReadingSource = provider ? 'host-provider' : 'system-clock'
  const now = (): Instant => {
    // A failing provider or invalid reading is a provider failure, not invalid caller input.
    try { return parse('instant', port.now()).value }
    catch { return fail('CLOCK_PROVIDER_UNAVAILABLE') }
  }
  const display = <T extends DisplayOptions>(opts: T): T => ({ locale, hourCycle, calendar, ...opts, timeZone: opts.timeZone ?? timeZone })
  return Object.freeze({
    now,
    read: (): Reading => Object.freeze({ instant: now(), source, assurance: 'not-verified' as const }),
    today: (z: string = timeZone): CalendarDate => {
      const current = now()
      const resolvedZone = zone(z)
      try { return computed('date', Temporal.Instant.from(current).toZonedDateTimeISO(resolvedZone).toPlainDate().toString()).value }
      catch (e) { return rethrow(e, 'CLOCK_INVALID_INPUT') }
    },
    parse, isValid, serialise, toZone, toInstant, resolveLocal, add, compare, formatPattern, parsePattern, formatInterchange, isValidTimeZone, timeZones, difference, midpoint,
    parseDuration: more.parseDuration, isValidDuration: more.isValidDuration, serialiseDuration: more.serialiseDuration, negateDuration: more.negateDuration,
    totalDuration: more.totalDuration, compareDurations: more.compareDurations,
    parseInterval: more.parseInterval, isValidInterval: more.isValidInterval, serialiseInterval: more.serialiseInterval,
    contains: more.contains, overlaps: more.overlaps, intersect: more.intersect, intervalLength: more.intervalLength,
    calendarDifference: more.calendarDifference, calendarFacts: more.calendarFacts, civilDay: more.civilDay, round: more.round,
    transition: more.transition, runtimeZoneHint: more.runtimeZoneHint, htmlDateTime: more.htmlDateTime,
    periodOf: (value: Value, unit: more.PeriodUnit, options: { firstDayOfWeek?: number } = {}) => more.periodOf(value, unit, { firstDayOfWeek, ...options }),
    parseInterchange: (format: InterchangeFormat, input: string | number): Value => parseInterchangeAt(format, input, () => Number(now().slice(0, 4))),
    resolveLocale: (requested: string = locale) => resolveLocale(requested, locale),
    format: (v: Value, opts: DisplayOptions = {}) => {
      if (!opts || typeof opts !== 'object') return fail('CLOCK_INVALID_CONFIG')
      const { locale: used, opts: intl, object } = presentation(v, display(opts), locale)
      try { return dateTimeFormat(used, intl).format(object as unknown as Date) }
      catch (e) { return rethrow(e, 'CLOCK_INVALID_CONFIG') }
    },
    formatRange: (a: Value, b: Value, opts: DisplayOptions = {}) => more.formatRange(a, b, display(opts), locale),
    formatRelative: (v: Value, reference: Value, opts: more.RelativeOptions = {}) => more.formatRelative(v, reference, { locale, ...opts }, locale),
    formatDuration: (d: more.Duration, opts: { locale?: string; style?: more.DurationStyle } = {}) => more.formatDuration(d, { locale, ...opts }, locale),
    describeZone: (z: string, at: Instant, requested: string = locale) => more.describeZone(z, at, requested, locale),
  })
}
/**
 * Explicit provider-required composition. A provider is supplied by the trusted
 * server host; its presence does not certify UTC synchronisation or quality.
 * Never use the implicit system-clock fallback in this mode.
 */
export function createRequiredClock(provider: ClockPort | null | undefined, settings: ClockSettings = {}) {
  if (!provider || typeof provider.now !== 'function') return fail('CLOCK_INVALID_CONFIG')
  return createClock(settings, provider)
}
const systemClock = createClock()
export const now = systemClock.now
export const today = systemClock.today
export const parseInterchange = systemClock.parseInterchange
