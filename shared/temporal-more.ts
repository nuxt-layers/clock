import './temporal'
import {
  checked, compare, computed, epochNanos, fail, isValidTimeZone, nanosPer, parse, presentation, rethrow, zone,
  type DisplayOptions, type ElapsedUnit, type Instant, type Value,
} from './core'
import { dateTimeFormat, durationFormat, relativeTimeFormat, resolveLocale } from './intl'

// ── Durations ────────────────────────────────────────────────────────────────

export type DurationCategory = 'calendar' | 'elapsed'
/** ISO 8601 duration of one category only, with the leading sign of ISO 8601-2. */
export type Duration = { category: DurationCategory; text: string }
export type DurationStyle = 'long' | 'short' | 'narrow' | 'digital'

const n = '(0|[1-9][0-9]*)'
const calendarPattern = new RegExp(`^(-)?P(?:${n}Y)?(?:${n}M)?(?:${n}W)?(?:${n}D)?$`)
const elapsedPattern = new RegExp(`^(-)?PT(?:${n}H)?(?:${n}M)?(?:${n}(?:\\.([0-9]{1,9}))?S)?$`)
// Each component is bounded by the span of years 0001–9999 (3,652,059 days).
const calendarLimits = [9_999n, 119_988n, 521_722n, 3_652_059n]
const elapsedLimits = [87_649_416n, 5_258_964_960n, 315_537_897_600n]
const maxText = 256

type Components = { negative: boolean; values: bigint[]; fraction: string }
function components(text: string): { category: DurationCategory; parts: Components } | undefined {
  if (typeof text !== 'string' || text.length > maxText) return undefined
  const calendar = calendarPattern.exec(text)
  if (calendar && calendar.slice(2, 6).some(part => part !== undefined))
    return { category: 'calendar', parts: { negative: !!calendar[1], values: calendar.slice(2, 6).map(part => BigInt(part ?? 0)), fraction: '' } }
  const elapsed = elapsedPattern.exec(text)
  if (elapsed && elapsed.slice(2, 5).some(part => part !== undefined))
    return { category: 'elapsed', parts: { negative: !!elapsed[1], values: elapsed.slice(2, 5).map(part => BigInt(part ?? 0)), fraction: elapsed[5] ?? '' } }
  return undefined
}

