import { describe, expect, it } from 'vitest'
import { ClockError, resolveLocal, parse, createRequiredClock } from '../shared/core'
import { normaliseClockFailure } from '../shared/error-normalisation'

describe('Clock operational error normalisation', () => {
  it('retains existing ambiguity and invalid-input codes for presentation', () => {
    for (const [operation, code, category] of [
      [() => resolveLocal('2026-10-25T01:30:00', 'Europe/London'), 'CLOCK_AMBIGUOUS_LOCAL_TIME', 'conflict'],
      [() => parse('date', 'invalid'), 'CLOCK_INVALID_INPUT', 'invalid'],
    ] as const) {
      try { operation(); expect.unreachable() } catch (error) {
        expect(error).toBeInstanceOf(ClockError)
        expect(normaliseClockFailure(error, {}, { publicCode: true }).public).toMatchObject({ code, category, retry: 'no' })
      }
    }
  })
  it('only uses provider unavailability when the source explicitly qualifies it', () => {
    const provider = createRequiredClock({ now: () => { throw Error('secret provider payload') } })
    try { provider.now(); expect.unreachable() } catch (error) {
      expect(error).toBeInstanceOf(ClockError)
      const result = normaliseClockFailure(error, { outcome: 'unknown' }, { publicCode: true, diagnostic: true }, 'provider-unavailable')
      expect(result.public).toMatchObject({ code: 'CLOCK_PROVIDER_UNAVAILABLE', category: 'unavailable', retry: 'conditional' })
      expect(result.diagnostic).toMatchObject({ source: 'clock', outcome: 'unknown' })
      expect(JSON.stringify(result)).not.toContain('secret')
    }
  })
  it('keeps unknown failures generic and never projects ClockError parameters', () => {
    const error = new ClockError('CLOCK_INVALID_INPUT', { private: 'secret' })
    expect(normaliseClockFailure(error).public.code).toBe('unclassified')
    expect(JSON.stringify(normaliseClockFailure(error, {}, { publicCode: true, diagnostic: true }))).not.toContain('secret')
    expect(normaliseClockFailure(new Proxy({}, { getPrototypeOf() { throw Error('secret') } }), {}, { publicCode: true }).public.code).toBe('unclassified')
  })
})
