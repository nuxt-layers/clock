import type { ClockPort, TemporalKind, Value } from '@nuxt-layers/clock/core'

export const fixedInstant = '2026-11-08T17:00:00.123456789Z'
export const fixedPort = (): ClockPort => ({ now: () => fixedInstant })
export const value = (kind: TemporalKind, text: string): Value => ({ kind, value: text })
export const instant = (text: string): Value => value('instant', text)
export const date = (text: string): Value => value('date', text)
export const canonicalCases = [
  ['instant', '2026-11-05T14:30:00', 'Z'],
  ['date', '2026-11-05', ''],
  ['time', '14:30:00', ''],
  ['localDateTime', '2026-11-05T14:30:00', ''],
  ['zonedDateTime', '2026-11-05T14:30:00', '+00:00[Europe/London]'],
] as const
export const durationCeilings = [
  ['P', 'Y', 9999], ['P', 'M', 119988], ['P', 'W', 521722], ['P', 'D', 3652059],
  ['PT', 'H', 87649416], ['PT', 'M', 5258964960], ['PT', 'S', 315537897600],
] as const
export function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>(done => { resolve = done })
  return { promise, resolve }
}
// Fixed seed; independent integer generator, no production parsing as an oracle.
export function generator(seed = 0x434c4b) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state
  }
}
