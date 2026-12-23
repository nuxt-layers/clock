import { describe, expect, it } from 'vitest'
import * as core from '@nuxt-layers/clock/core'
import { canonicalCases, durationCeilings, fixedPort, fixedInstant, date, instant, value, generator } from './fixtures/reference'

const instance = core.createClock({ locale: 'en-GB', timeZone: 'UTC' }, fixedPort())
const surfaces = [['exports', core], ['instance', instance]] as const
describe.each(surfaces)('public semantic surface %s', (_name, clock) => {
  it('CLK-001/002 preserves every supported precision and rejects malformed representations', () => {
    for (const [kind, stem, suffix] of canonicalCases) {
      for (let digits = 0; digits <= (kind === 'date' ? 0 : 9); digits++) {
        const text = stem + (digits ? '.' + '123456780'.slice(0, digits) : '') + suffix
        const expected = { kind, value: text }
        expect(clock.parse(kind, text)).toEqual(expected)
        expect(clock.serialise(expected)).toBe(text)
        expect(clock.isValid(kind, text)).toBe(true)
        for (const invalid of ['', ' ' + text, text + '\n', text + ' ', null, 42]) {
          expect(clock.isValid(kind, invalid as string)).toBe(false)
          expect(() => clock.parse(kind, invalid as string)).toThrow(core.ClockError)
        }
      }
    }
    for (const text of ['0000-01-01', '10000-01-01', '1900-02-29', '2026-02-30', '2026-13-01'])
      expect(clock.isValid('date', text)).toBe(false)
    expect(clock.isValid('date', '2000-02-29')).toBe(true)
    expect(clock.isValid('instant', '2026-11-05T14:30:60Z')).toBe(false)
    expect(clock.isValid('instant', '2026-11-05T14:30:00')).toBe(false)
  })
  it('CLK-003/013/014/016/017/018/023 bounds, signed arithmetic and calendar facts', () => {
    for (const text of ['0001-01-01', '9999-12-31']) expect(clock.serialise(date(text))).toBe(text)
    expect(() => clock.add(date('9999-12-31'), { days: 1 })).toThrowError('CLOCK_OUT_OF_RANGE')
    expect(() => clock.add(date('0001-01-01'), { days: -1 })).toThrowError('CLOCK_OUT_OF_RANGE')
    expect(clock.add(date('2024-01-31'), { months: 1 })).toEqual(date('2024-02-29'))
    expect(clock.add(date('2000-02-29'), { years: 1 })).toEqual(date('2001-02-28'))
    expect(clock.add(date('2026-11-05'), { weeks: -1 })).toEqual(date('2026-10-29'))
    expect(clock.add(value('time', '23:30:00'), { hours: 1 })).toEqual(value('time', '00:30:00'))
    expect(clock.add(value('localDateTime', '2026-11-05T23:30:00'), { hours: 1 })).toEqual(value('localDateTime', '2026-11-06T00:30:00'))
    expect(clock.add(date('2026-11-05'), { days: 0 })).toEqual(date('2026-11-05'))
    for (const amount of [{}, { days: .5 }, { days: 1, hours: 1 }, { hours: 1 }])
      expect(() => clock.add(date('2026-11-05'), amount)).toThrowError('CLOCK_UNSUPPORTED_OPERATION')
    const a = instant('1969-12-31T23:59:59.999999999Z'), b = instant('1970-01-01T00:00:00.000000002Z')
    expect(clock.compare(a, b)).toBe(-1)
    expect(clock.midpoint(a, b)).toEqual(instant('1970-01-01T00:00:00Z'))
    expect(clock.midpoint(b, a)).toEqual(clock.midpoint(a, b))
    expect(clock.calendarDifference(date('2000-02-29'), date('2001-02-28'), 'years')).toBe(1)
    expect(clock.calendarFacts(date('2021-01-01'))).toMatchObject({ isoWeekday: 5, isoWeekYear: 2020, isoWeek: 53 })
    expect(clock.calendarFacts(date('2024-02-29'))).toEqual({ isoWeekday: 4, isoWeekYear: 2024, isoWeek: 9, dayOfYear: 60, daysInMonth: 29, daysInYear: 366, leapYear: true })
  })
  it('CLK-007/008/009/010/011/012/015 zone identities, DST and calendar versus elapsed time', () => {
    for (const [zone, at, expected] of [
      ['Asia/Kathmandu', '2026-01-01T00:00:00Z', '2026-01-01T05:45:00+05:45[Asia/Kathmandu]'],
      ['Pacific/Kiritimati', '2026-01-01T12:00:00Z', '2026-01-02T02:00:00+14:00[Pacific/Kiritimati]'],
      ['Australia/Lord_Howe', '2026-07-01T00:00:00Z', '2026-07-01T10:30:00+10:30[Australia/Lord_Howe]'],
    ] as const) {
      expect(clock.toZone(at, zone)).toBe(expected)
      expect(clock.toInstant(expected)).toBe(at)
    }
    for (const [local, error, earlier, later, compatible] of [
      ['2026-03-29T01:30:00', 'CLOCK_NONEXISTENT_LOCAL_TIME', '2026-03-29T00:30:00Z', '2026-03-29T01:30:00Z', '2026-03-29T01:30:00Z'],
      ['2026-10-25T01:30:00', 'CLOCK_AMBIGUOUS_LOCAL_TIME', '2026-10-25T00:30:00Z', '2026-10-25T01:30:00Z', '2026-10-25T00:30:00Z'],
    ] as const) {
      expect(() => clock.resolveLocal(local, 'Europe/London')).toThrowError(error)
      expect(() => clock.resolveLocal(local, 'Europe/London', 'reject')).toThrowError(error)
      for (const [policy, expected] of [['earlier', earlier], ['later', later], ['compatible', compatible]] as const)
        expect(clock.toInstant(clock.resolveLocal(local, 'Europe/London', policy))).toBe(expected)
      expect(() => clock.resolveLocal(local, 'Europe/London', 'unknown' as never)).toThrowError('CLOCK_INVALID_CONFIG')
    }
    for (const [start, elapsed] of [
      ['2026-03-28T12:00:00+00:00[Europe/London]', 23],
      ['2026-10-24T12:00:00+01:00[Europe/London]', 25],
    ] as const) {
      const zoned = value('zonedDateTime', start)
      expect(clock.difference(zoned, clock.add(zoned, { days: 1 }), 'hours')).toBe(elapsed)
      expect(clock.difference(zoned, clock.add(zoned, { hours: 24 }), 'hours')).toBe(24)
    }
    const zones = clock.timeZones()
    expect(zones).toEqual([...new Set(zones)].sort())
    expect(Object.isFrozen(zones)).toBe(true)
    expect(clock.timeZones()).toBe(zones)
    expect(zones).toContain('UTC')
    for (const zone of ['europe/london', '+01:00', 'Z', 'x'.repeat(65)])
      expect(clock.isValidTimeZone(zone)).toBe(false)
    expect(clock.transition('UTC', fixedInstant, 'next')).toBeNull()
    expect(clock.transition('Europe/London', '2026-03-29T01:00:00Z', 'next')).toBe('2026-10-25T01:00:00Z')
  })
  it('CLK-019/020 exact signed duration component ceilings and fractional bounds', () => {
    for (const [prefix, unit, ceiling] of durationCeilings) {
      for (const sign of ['', '-']) {
        const text = sign + prefix + ceiling + unit
        expect(clock.serialiseDuration(clock.parseDuration(text))).toBe(text)
        expect(clock.isValidDuration(text)).toBe(true)
        const invalid = sign + prefix + (ceiling + 1) + unit
        expect(clock.isValidDuration(invalid)).toBe(false)
        expect(() => clock.parseDuration(invalid)).toThrowError('CLOCK_INVALID_INPUT')
      }
    }
    expect(clock.isValidDuration('PT315537897599.999999999S')).toBe(true)
    for (const sign of ['', '-']) expect(clock.isValidDuration(sign + 'PT315537897600.000000001S')).toBe(false)
    for (const text of ['P', 'PT', 'P1DT2H', 'PT1.5H', 'P01D', 'PT1S\n'])
      expect(clock.isValidDuration(text)).toBe(false)
    const d = clock.parseDuration('-PT90M')
    expect(clock.totalDuration(d, 'hours')).toBe(-1)
    expect(clock.negateDuration(clock.negateDuration(d))).toEqual(d)
    expect(clock.negateDuration(clock.parseDuration('P0D')).text).toBe('P0D')
  })
  it('CLK-021/022 half-open intervals and incompatible kinds', () => {
    for (const kind of ['date', 'instant', 'localDateTime'] as const) {
      const text = (day: number) => '2026-11-0' + day + (kind === 'date' ? '' : 'T00:00:00' + (kind === 'instant' ? 'Z' : ''))
      const interval = (a: number, b: number) => clock.parseInterval(kind, text(a) + '/' + text(b))
      const first = interval(1, 3), adjacent = interval(3, 4), overlap = interval(2, 4), empty = interval(2, 2)
      expect(clock.contains(first, value(kind, text(1)))).toBe(true)
      expect(clock.contains(first, value(kind, text(3)))).toBe(false)
      expect(clock.overlaps(first, adjacent)).toBe(false)
      expect(clock.overlaps(first, empty)).toBe(false)
      expect(clock.intersect(first, adjacent)).toBeNull()
      expect(clock.intersect(first, overlap)).toEqual(interval(2, 3))
      expect(clock.intersect(overlap, first)).toEqual(interval(2, 3))
      expect(clock.isValidInterval(kind, text(3) + '/' + text(1))).toBe(false)
      expect(clock.serialiseInterval(first)).toBe(text(1) + '/' + text(3))
    }
  })
  it('CLK-024/025 every week start, fractional and skipped civil dates', () => {
    const starts = ['2026-03-23', '2026-03-24', '2026-03-25', '2026-03-26', '2026-03-27', '2026-03-28', '2026-03-29']
    starts.forEach((start, i) => expect(clock.periodOf(date('2026-03-29'), 'week', { firstDayOfWeek: i+1 }).start).toBe(start))
    for (const [day, zone, start, end] of [
      ['2026-04-05', 'Australia/Lord_Howe', '2026-04-04T13:00:00Z', '2026-04-05T13:30:00Z'],
      ['2026-10-04', 'Australia/Lord_Howe', '2026-10-03T13:30:00Z', '2026-10-04T13:00:00Z'],
      ['2018-11-04', 'America/Sao_Paulo', '2018-11-04T03:00:00Z', '2018-11-05T02:00:00Z'],
      ['2011-12-30', 'Pacific/Apia', '2011-12-30T10:00:00Z', '2011-12-30T10:00:00Z'],
    ] as const) expect(clock.civilDay(date(day), zone)).toEqual({ kind: 'instant', start, end })
    const skipped = clock.civilDay(date('2011-12-30'), 'Pacific/Apia')
    expect(clock.civilDay(date('2011-12-29'), 'Pacific/Apia').end).toBe(skipped.start)
    expect(clock.civilDay(date('2011-12-31'), 'Pacific/Apia').start).toBe(skipped.end)
  })
  it('CLK-026 rounding every quantum and direction', () => {
    const input = instant('2026-11-05T12:34:56.123456789Z')
    for (const [unit, floor, ceil, nearest] of [
      ['hour','12:00:00','13:00:00','13:00:00'],
      ['minute','12:34:00','12:35:00','12:35:00'],
      ['second','12:34:56','12:34:57','12:34:56'],
      ['millisecond','12:34:56.123','12:34:56.124','12:34:56.123'],
      ['microsecond','12:34:56.123456','12:34:56.123457','12:34:56.123457'],
      ['nanosecond','12:34:56.123456789','12:34:56.123456789','12:34:56.123456789'],
    ] as const) {
      for (const [mode, expected] of [['floor',floor],['ceil',ceil],['halfExpand',nearest]] as const)
        expect(clock.round(input, unit, mode)).toEqual(instant('2026-11-05T' + expected + 'Z'))
    }
    expect(clock.round(value('time', '23:59:59.9'), 'hour').value).toBe('00:00:00')
  })
  it('CLK-027/028/029/030 explicit locale and display calendar, relative thresholds and HTML', () => {
    const v = date('2026-11-05')
    for (const calendar of core.displayCalendars) {
      for (const dateStyle of ['full','long','medium','short'] as const) {
        const expected = new Intl.DateTimeFormat('en-GB', { calendar, dateStyle, timeZone: 'UTC' }).format(new Date('2026-11-05T00:00:00Z'))
        expect(clock.format(v, { locale: 'en-GB', calendar, dateStyle, timeZone: 'UTC' })).toBe(expected)
      }
      expect(clock.serialise(v)).toBe('2026-11-05')
    }
    const reference = instant('2026-11-05T12:00:00Z')
    for (const [seconds, expected] of [[59,'in 59 seconds'],[60,'in 1 minute'],[3599,'in 59 minutes'],[3600,'in 1 hour'],[86399,'in 23 hours'],[86400,'in 1 day']] as const)
      expect(clock.formatRelative(clock.add(reference, { seconds }), reference, { locale: 'en-GB' })).toBe(expected)
    expect(clock.htmlDateTime(value('time','12:00:00.123456789'))).toBe('12:00:00.123')
    expect(clock.htmlDateTime(value('localDateTime','2026-11-05T12:00:00'))).toBe('2026-11-05T12:00:00')
    expect(clock.resolveLocale('zz-ZZ')).toBe('en-GB')
  })
  it('CLK-031/032/033/034/035/036/037/038 exact pattern and protocol reference vectors', () => {
    const source = value('localDateTime', '2026-11-05T17:30:00.123')
    const pattern = "EEEE d MMMM yyyy 'at' h:mm:ss.SSS a"
    expect(clock.formatPattern(source, pattern)).toBe('Thursday 5 November 2026 at 5:30:00.123 pm')
    expect(clock.parsePattern('localDateTime', 'Thursday 5 November 2026 at 5:30:00.123 PM', pattern)).toEqual(source)
    expect(() => clock.parsePattern('instant' as never, fixedInstant, 'yyyy')).toThrowError('CLOCK_INVALID_PATTERN')
    expect(() => clock.parsePattern('date', '05/11/26', 'dd/MM/yy')).toThrowError('CLOCK_INVALID_CONFIG')
    expect(clock.parseInterchange('rfc3339','2026-11-08T18:00:00.250+01:00').value).toBe('2026-11-08T17:00:00.25Z')
    const negative = instant('1969-12-31T23:59:59.999999999Z')
    expect(clock.formatInterchange(negative, 'numericDate')).toBe(-1)
    expect(clock.formatInterchange(negative, 'epochMilliseconds')).toBe(-1)
    const pre = instant('1969-12-31T23:59:58.998999999Z')
    expect(clock.formatInterchange(pre, 'numericDate')).toBe(-2)
    expect(clock.formatInterchange(pre, 'epochMilliseconds')).toBe(-1002)
    for (const [format, text] of [
      ['rfc3339','2026-11-08T17:00:00Z'], ['numericDate',1794157200], ['epochMilliseconds',1794157200000],
      ['httpDate','Sun, 08 Nov 2026 17:00:00 GMT'], ['rfc5322','Sun, 08 Nov 2026 17:00:00 +0000'],
      ['iso8601Basic','20261108T170000Z'], ['asn1UtcTime','261108170000Z'], ['asn1GeneralizedTime','20261108170000Z'],
    ] as const) {
      expect(clock.parseInterchange(format,text)).toEqual(instant('2026-11-08T17:00:00Z'))
      expect(clock.formatInterchange(instant('2026-11-08T17:00:00Z'),format)).toBe(text)
    }
    expect(clock.parseInterchange('httpDate','Sun Nov  6 08:49:37 1994').value).toBe('1994-11-06T08:49:37Z')
  })
  it('CLK-063 bounded malformed inputs and exact literal-pattern boundary', () => {
    for (const length of [255,256,257]) {
      const text = '9'.repeat(length)
      expect(clock.isValid('instant', text)).toBe(false)
      expect(clock.isValidDuration(text)).toBe(false)
      expect(clock.isValidInterval('date', text)).toBe(false)
      expect(() => clock.parseInterchange('numericDate',text)).toThrowError('CLOCK_INVALID_INPUT')
      expect(() => clock.parsePattern('date',text,'yyyy-MM-dd')).toThrowError('CLOCK_INVALID_INPUT')
    }
    for (const length of [127,128]) {
      const suffix = 'x'.repeat(length - 12)
      const pattern = "yyyy-MM-dd'" + suffix + "'"
      expect(pattern).toHaveLength(length)
      expect(clock.parsePattern('date','2026-11-05'+suffix,pattern)).toEqual(date('2026-11-05'))
    }
    expect(() => clock.formatPattern(date('2026-11-05'),"yyyy-MM-dd'" + 'x'.repeat(117) + "'")).toThrowError('CLOCK_INVALID_PATTERN')
  })
})

