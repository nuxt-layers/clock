// Host-owned test double: equivalent to Configuration's resolved, authorised values.
import { clockPreferenceDefaults, type ClockPreferences } from '@nuxt-layers/clock/settings'
export type ClockPresentationPreferences = ClockPreferences
export function mockConfigurationAnswer(overrides: Partial<ClockPreferences> = {}): ClockPreferences {
  return { ...clockPreferenceDefaults, timeZone: 'Europe/London', ...overrides }
}