export function parseDuration(text: string): Duration {
  const found = components(text)
  if (!found) return fail('CLOCK_INVALID_INPUT')
  const limits = found.category === 'calendar' ? calendarLimits : elapsedLimits
  if (found.parts.values.some((value, index) => value > limits[index]!)) return fail('CLOCK_INVALID_INPUT')
  return { category: found.category, text }
}
export function isValidDuration(text: string): boolean {
  try { parseDuration(text); return true } catch { return false }
}
export function isDuration(value: unknown): value is Duration {
  return !!value && typeof value === 'object' && 'category' in value && 'text' in value && !('kind' in value)
}
function checkedDuration(duration: Duration): Duration {
  if (!isDuration(duration)) return fail('CLOCK_INVALID_INPUT')
  const parsed = parseDuration(duration.text)
  return parsed.category === duration.category ? parsed : fail('CLOCK_INVALID_INPUT')
}
export function durationObject(duration: Duration): Temporal.Duration {
  const { text } = checkedDuration(duration)
  try { return Temporal.Duration.from(text) } catch (e) { return rethrow(e, 'CLOCK_INVALID_INPUT') }
}
export const serialiseDuration = (duration: Duration): string => checkedDuration(duration).text
export function negateDuration(duration: Duration): Duration {
  const { category, text } = checkedDuration(duration)
  if (text.startsWith('-')) return { category, text: text.slice(1) }
  return { category, text: durationObject(duration).sign === 0 ? text : '-' + text }
}
function elapsedNanos(duration: Duration): bigint {
  const checkedValue = checkedDuration(duration)
  if (checkedValue.category !== 'elapsed') return fail('CLOCK_INCOMPATIBLE_TYPES')
  const { parts } = components(checkedValue.text)!
  const [hours, minutes, seconds] = parts.values as [bigint, bigint, bigint]
  const total = hours * nanosPer.hours + minutes * nanosPer.minutes + seconds * nanosPer.seconds + BigInt(parts.fraction.padEnd(9, '0') || '0')
  return parts.negative ? -total : total
}
/** An elapsed duration in whole units, truncated towards zero. Calendar durations have no fixed length. */
export function totalDuration(duration: Duration, unit: ElapsedUnit): number {
  if (!Object.hasOwn(nanosPer, unit)) return fail('CLOCK_UNSUPPORTED_OPERATION')
  return Number(elapsedNanos(duration) / nanosPer[unit])
}
export function compareDurations(a: Duration, b: Duration): -1 | 0 | 1 {
  const difference = elapsedNanos(a) - elapsedNanos(b)
  return difference < 0n ? -1 : difference > 0n ? 1 : 0
}
function elapsedFromNanos(total: bigint): Duration {
  const negative = total < 0n
  let rest = negative ? -total : total
  const hours = rest / nanosPer.hours; rest %= nanosPer.hours
  const minutes = rest / nanosPer.minutes; rest %= nanosPer.minutes
  const seconds = rest / nanosPer.seconds; rest %= nanosPer.seconds
  const fraction = rest ? '.' + String(rest).padStart(9, '0').replace(/0+$/, '') : ''
  const parts = (hours ? `${hours}H` : '') + (minutes ? `${minutes}M` : '') + (seconds || rest ? `${seconds}${fraction}S` : '')
  return { category: 'elapsed', text: (negative ? '-' : '') + 'PT' + (parts || '0S') }
}

// ── Intervals ────────────────────────────────────────────────────────────────

export type IntervalKind = 'instant' | 'date' | 'localDateTime'
/** Half-open span [start, end) of two values of one kind; start is never after end. */
export type Interval = { kind: IntervalKind; start: string; end: string }
const intervalKinds: readonly string[] = ['instant', 'date', 'localDateTime']

function checkedInterval(interval: Interval): Interval {
  if (!interval || typeof interval !== 'object') return fail('CLOCK_INVALID_INPUT')
  if (!intervalKinds.includes(interval.kind)) return fail('CLOCK_UNSUPPORTED_OPERATION')
  const start = parse(interval.kind, interval.start)
  const end = parse(interval.kind, interval.end)
  if (compare(start, end) > 0) return fail('CLOCK_INVALID_INPUT')
  return { kind: interval.kind, start: interval.start, end: interval.end }
}
export function parseInterval(kind: IntervalKind, text: string): Interval {
  if (!intervalKinds.includes(kind)) return fail('CLOCK_UNSUPPORTED_OPERATION')
  if (typeof text !== 'string' || text.length > maxText) return fail('CLOCK_INVALID_INPUT')
  const parts = text.split('/')
  if (parts.length !== 2) return fail('CLOCK_INVALID_INPUT')
  return checkedInterval({ kind, start: parts[0]!, end: parts[1]! })
}
export function isValidInterval(kind: IntervalKind, text: string): boolean {
  try { parseInterval(kind, text); return true } catch { return false }
}
export const serialiseInterval = (interval: Interval): string => {
  const { start, end } = checkedInterval(interval)
  return `${start}/${end}`
}
const bounds = (interval: Interval) => {
  const { kind, start, end } = checkedInterval(interval)
  return { kind, start: { kind, value: start } as Value, end: { kind, value: end } as Value }
}
/** Whether the interval contains the value: start inclusive, end exclusive. */
export function contains(interval: Interval, value: Value): boolean {
  const { kind, start, end } = bounds(interval)
  checked(value)
  if (value.kind !== kind) return fail('CLOCK_INCOMPATIBLE_TYPES')
  return compare(start, value) <= 0 && compare(value, end) < 0
}
/** Whether two intervals share any point; empty intervals overlap nothing. */
export function overlaps(a: Interval, b: Interval): boolean {
  const x = bounds(a), y = bounds(b)
  if (x.kind !== y.kind) return fail('CLOCK_INCOMPATIBLE_TYPES')
  // An empty interval holds no point, so it overlaps nothing, even inside another interval.
  if (compare(x.start, x.end) === 0 || compare(y.start, y.end) === 0) return false
  return compare(x.start, y.end) < 0 && compare(y.start, x.end) < 0
}
/** The common span of two intervals, or null when they share no point. */
export function intersect(a: Interval, b: Interval): Interval | null {
  if (!overlaps(a, b)) return null
  const x = bounds(a), y = bounds(b)
  return {
    kind: x.kind,
    start: (compare(x.start, y.start) >= 0 ? x.start : y.start).value,
    end: (compare(x.end, y.end) <= 0 ? x.end : y.end).value,
  }
}
/** Elapsed duration for instants and local date-times; whole days for dates. */
export function intervalLength(interval: Interval): Duration | number {
  const { kind, start, end } = checkedInterval(interval)
  try {
    if (kind === 'date') return Temporal.PlainDate.from(start).until(Temporal.PlainDate.from(end), { largestUnit: 'days' }).days
    if (kind === 'instant') return elapsedFromNanos(epochNanos({ kind, value: end }) - epochNanos({ kind, value: start }))
    const utc = (text: string) => Temporal.PlainDateTime.from(text).toZonedDateTime('UTC').epochNanoseconds
    return elapsedFromNanos(utc(end) - utc(start))
  } catch (e) { return rethrow(e, 'CLOCK_INVALID_INPUT') }
}

