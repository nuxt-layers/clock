import { describe, expect, it } from 'vitest'
import {
  calendarDifference, calendarFacts, civilDay, createClock, describeZone, format, formatDuration, formatRange, formatRelative,
  htmlDateTime, intervalLength, isValidTimeZone, parse, parseDuration, periodOf, resolveLocale, round, runtimeZoneHint, timeZones, transition,
} from '../shared/core'
import { formatterCacheSize } from '../shared/intl'

const d = (value: string) => parse('date', value)
const i = (value: string) => parse('instant', value)

describe('calendar facts and periods', () => {
  it('gives ISO facts, including week 53 and the ISO week-year', () => {
    expect(calendarFacts(d('2026-12-31'))).toEqual({ isoWeekday: 4, isoWeekYear: 2026, isoWeek: 53, dayOfYear: 365, daysInMonth: 31, daysInYear: 365, leapYear: false })
    expect(calendarFacts(d('2027-01-01'))).toMatchObject({ isoWeekday: 5, isoWeekYear: 2026, isoWeek: 53, dayOfYear: 1 })
    expect(calendarFacts(d('2028-02-29'))).toMatchObject({ daysInMonth: 29, daysInYear: 366, leapYear: true })
    expect(() => calendarFacts(i('2026-01-01T00:00:00Z'))).toThrowError('CLOCK_INCOMPATIBLE_TYPES')
  })

  it('gives the containing period as a half-open interval, weeks from the stated first day', () => {
    const sunday = d('2026-03-29')
    expect(periodOf(sunday, 'day')).toEqual({ kind: 'date', start: '2026-03-29', end: '2026-03-30' })
    expect(periodOf(sunday, 'week')).toEqual({ kind: 'date', start: '2026-03-23', end: '2026-03-30' })
    expect(periodOf(sunday, 'week', { firstDayOfWeek: 7 })).toEqual({ kind: 'date', start: '2026-03-29', end: '2026-04-05' })
    expect(periodOf(sunday, 'month')).toEqual({ kind: 'date', start: '2026-03-01', end: '2026-04-01' })
    expect(periodOf(d('2026-11-05'), 'quarter')).toEqual({ kind: 'date', start: '2026-10-01', end: '2027-01-01' })
    expect(periodOf(sunday, 'year')).toEqual({ kind: 'date', start: '2026-01-01', end: '2027-01-01' })
    expect(periodOf(parse('localDateTime', '2026-03-29T13:45:00'), 'week'))
      .toEqual({ kind: 'localDateTime', start: '2026-03-23T00:00:00', end: '2026-03-30T00:00:00' })
    expect(() => periodOf(sunday, 'week', { firstDayOfWeek: 0 })).toThrowError('CLOCK_INVALID_CONFIG')
    expect(() => periodOf(sunday, 'fortnight' as 'week')).toThrowError('CLOCK_UNSUPPORTED_OPERATION')
    expect(() => periodOf(d('9999-12-31'), 'year')).toThrowError('CLOCK_OUT_OF_RANGE')
  })

  it('uses the instance first day of week by default', () => {
    expect(createClock({ firstDayOfWeek: 7 }).periodOf(d('2026-03-29'), 'week').start).toBe('2026-03-29')
    expect(createClock().periodOf(d('2026-03-29'), 'week').start).toBe('2026-03-23')
    for (const firstDayOfWeek of [0, 8, 1.5]) expect(() => createClock({ firstDayOfWeek })).toThrowError('CLOCK_INVALID_CONFIG')
  })

  it('gives a civil day in a zone as 23, 24 or 25 hours of instants', () => {
    const spring = civilDay(d('2026-03-29'), 'Europe/London')
    expect(spring).toEqual({ kind: 'instant', start: '2026-03-29T00:00:00Z', end: '2026-03-29T23:00:00Z' })
    expect(intervalLength(spring)).toEqual({ category: 'elapsed', text: 'PT23H' })
    const autumn = civilDay(d('2026-10-25'), 'Europe/London')
    expect(autumn).toEqual({ kind: 'instant', start: '2026-10-24T23:00:00Z', end: '2026-10-26T00:00:00Z' })
    expect(intervalLength(autumn)).toEqual({ category: 'elapsed', text: 'PT25H' })
    expect(intervalLength(civilDay(d('2026-11-05'), 'UTC'))).toEqual({ category: 'elapsed', text: 'PT24H' })
    expect(() => civilDay(d('2026-11-05'), 'europe/london')).toThrowError('CLOCK_INVALID_TIME_ZONE')
  })

  it('rounds times, local date-times and instants by floor, ceiling or half-expand', () => {
    expect(round(parse('time', '14:29:30'), 'minute').value).toBe('14:30:00')
    expect(round(parse('time', '14:29:30'), 'minute', 'floor').value).toBe('14:29:00')
    expect(round(parse('localDateTime', '2026-11-05T14:29:01'), 'hour', 'ceil').value).toBe('2026-11-05T15:00:00')
    expect(round(i('2026-11-08T17:00:00.123456789Z'), 'millisecond', 'floor').value).toBe('2026-11-08T17:00:00.123Z')
    expect(() => round(d('2026-11-05'), 'hour')).toThrowError('CLOCK_INCOMPATIBLE_TYPES')
    expect(() => round(parse('time', '14:29:30'), 'day' as 'hour')).toThrowError('CLOCK_UNSUPPORTED_OPERATION')
    expect(() => round(i('9999-12-31T23:59:59.9Z'), 'second', 'ceil')).toThrowError('CLOCK_OUT_OF_RANGE')
  })

  it('counts whole calendar units with month-end clamping, signed', () => {
    expect(calendarDifference(d('2026-01-31'), d('2026-02-28'), 'months')).toBe(1)
    expect(calendarDifference(d('2026-02-28'), d('2026-01-31'), 'months')).toBe(-1)
    expect(calendarDifference(d('2000-02-29'), d('2001-02-28'), 'years')).toBe(1)
    expect(calendarDifference(d('2026-03-01'), d('2026-03-08'), 'days')).toBe(7)
    expect(calendarDifference(d('2026-03-01'), d('2026-03-14'), 'weeks')).toBe(1)
    expect(calendarDifference(d('2026-03-01'), d('2026-03-01'), 'years')).toBe(0)
    expect(() => calendarDifference(i('2026-03-01T00:00:00Z'), i('2026-03-02T00:00:00Z'), 'days')).toThrowError('CLOCK_INCOMPATIBLE_TYPES')
  })
})

