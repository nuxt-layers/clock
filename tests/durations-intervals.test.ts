import { describe, expect, it } from 'vitest'
import {
  add, compareDurations, contains, createClock, intersect, intervalLength, isValidDuration, isValidInterval, negateDuration,
  overlaps, parse, parseDuration, parseInterval, serialiseDuration, serialiseInterval, totalDuration, type Interval,
} from '../shared/core'

// Contract 1.3: ISO 8601 durations of one category, and half-open intervals.
describe('durations', () => {
  it('parses calendar and elapsed durations, signed, and keeps their text', () => {
    expect(parseDuration('P1Y2M')).toEqual({ category: 'calendar', text: 'P1Y2M' })
    expect(parseDuration('-P3W')).toEqual({ category: 'calendar', text: '-P3W' })
    expect(parseDuration('PT36H')).toEqual({ category: 'elapsed', text: 'PT36H' })
    expect(parseDuration('PT0.5S')).toEqual({ category: 'elapsed', text: 'PT0.5S' })
    expect(serialiseDuration(parseDuration('PT90M'))).toBe('PT90M') // components are not normalised
  })

  it('refuses mixed, empty, fractional and malformed durations', () => {
    for (const text of ['P1DT2H', 'P', 'PT', '-P', 'P1.5D', 'PT1.5H', 'PT1.5M', '', ' PT1H', 'pt1h', 'P01D', 'PT1.0000000001S', 'P10000Y', 'PT1S ', '+PT1H', 'P1D'.padEnd(257, '0')]) {
      expect(isValidDuration(text), text).toBe(false)
      expect(() => parseDuration(text), text).toThrowError('CLOCK_INVALID_INPUT')
    }
    expect(isValidDuration(42 as unknown as string)).toBe(false)
  })

  it('negates, totals and compares elapsed durations; calendar durations have no fixed length', () => {
    expect(negateDuration(parseDuration('PT90M'))).toEqual({ category: 'elapsed', text: '-PT90M' })
    expect(negateDuration(parseDuration('-PT90M'))).toEqual({ category: 'elapsed', text: 'PT90M' })
    expect(negateDuration(parseDuration('P0D'))).toEqual({ category: 'calendar', text: 'P0D' })
    expect(totalDuration(parseDuration('PT90M'), 'hours')).toBe(1)
    expect(totalDuration(parseDuration('PT90M'), 'minutes')).toBe(90)
    expect(totalDuration(parseDuration('-PT90M'), 'hours')).toBe(-1)
    expect(totalDuration(parseDuration('PT0.0015S'), 'milliseconds')).toBe(1)
    expect(compareDurations(parseDuration('PT90M'), parseDuration('PT1H30M'))).toBe(0)
    expect(compareDurations(parseDuration('PT1H'), parseDuration('PT59M'))).toBe(1)
    expect(compareDurations(parseDuration('-PT1H'), parseDuration('PT0S'))).toBe(-1)
    expect(() => totalDuration(parseDuration('P1D'), 'hours')).toThrowError('CLOCK_INCOMPATIBLE_TYPES')
    expect(() => compareDurations(parseDuration('P1M'), parseDuration('P30D'))).toThrowError('CLOCK_INCOMPATIBLE_TYPES')
    expect(() => totalDuration(parseDuration('PT1H'), 'days' as 'hours')).toThrowError('CLOCK_UNSUPPORTED_OPERATION')
  })

  it('is accepted by add as an amount of the matching category', () => {
    expect(add(parse('date', '2026-01-31'), parseDuration('P1M')).value).toBe('2026-02-28')
    expect(add(parse('instant', '2026-03-29T00:00:00Z'), parseDuration('PT90M')).value).toBe('2026-03-29T01:30:00Z')
    expect(add(parse('instant', '2026-03-29T00:00:00Z'), parseDuration('-PT0.5S')).value).toBe('2026-03-28T23:59:59.5Z')
    expect(() => add(parse('instant', '2026-03-29T00:00:00Z'), parseDuration('P1D'))).toThrowError('CLOCK_UNSUPPORTED_OPERATION')
    expect(() => add(parse('date', '2026-03-29'), parseDuration('PT1H'))).toThrowError('CLOCK_UNSUPPORTED_OPERATION')
  })
})

