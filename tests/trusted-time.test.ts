import { describe, expect, it } from 'vitest'
import { ClockError, createClock, createRequiredClock, parse } from '../shared/core'
import { resolveServerLocalWithProvenance, serverTimeRuleProvenance } from '../server/provenance'

describe('explicit trusted host provider', () => {
  const instant = '2026-11-30T18:33:00.123456789Z'

  it('does not change the accepted clock or the provider value', () => {
    const clock = createRequiredClock({ now: () => instant }, { timeZone: 'Europe/London' })
    expect(clock.now()).toBe(instant)
    expect(clock.today()).toBe('2026-11-30')
    expect(createClock().now()).toMatch(/Z$/)
  })

  it('refuses an absent provider instead of falling back to system time', () => {
    for (const provider of [null, undefined]) {
      expect(() => createRequiredClock(provider)).toThrowError('CLOCK_INVALID_CONFIG')
    }
  })

  it('fails explicitly when a required reading is invalid or the provider fails', () => {
    const invalid = createRequiredClock({ now: () => 'not an instant' })
    const unavailable = createRequiredClock({ now: () => { throw new Error('source unavailable') } })
    expect(() => invalid.now()).toThrowError(ClockError)
    expect(() => unavailable.now()).toThrowError('CLOCK_INVALID_INPUT')
    expect(() => unavailable.today()).toThrowError('CLOCK_INVALID_INPUT')
    expect(unavailable.parse('date', '2026-11-30')).toEqual(parse('date', '2026-11-30'))
  })

  it('keeps providers isolated and does not claim monotonic wall time', () => {
    let current = instant
    const first = createRequiredClock({ now: () => current })
    const second = createRequiredClock({ now: () => '2026-01-01T00:00:00Z' })
    expect(first.now()).toBe(instant)
    current = '2026-11-30T18:32:59Z'
    expect(first.now()).toBe(current)
    expect(second.now()).toBe('2026-01-01T00:00:00Z')
  })
})

describe('server rule provenance', () => {
  it('reports actual runtime metadata without fabricating missing versions', () => {
    const versions = (globalThis as typeof globalThis & { process: { versions: Record<string, string | undefined> } }).process.versions
    expect(serverTimeRuleProvenance()).toEqual({
      runtime: 'node',
      nodeVersion: versions.node,
      v8Version: versions.v8,
      icuVersion: versions.icu ?? null,
      tzdbVersion: versions.tz ?? null,
      evidence: 'runtime-reported',
    })
  })

  it('preserves original local intent and DST disambiguation', () => {
    const local = '2026-10-25T01:30:00.123456789'
    const earlier = resolveServerLocalWithProvenance(local, 'Europe/London', 'earlier')
    const later = resolveServerLocalWithProvenance(local, 'Europe/London', 'later')
    expect(earlier).toMatchObject({
      localDateTime: local, timeZone: 'Europe/London', disambiguation: 'earlier',
      zonedDateTime: local + '+01:00[Europe/London]',
      instant: '2026-10-25T00:30:00.123456789Z',
    })
    expect(later.instant).toBe('2026-10-25T01:30:00.123456789Z')
    expect(later.rules).toEqual(earlier.rules)
    expect(() => resolveServerLocalWithProvenance(local, 'Europe/London')).toThrowError('CLOCK_AMBIGUOUS_LOCAL_TIME')
  })

  it('does not fabricate resolution for a DST gap', () => {
    expect(() => resolveServerLocalWithProvenance('2026-03-29T01:30:00', 'Europe/London')).toThrowError('CLOCK_NONEXISTENT_LOCAL_TIME')
  })
})