describe('time-zone interpretation', () => {
  it('describes a zone with its offset and localised names', () => {
    const summer = describeZone('Europe/London', '2026-07-01T00:00:00Z')
    expect(summer).toMatchObject({ zone: 'Europe/London', offset: '+01:00', shortName: 'BST', longName: 'British Summer Time', locale: 'en-GB' })
    expect(summer.genericName).toBeTruthy()
    expect(describeZone('Asia/Kolkata', '2026-07-01T00:00:00Z').offset).toBe('+05:30')
    expect(describeZone('America/New_York', '2026-01-01T00:00:00Z').offset).toBe('-05:00')
    // London's local mean time, -00:01:15, is written rounded to the minute.
    expect(describeZone('Europe/London', '1800-01-01T00:00:00Z').offset).toBe('-00:01')
    expect(() => describeZone('Europe/Londres', '2026-07-01T00:00:00Z')).toThrowError('CLOCK_INVALID_TIME_ZONE')
    expect(() => describeZone('Europe/London', '2026-07-01')).toThrowError('CLOCK_INVALID_INPUT')
  })

  it('finds the next and previous offset transitions, or none', () => {
    expect(transition('Europe/London', '2026-01-01T00:00:00Z', 'next')).toBe('2026-03-29T01:00:00Z')
    expect(transition('Europe/London', '2026-03-29T01:00:00Z', 'previous')).toBe('2025-10-26T01:00:00Z')
    expect(transition('UTC', '2026-01-01T00:00:00Z', 'next')).toBeNull()
    expect(() => transition('Europe/London', '2026-01-01T00:00:00Z', 'sideways' as 'next')).toThrowError('CLOCK_UNSUPPORTED_OPERATION')
  })

  it('reports the runtime zone only as a valid hint', () => {
    const hint = runtimeZoneHint()
    expect(hint === null || isValidTimeZone(hint)).toBe(true)
  })
})

describe('locale resolution and display calendars', () => {
  it('resolves to a supported locale, then the fallback, then en-GB', () => {
    expect(resolveLocale('en-GB')).toBe('en-GB')
    expect(resolveLocale('zz-ZZ')).toBe('en-GB')
    expect(resolveLocale('zz-ZZ', 'fr-FR')).toBe('fr-FR')
    for (const tag of ['not a tag', '', 'a'.repeat(65), 42 as unknown as string])
      expect(() => resolveLocale(tag), String(tag)).toThrowError('CLOCK_INVALID_CONFIG')
    expect(createClock({ locale: 'zz-ZZ' }).resolveLocale()).toBe('en-GB')
    expect(() => createClock({ locale: 'not a tag' })).toThrowError('CLOCK_INVALID_CONFIG')
  })

  it('presents dates in a display calendar without changing the value', () => {
    expect(format(d('2026-11-05'), { calendar: 'buddhist', dateStyle: 'long' })).toContain('2569')
    expect(createClock({ calendar: 'buddhist' }).format(d('2026-11-05'), { dateStyle: 'long' })).toContain('2569')
    expect(format(d('2026-11-05'), { dateStyle: 'long' })).toContain('2026')
    expect(() => format(d('2026-11-05'), { calendar: 'chinese' as 'gregory' })).toThrowError('CLOCK_UNSUPPORTED_OPERATION')
    expect(() => createClock({ calendar: 'chinese' as 'gregory' })).toThrowError('CLOCK_INVALID_CONFIG')
  })
})