describe('provider and deterministic properties', () => {
  it('CLK-004/005/006 isolated settings and provider failure/recovery', () => {
    let now: unknown = fixedInstant, reads = 0
    const settings: core.ClockSettings = { timeZone: 'UTC' }
    const a = core.createRequiredClock({ now: () => { reads++; return now as string } }, settings)
    const b = core.createClock({}, { now: () => '2026-01-01T00:30:00Z' })
    settings.timeZone = 'America/New_York'
    expect(a.read()).toEqual({ instant: fixedInstant, source: 'host-provider', assurance: 'not-verified' })
    expect(Object.isFrozen(a)).toBe(true)
    expect(b.today('America/New_York')).toBe('2025-12-31')
    for (const invalid of [null, undefined, {}, { now: 42 }])
      expect(() => core.createRequiredClock(invalid as core.ClockPort)).toThrowError('CLOCK_INVALID_CONFIG')
    for (const invalid of [null, Promise.resolve(fixedInstant), 'bad']) {
      now = invalid
      expect(() => a.now()).toThrowError('CLOCK_PROVIDER_UNAVAILABLE')
      expect(() => a.today()).toThrowError('CLOCK_PROVIDER_UNAVAILABLE')
    }
    const count = reads
    expect(a.parse('date','2026-11-05')).toEqual(date('2026-11-05'))
    expect(reads).toBe(count)
    now = '2026-01-01T00:30:00Z'
    expect(a.today()).toBe('2026-01-01')
    expect(b.now()).toBe(now)
    now = '2025-12-31T23:30:00Z'
    expect(a.now()).toBe(now)
  })
  it('CLK-001/008/016/017/022/031/038 seeded reference properties (seed 0x434c4b)', () => {
    const next = generator()
    for (let n=0; n<128; n++) {
      const a = next() % 1000000, b = next() % 1000000
      const iso = (s: number) => new Date(s*1000).toISOString().replace('.000Z','Z')
      const x = instant(iso(a)), y = instant(iso(b))
      const note = 'seed 0x434c4b case ' + n + ': ' + a + ',' + b
      expect(core.parse('instant',x.value),note).toEqual(x)
      expect(core.difference(x,y,'seconds'),note).toBe(b-a)
      expect(core.compare(x,y),note).toBe(Math.sign(a-b))
      expect(core.midpoint(x,y),note).toEqual(core.midpoint(y,x))
      expect(core.toInstant(core.toZone(x.value,'Asia/Kathmandu')),note).toBe(x.value)
      expect(core.parseInterchange('numericDate',a),note).toEqual(x)
      const lo = Math.min(a,b), hi = Math.max(a,b)
      const i = core.parseInterval('instant',iso(lo)+'/'+iso(hi))
      const j = core.parseInterval('instant',iso(lo+1)+'/'+iso(hi+1))
      expect(core.intersect(i,j),note).toEqual(core.intersect(j,i))
      const d = date(iso(a).slice(0,10))
      expect(core.parsePattern('date',core.formatPattern(d,'dd/MM/yyyy'),'dd/MM/yyyy'),note).toEqual(d)
    }
  })
})
