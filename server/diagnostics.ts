import { useRuntimeConfig } from 'nuxt/server'
import { useServerClock, useRequiredServerClock, serverTimeRuleProvenance, type ClockPort } from './index'
import type { ClockDiagnosticPreferences, ClockDiagnosticSample } from '../shared/diagnostics'

export type { ClockDiagnosticPreferences, ClockDiagnosticSample } from '../shared/diagnostics'

/**
 * Called only inside a host-authorised Nitro handler. No automatic route,
 * tenant lookup, credential exposure or claim of UTC source assurance.
 */
export function readClockDiagnosticSample(options: {
  preferences?: ClockDiagnosticPreferences
  provider?: ClockPort
} = {}): ClockDiagnosticSample {
  const defaults = useRuntimeConfig().public.clock as Partial<ClockDiagnosticPreferences>
  const preferences: ClockDiagnosticPreferences = options.preferences ?? {
    locale: defaults.locale ?? 'en-GB', timeZone: defaults.timeZone ?? 'UTC', hourCycle: defaults.hourCycle ?? 'h23',
    datePattern: 'dd/MM/yyyy', timePattern: 'HH:mm:ss', dateTimePattern: 'dd/MM/yyyy HH:mm:ss',
  }
  const clock = options.provider
    ? useRequiredServerClock(options.provider, preferences)
    : useServerClock(preferences)
  // Validate every host-provided pattern before returning it to the viewer.
  clock.formatPattern(clock.parse('date', '2026-11-30'), preferences.datePattern)
  clock.formatPattern(clock.parse('time', '12:30:00'), preferences.timePattern)
  clock.formatPattern(clock.parse('localDateTime', '2026-11-30T12:30:00'), preferences.dateTimePattern)
  return {
    instant: clock.now(),
    source: options.provider ? 'host-provider' : 'server-system-clock',
    assurance: 'not-verified',
    preferences: { ...preferences },
    preferenceSource: options.preferences ? 'host-resolved' : 'clock-defaults',
    zones: clock.timeZones(),
    rules: serverTimeRuleProvenance(),
  }
}
