import type { ClockSettings, Instant } from './core'

/** Host-resolved presentation values, never a preference store. */
export type ClockDiagnosticPreferences = Required<ClockSettings> & {
  datePattern: string
  timePattern: string
  dateTimePattern: string
}

export type ClockDiagnosticSample = {
  instant: Instant
  source: 'server-system-clock' | 'host-provider'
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