describe('range, relative, duration and HTML presentation', () => {
  it('formats a range with shared fields collapsed', () => {
    expect(formatRange(d('2026-11-05'), d('2026-11-07'), { dateStyle: 'medium' })).toMatch(/^5\s?–\s?7 Nov 2026$/)
    expect(() => formatRange(d('2026-11-07'), d('2026-11-05'))).toThrowError('CLOCK_INVALID_INPUT')
    expect(() => formatRange(d('2026-11-05'), i('2026-11-07T00:00:00Z'))).toThrowError('CLOCK_INCOMPATIBLE_TYPES')
  })

  it('formats relative time against a reference, choosing the unit automatically', () => {
    const reference = i('2026-11-08T12:00:00Z')
    expect(formatRelative(i('2026-11-05T12:00:00Z'), reference)).toBe('3 days ago')
    expect(formatRelative(i('2026-11-08T14:00:00Z'), reference)).toBe('in 2 hours')
    expect(formatRelative(i('2026-11-08T11:59:30Z'), reference)).toBe('30 seconds ago')
    expect(formatRelative(d('2026-11-07'), d('2026-11-08'), { numeric: 'auto' })).toBe('yesterday')
    expect(formatRelative(d('2026-11-22'), d('2026-11-08'))).toBe('in 2 weeks')
    expect(formatRelative(d('2027-02-08'), d('2026-11-08'))).toBe('in 3 months')
    expect(formatRelative(d('2024-11-08'), d('2026-11-08'))).toBe('2 years ago')
    expect(formatRelative(i('2026-11-05T12:00:00Z'), reference, { unit: 'hours' })).toBe('72 hours ago')
    expect(() => formatRelative(d('2026-11-07'), i('2026-11-08T00:00:00Z'))).toThrowError('CLOCK_INCOMPATIBLE_TYPES')
    expect(() => formatRelative(parse('time', '10:00:00'), parse('time', '11:00:00'))).toThrowError('CLOCK_UNSUPPORTED_OPERATION')
  })

  it('formats durations in long, short, narrow and digital styles', () => {
    expect(formatDuration(parseDuration('PT90M'))).toBe('90 minutes')
    expect(formatDuration(parseDuration('P1Y2M'))).toBe('1 year, 2 months')
    for (const style of ['short', 'narrow', 'digital'] as const) expect(formatDuration(parseDuration('PT1H30M'), { style })).toBeTruthy()
    expect(() => formatDuration(parseDuration('PT1H'), { style: 'tiny' as 'long' })).toThrowError('CLOCK_INVALID_CONFIG')
  })

  it('writes HTML datetime values', () => {
    expect(htmlDateTime(parse('zonedDateTime', '2026-11-05T14:30:00.123456789+00:00[Europe/London]'))).toBe('2026-11-05T14:30:00.123+00:00')
    expect(htmlDateTime(d('2026-11-05'))).toBe('2026-11-05')
    expect(htmlDateTime(i('2026-11-05T14:30:00Z'))).toBe('2026-11-05T14:30:00Z')
    expect(htmlDateTime(parseDuration('PT90M'))).toBe('PT90M')
    expect(htmlDateTime(parseDuration('P1W2D'))).toBe('P9D')
    expect(() => htmlDateTime(parseDuration('P1M'))).toThrowError('CLOCK_UNSUPPORTED_OPERATION')
    expect(() => htmlDateTime(parseDuration('-PT1H'))).toThrowError('CLOCK_UNSUPPORTED_OPERATION')
  })
})

describe('reading and formatter cache', () => {
  it('reports where a reading came from, never as verified', () => {
    expect(createClock().read()).toMatchObject({ source: 'system-clock', assurance: 'not-verified' })
    const reading = createClock({}, { now: () => '2026-11-05T14:30:00Z' }).read()
    expect(reading).toEqual({ instant: '2026-11-05T14:30:00Z', source: 'host-provider', assurance: 'not-verified' })
    expect(Object.isFrozen(reading)).toBe(true)
    expect(() => createClock({}, { now: () => 'nonsense' }).read()).toThrowError('CLOCK_PROVIDER_UNAVAILABLE')
  })

  it('never holds more than 256 formatters, and results are unchanged after eviction', () => {
    const instant = i('2026-11-05T14:30:00Z')
    const first = format(instant, { timeZone: 'Europe/London' })
    for (const zone of timeZones()) format(instant, { timeZone: zone })
    expect(timeZones().length).toBeGreaterThan(256)
    expect(formatterCacheSize()).toBeLessThanOrEqual(256)
    expect(format(instant, { timeZone: 'Europe/London' })).toBe(first)
  })
})
