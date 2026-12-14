import { defineNuxtPlugin, useRuntimeConfig } from '#imports'
import { ClockError } from '../../shared/core'
import { validateClockPreferences, type ClockPreferences } from '../../shared/settings'

/** Validate application defaults during Nuxt initialisation on both SSR and client. */
export default defineNuxtPlugin(() => {
  try {
    validateClockPreferences(useRuntimeConfig().public.clock as Partial<ClockPreferences>)
  } catch {
    throw new ClockError('CLOCK_INVALID_CONFIG')
  }
})