// ── Calendar facts, periods and rounding ─────────────────────────────────────

export type CalendarFacts = {
  readonly isoWeekday: number
  readonly isoWeekYear: number
  readonly isoWeek: number
  readonly dayOfYear: number
  readonly daysInMonth: number
  readonly daysInYear: number
  readonly leapYear: boolean
}
export type PeriodUnit = 'day' | 'week' | 'month' | 'quarter' | 'year'
export type CalendarUnit = 'years' | 'months' | 'weeks' | 'days'
export type RoundingUnit = 'hour' | 'minute' | 'second' | 'millisecond' | 'microsecond' | 'nanosecond'
export type RoundingMode = 'floor' | 'ceil' | 'halfExpand'

const date = (value: Value): Temporal.PlainDate => {
  checked(value)
  if (value.kind !== 'date') return fail('CLOCK_INCOMPATIBLE_TYPES')
  return Temporal.PlainDate.from(value.value)
}
export function calendarFacts(value: Value): CalendarFacts {
  const d = date(value)
  return Object.freeze({
    isoWeekday: d.dayOfWeek,
    isoWeekYear: d.yearOfWeek ?? fail('CLOCK_UNSUPPORTED_OPERATION'),
    isoWeek: d.weekOfYear ?? fail('CLOCK_UNSUPPORTED_OPERATION'),
    dayOfYear: d.dayOfYear,
    daysInMonth: d.daysInMonth,
    daysInYear: d.daysInYear,
    leapYear: d.inLeapYear,
  })
}
/** The day, week, month, quarter or year containing a date or local date-time, as a half-open interval. */
export function periodOf(value: Value, unit: PeriodUnit, options: { firstDayOfWeek?: number } = {}): Interval {
  checked(value)
  if (value.kind !== 'date' && value.kind !== 'localDateTime') return fail('CLOCK_INCOMPATIBLE_TYPES')
  const first = options?.firstDayOfWeek ?? 1
  if (!Number.isInteger(first) || first < 1 || first > 7) return fail('CLOCK_INVALID_CONFIG')
  const day = value.kind === 'date' ? Temporal.PlainDate.from(value.value) : Temporal.PlainDateTime.from(value.value).toPlainDate()
  try {
    let start: Temporal.PlainDate
    let end: Temporal.PlainDate
    switch (unit) {
      case 'day': start = day; end = day.add({ days: 1 }); break
      case 'week': start = day.subtract({ days: (day.dayOfWeek - first + 7) % 7 }); end = start.add({ days: 7 }); break
      case 'month': start = day.with({ day: 1 }); end = start.add({ months: 1 }); break
      case 'quarter': start = day.with({ month: Math.floor((day.month - 1) / 3) * 3 + 1, day: 1 }); end = start.add({ months: 3 }); break
      case 'year': start = day.with({ month: 1, day: 1 }); end = start.add({ years: 1 }); break
      default: return fail('CLOCK_UNSUPPORTED_OPERATION')
    }
    const text = (d: Temporal.PlainDate) => value.kind === 'date' ? d.toString() : d.toPlainDateTime().toString()
    return { kind: value.kind, start: computed(value.kind, text(start)).value, end: computed(value.kind, text(end)).value }
  } catch (e) { return rethrow(e, 'CLOCK_INVALID_INPUT') }
}
/** A civil day in a zone: from its first instant to the next day's first instant (23, 24 or 25 hours). */
export function civilDay(value: Value, timeZone: string): Interval {
  const d = date(value)
  const z = zone(timeZone)
  try {
    const start = d.toZonedDateTime(z).toInstant().toString()
    const end = d.add({ days: 1 }).toZonedDateTime(z).toInstant().toString()
    return { kind: 'instant', start: computed('instant', start).value, end: computed('instant', end).value }
  } catch (e) { return rethrow(e, 'CLOCK_INVALID_INPUT') }
}
/** Round a time, local date-time or instant (on the UTC time line) to a unit. */
export function round(value: Value, unit: RoundingUnit, mode: RoundingMode = 'halfExpand'): Value {
  checked(value)
  if (!['hour', 'minute', 'second', 'millisecond', 'microsecond', 'nanosecond'].includes(unit)) return fail('CLOCK_UNSUPPORTED_OPERATION')
  if (!['floor', 'ceil', 'halfExpand'].includes(mode)) return fail('CLOCK_UNSUPPORTED_OPERATION')
  const options = { smallestUnit: unit, roundingMode: mode } as const
  try {
    switch (value.kind) {
      case 'time': return computed('time', Temporal.PlainTime.from(value.value).round(options).toString())
      case 'localDateTime': return computed('localDateTime', Temporal.PlainDateTime.from(value.value).round(options).toString())
      case 'instant': return computed('instant', Temporal.Instant.from(value.value).round(options).toString())
      default: return fail('CLOCK_INCOMPATIBLE_TYPES')
    }
  } catch (e) { return rethrow(e, 'CLOCK_INVALID_INPUT') }
}
/**
 * The largest whole number of units that can be added to the earlier date, with month-end
 * clamping, without passing the later date; negative when `b` is before `a`.
 */
