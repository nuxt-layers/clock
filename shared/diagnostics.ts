import { createClock, type Instant, type ReadingSource } from './core'
import type { ClockPreferences } from './settings'

/** Host-resolved presentation values, never a preference store. */
export type ClockDiagnosticPreferences = ClockPreferences

export type ClockDiagnosticSample = {
  instant: Instant
  source: ReadingSource
  assurance: 'not-verified'
  preferences: ClockDiagnosticPreferences
  preferenceSource: 'host-resolved' | 'clock-defaults'
  zones: readonly string[]
  rules: {
    runtime: 'node'
    nodeVersion: string
    v8Version: string
    icuVersion: string | null
    tzdbVersion: string | null
    evidence: 'runtime-reported'
  }
}

/** Convert a server instant to civil time before applying a display-only pattern. */
export function formatDiagnosticSample(instant: Instant, preferences: ClockDiagnosticPreferences, kind: 'date' | 'time' | 'localDateTime'): string {
  const clock = createClock(preferences)
  const zoned = clock.toZone(instant, preferences.timeZone)
  // Clock's canonical zoned value ends in ±HH:mm[IANA/Zone].
  const local = zoned.slice(0, zoned.lastIndexOf('[') - 6)
  if (kind === 'date') return clock.formatPattern(clock.parse('date', local.slice(0, 10)), preferences.datePattern)
  if (kind === 'time') return clock.formatPattern(clock.parse('time', local.slice(11)), preferences.timePattern)
  return clock.formatPattern(clock.parse('localDateTime', local), preferences.dateTimePattern)
}