describe('intervals', () => {
  const week = parseInterval('date', '2026-03-01/2026-03-08')

  it('parses and serialises start/end of one kind, with start not after end', () => {
    expect(week).toEqual({ kind: 'date', start: '2026-03-01', end: '2026-03-08' })
    expect(serialiseInterval(week)).toBe('2026-03-01/2026-03-08')
    expect(isValidInterval('instant', '2026-03-29T00:00:00Z/2026-03-29T00:00:00Z')).toBe(true) // empty
    for (const text of ['2026-03-08/2026-03-01', '2026-03-01', '2026-03-01/2026-03-08/2026-03-09', '2026-03-01/2026-03-08T00:00:00', ''])
      expect(() => parseInterval('date', text), text).toThrowError('CLOCK_INVALID_INPUT')
    expect(() => parseInterval('time' as 'date', '10:00:00/11:00:00')).toThrowError('CLOCK_UNSUPPORTED_OPERATION')
    expect(() => parseInterval('zonedDateTime' as 'date', 'x/y')).toThrowError('CLOCK_UNSUPPORTED_OPERATION')
  })

  it('contains its start but not its end', () => {
    expect(contains(week, parse('date', '2026-03-01'))).toBe(true)
    expect(contains(week, parse('date', '2026-03-07'))).toBe(true)
    expect(contains(week, parse('date', '2026-03-08'))).toBe(false)
    expect(contains(parseInterval('date', '2026-03-01/2026-03-01'), parse('date', '2026-03-01'))).toBe(false)
    expect(() => contains(week, parse('instant', '2026-03-02T00:00:00Z'))).toThrowError('CLOCK_INCOMPATIBLE_TYPES')
  })

  it('treats adjacent intervals as not overlapping, and intersects overlapping ones', () => {
    const next = parseInterval('date', '2026-03-08/2026-03-15')
    const middle = parseInterval('date', '2026-03-05/2026-03-10')
    expect(overlaps(week, next)).toBe(false)
    expect(intersect(week, next)).toBeNull()
    expect(overlaps(week, middle)).toBe(true)
    expect(intersect(week, middle)).toEqual({ kind: 'date', start: '2026-03-05', end: '2026-03-08' })
    const empty: Interval = { kind: 'date', start: '2026-03-03', end: '2026-03-03' }
    expect(overlaps(week, empty)).toBe(false)
    expect(() => overlaps(week, parseInterval('instant', '2026-03-01T00:00:00Z/2026-03-02T00:00:00Z'))).toThrowError('CLOCK_INCOMPATIBLE_TYPES')
  })

  it('measures dates in whole days and other kinds as elapsed durations', () => {
    expect(intervalLength(week)).toBe(7)
    expect(intervalLength(parseInterval('instant', '2026-03-29T00:00:00Z/2026-03-29T01:30:00Z'))).toEqual({ category: 'elapsed', text: 'PT1H30M' })
    expect(intervalLength(parseInterval('localDateTime', '2026-03-29T00:00:00/2026-03-29T00:00:00.25'))).toEqual({ category: 'elapsed', text: 'PT0.25S' })
    expect(intervalLength(parseInterval('instant', '2026-03-29T00:00:00Z/2026-03-29T00:00:00Z'))).toEqual({ category: 'elapsed', text: 'PT0S' })
  })

  it('is available on clock instances', () => {
    const clock = createClock()
    expect(clock.parseInterval('date', '2026-03-01/2026-03-08')).toEqual(week)
    expect(clock.totalDuration(clock.parseDuration('PT2H'), 'minutes')).toBe(120)
  })
})