export function calendarDifference(a: Value, b: Value, unit: CalendarUnit): number {
  const x = date(a), y = date(b)
  if (!['years', 'months', 'weeks', 'days'].includes(unit)) return fail('CLOCK_UNSUPPORTED_OPERATION')
  const order = Temporal.PlainDate.compare(x, y)
  if (order === 0) return 0
  const [early, late] = order < 0 ? [x, y] : [y, x]
  const fits = (count: number) => Temporal.PlainDate.compare(early.add({ [unit]: count } as Temporal.DurationLike, { overflow: 'constrain' }), late) <= 0
  let count = Math.abs(early.until(late, { largestUnit: unit, smallestUnit: unit, roundingMode: 'trunc' })[unit])
  while (fits(count + 1)) count++
  while (count > 0 && !fits(count)) count--
  return count === 0 ? 0 : order < 0 ? count : -count
}

// ── Time zones ───────────────────────────────────────────────────────────────

export type ZoneDescription = {
  readonly zone: string
  readonly offset: string
  readonly longName: string
  readonly shortName: string
  readonly genericName: string
  readonly locale: string
}
const outside = (text: string) => /^(?:[+-][0-9]{6}|0000)/.test(text)

/** A zone's offset (rounded to the minute) and localised names at an instant. */
export function describeZone(timeZone: string, at: Instant, locale?: string, fallback = 'en-GB'): ZoneDescription {
  const z = zone(timeZone)
  parse('instant', at)
  const used = resolveLocale(locale ?? fallback, fallback)
  try {
    const zoned = Temporal.Instant.from(at).toZonedDateTimeISO(z)
    const minutes = Math.round(zoned.offsetNanoseconds / 60_000_000_000)
    const abs = Math.abs(minutes)
    const offset = (minutes < 0 ? '-' : '+') + String(Math.floor(abs / 60)).padStart(2, '0') + ':' + String(abs % 60).padStart(2, '0')
    const name = (style: 'long' | 'short' | 'longGeneric') => dateTimeFormat(used, { timeZone: z, timeZoneName: style, calendar: 'gregory' })
      .formatToParts(zoned.epochMilliseconds).find(part => part.type === 'timeZoneName')?.value ?? z
    return Object.freeze({ zone: z, offset, longName: name('long'), shortName: name('short'), genericName: name('longGeneric'), locale: used })
  } catch (e) { return rethrow(e, 'CLOCK_INVALID_CONFIG') }
}
/** The next or previous offset transition after an instant, or null when there is none within 0001–9999. */
export function transition(timeZone: string, at: Instant, direction: 'next' | 'previous'): Instant | null {
  const z = zone(timeZone)
  parse('instant', at)
  if (direction !== 'next' && direction !== 'previous') return fail('CLOCK_UNSUPPORTED_OPERATION')
  try {
    const found = Temporal.Instant.from(at).toZonedDateTimeISO(z).getTimeZoneTransition(direction)
    if (!found) return null
    const text = found.toInstant().toString()
    return outside(text) ? null : parse('instant', text).value
  } catch (e) { return rethrow(e, 'CLOCK_INVALID_INPUT') }
}
/** The runtime's own zone when it is a valid IANA name, as a hint only; never applied automatically. */
export function runtimeZoneHint(): string | null {
  try {
    const reported = new Intl.DateTimeFormat().resolvedOptions().timeZone
    return isValidTimeZone(reported) ? reported : null
  } catch { return null }
}

