import { describe, expect, it } from 'vitest'
import { ClockError, resolveLocal, parse, createRequiredClock, type ClockErrorCode } from '../shared/core'
import { clockErrorCatalogue, clockErrorMessageKey, normaliseClockFailure } from '../shared/error-normalisation'
import { clockMessages } from '../shared/messages'

const codes: ClockErrorCode[] = ['CLOCK_INVALID_CONFIG', 'CLOCK_INVALID_PATTERN', 'CLOCK_INVALID_INPUT', 'CLOCK_INVALID_TIME_ZONE',
  'CLOCK_AMBIGUOUS_LOCAL_TIME', 'CLOCK_NONEXISTENT_LOCAL_TIME', 'CLOCK_INCOMPATIBLE_TYPES', 'CLOCK_UNSUPPORTED_OPERATION', 'CLOCK_OUT_OF_RANGE',
  'CLOCK_PROVIDER_UNAVAILABLE', 'CLOCK_UNAUTHENTICATED', 'CLOCK_FORBIDDEN', 'CLOCK_AUTHORISATION_UNAVAILABLE']

describe('Clock operational error normalisation', () => {
  it('publishes an immutable schema-1 catalogue covering every public code', () => {
    expect(clockErrorCatalogue).toMatchObject({ schemaVersion: 1, source: 'clock', revision: '2' })
    expect(Object.isFrozen(clockErrorCatalogue)).toBe(true)
    expect(Object.isFrozen(clockErrorCatalogue.definitions)).toBe(true)
    expect(clockErrorCatalogue.definitions.every(Object.isFrozen)).toBe(true)
    expect(clockErrorCatalogue.definitions.map(definition => definition.code).sort()).toEqual([...codes].sort())
  })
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

  it('classifies a provider failure from the error itself, without caller qualification', () => {
    const provider = createRequiredClock({ now: () => { throw Error('secret provider payload') } })
    try { provider.now(); expect.unreachable() } catch (error) {
      expect(error).toBeInstanceOf(ClockError)
      const result = normaliseClockFailure(error, { outcome: 'unknown' }, { publicCode: true, diagnostic: true })
      expect(result.public).toMatchObject({ code: 'CLOCK_PROVIDER_UNAVAILABLE', category: 'unavailable', retry: 'conditional' })
      expect(result.diagnostic).toMatchObject({ source: 'clock', outcome: 'unknown' })
      expect(JSON.stringify(result)).not.toContain('secret')
    }
  })

  it('still accepts the caller-supplied provider-unavailable qualification', () => {
    const result = normaliseClockFailure(new Error('secret'), { outcome: 'unknown' }, { publicCode: true }, 'provider-unavailable')
    expect(result.public).toMatchObject({ code: 'CLOCK_PROVIDER_UNAVAILABLE', category: 'unavailable', retry: 'conditional' })
    expect(JSON.stringify(result)).not.toContain('secret')
  })

  it('keeps unknown failures generic and never projects ClockError parameters', () => {
    const error = new ClockError('CLOCK_INVALID_INPUT', { private: 'secret' })
    expect(normaliseClockFailure(error).public.code).toBe('unclassified')
    expect(JSON.stringify(normaliseClockFailure(error, {}, { publicCode: true, diagnostic: true }))).not.toContain('secret')
    expect(normaliseClockFailure(new Proxy({}, { getPrototypeOf() { throw Error('secret') } }), {}, { publicCode: true }).public.code).toBe('unclassified')
  })

  it('recognises every public code and maps it to a message in the source catalogue', () => {
    for (const code of codes) {
      expect(normaliseClockFailure(new ClockError(code), {}, { publicCode: true }).public.code, code).toBe(code)
      const key = clockErrorMessageKey(code)
      expect(key, code).toMatch(/^clock\.error\./)
      expect(clockMessages[key!], code).toBeTruthy()
    }
    expect(clockErrorMessageKey('CLOCK_SOMETHING_ELSE')).toBeUndefined()
    expect(clockErrorMessageKey(undefined)).toBeUndefined()
    expect(clockMessages['clock.error.unknown']).toBeTruthy()
  })

  it('uses kebab-case message keys and the design categories for the 1.3 codes', () => {
    expect(clockErrorMessageKey('CLOCK_INVALID_TIME_ZONE')).toBe('clock.error.invalid-time-zone')
    expect(clockErrorMessageKey('CLOCK_OUT_OF_RANGE')).toBe('clock.error.out-of-range')
    for (const [code, category, retry] of [
      ['CLOCK_OUT_OF_RANGE', 'invalid', 'no'],
      ['CLOCK_UNAUTHENTICATED', 'unauthenticated', 'conditional'],
      ['CLOCK_FORBIDDEN', 'forbidden', 'no'],
      ['CLOCK_AUTHORISATION_UNAVAILABLE', 'unavailable', 'conditional'],
    ] as const) expect(normaliseClockFailure(new ClockError(code), {}, { publicCode: true }).public, code).toMatchObject({ code, category, retry })
  })
})
