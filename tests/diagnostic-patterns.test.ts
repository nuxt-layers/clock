import { describe, expect, it } from 'vitest'
import { formatDiagnosticSample, type ClockDiagnosticPreferences } from '../shared/diagnostics'

const defaults: ClockDiagnosticPreferences = {
  locale: 'en-GB', timeZone: 'UTC', hourCycle: 'h23', firstDayOfWeek: 1, calendar: 'gregory',
  datePattern: 'dd/MM/yyyy', timePattern: 'HH:mm:ss', dateTimePattern: 'dd/MM/yyyy HH:mm:ss',
}
const sample = '2026-11-30T22:22:27.123456789Z'

describe('Clock diagnostic display patterns', () => {
  it('formats the real instant in UTC without a zone suffix', () => {
    expect(formatDiagnosticSample(sample, defaults, 'localDateTime')).toBe('30/11/2026 22:22:27')
    expect(formatDiagnosticSample(sample, defaults, 'time')).toBe('22:22:27')
    expect(formatDiagnosticSample(sample, defaults, 'date')).toBe('30/11/2026')
  })
  it('preserves the selected civil date across positive and negative offsets', () => {
    expect(formatDiagnosticSample(sample, { ...defaults, timeZone: 'Asia/Tokyo' }, 'localDateTime')).toBe('01/12/2026 07:22:27')
    expect(formatDiagnosticSample(sample, { ...defaults, timeZone: 'America/New_York' }, 'localDateTime')).toBe('30/11/2026 17:22:27')
  })
  it('reports invalid patterns using the Clock contract', () => {
    expect(() => formatDiagnosticSample(sample, { ...defaults, dateTimePattern: 'qqqq' }, 'localDateTime')).toThrowError('CLOCK_INVALID_PATTERN')
  })
})