// ── Presentation ─────────────────────────────────────────────────────────────

/**
 * The HTML `datetime` attribute value. Zoned values lose their bracketed zone; HTML allows at
 * most three fraction digits, so finer fractions are truncated as displayed text already is.
 * Durations must be non-negative days or elapsed time, because HTML has no years or months.
 */
export function htmlDateTime(value: Value | Duration): string {
  const millis = (text: string) => text.replace(/(\.[0-9]{3})[0-9]+/, '$1')
  if (isDuration(value)) {
    const { category, text } = checkedDuration(value)
    if (text.startsWith('-')) return fail('CLOCK_UNSUPPORTED_OPERATION')
    if (category === 'elapsed') return millis(text)
    const [years, months, weeks, days] = components(text)!.parts.values as [bigint, bigint, bigint, bigint]
    if (years || months) return fail('CLOCK_UNSUPPORTED_OPERATION')
    return `P${weeks * 7n + days}D`
  }
  const { kind, value: text } = checked(value as Value)
  return millis(kind === 'zonedDateTime' ? text.slice(0, text.lastIndexOf('[')) : text)
}
/** Two values of one kind as a range, with shared fields collapsed. */
export function formatRange(a: Value, b: Value, options: DisplayOptions = {}, fallback = 'en-GB'): string {
  checked(a); checked(b)
  if (a.kind !== b.kind) return fail('CLOCK_INCOMPATIBLE_TYPES')
  if (compare(a, b) > 0) return fail('CLOCK_INVALID_INPUT')
  const start = presentation(a, options, fallback)
  const end = presentation(b, { ...options, timeZone: start.opts.timeZone ?? options.timeZone }, fallback)
  try {
    return dateTimeFormat(start.locale, start.opts).formatRange(start.object as unknown as Date, end.object as unknown as Date)
  } catch (e) { return rethrow(e, 'CLOCK_INVALID_CONFIG') }
}

export type RelativeUnit = 'seconds' | 'minutes' | 'hours' | 'days' | 'weeks' | 'months' | 'years'
export type RelativeOptions = { locale?: string; unit?: RelativeUnit; numeric?: 'always' | 'auto'; style?: 'long' | 'short' | 'narrow' }
const elapsedRelative: Partial<Record<RelativeUnit, bigint>> = {
  seconds: 1_000_000_000n, minutes: 60_000_000_000n, hours: 3_600_000_000_000n, days: 86_400_000_000_000n, weeks: 604_800_000_000_000n,
}
/** A value relative to a reference value of the same kind, for example `3 days ago`. */
export function formatRelative(value: Value, reference: Value, options: RelativeOptions = {}, fallback = 'en-GB'): string {
  checked(value); checked(reference)
  if (!options || typeof options !== 'object') return fail('CLOCK_INVALID_CONFIG')
  if (value.kind !== reference.kind) return fail('CLOCK_INCOMPATIBLE_TYPES')
  const numeric = options.numeric ?? 'always'
  const style = options.style ?? 'long'
  if (!['always', 'auto'].includes(numeric) || !['long', 'short', 'narrow'].includes(style)) return fail('CLOCK_INVALID_CONFIG')
  const locale = resolveLocale(options.locale ?? fallback, fallback)
  let unit: RelativeUnit
  let amount: number
  if (value.kind === 'instant' || value.kind === 'zonedDateTime') {
    const elapsed = epochNanos(value) - epochNanos(reference)
    const size = elapsed < 0n ? -elapsed : elapsed
    unit = options.unit ?? (size < 60_000_000_000n ? 'seconds' : size < 3_600_000_000_000n ? 'minutes' : size < 86_400_000_000_000n ? 'hours' : 'days')
    const per = elapsedRelative[unit]
    if (per === undefined) return fail('CLOCK_UNSUPPORTED_OPERATION')
    amount = Number(elapsed / per)
  } else if (value.kind === 'date') {
    if (options.unit !== undefined && !['days', 'weeks', 'months', 'years'].includes(options.unit)) return fail('CLOCK_UNSUPPORTED_OPERATION')
    const days = calendarDifference(reference, value, 'days')
    if (options.unit) unit = options.unit
    else if (Math.abs(days) < 7) unit = 'days'
    else if (calendarDifference(reference, value, 'months') === 0) unit = 'weeks'
    else unit = calendarDifference(reference, value, 'years') === 0 ? 'months' : 'years'
    amount = unit === 'days' ? days : calendarDifference(reference, value, unit as CalendarUnit)
  } else return fail('CLOCK_UNSUPPORTED_OPERATION')
  try { return relativeTimeFormat(locale, { numeric, style }).format(amount === 0 ? 0 : amount, unit) }
  catch (e) { return rethrow(e, 'CLOCK_INVALID_CONFIG') }
}
/** A duration in the resolved locale's words: long, short, narrow or digital. */
export function formatDuration(duration: Duration, options: { locale?: string; style?: DurationStyle } = {}, fallback = 'en-GB'): string {
  if (!options || typeof options !== 'object') return fail('CLOCK_INVALID_CONFIG')
  const object = durationObject(duration)
  const style = options.style ?? 'long'
  if (!['long', 'short', 'narrow', 'digital'].includes(style)) return fail('CLOCK_INVALID_CONFIG')
  const locale = resolveLocale(options.locale ?? fallback, fallback)
  try { return durationFormat(locale, style).format(object) }
  catch (e) { return rethrow(e, 'CLOCK_INVALID_CONFIG') }
}
