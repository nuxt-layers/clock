import { fileURLToPath } from 'node:url'
import { defineNuxtConfig } from 'nuxt/config'

export default defineNuxtConfig({
  // Registers the opt-in diagnostics route when the host sets `clock.diagnostics.route`.
  modules: [fileURLToPath(new URL('./integration/module', import.meta.url))],
  runtimeConfig: {
    public: {
      clock: {
        locale: 'en-GB',
        timeZone: 'UTC',
        hourCycle: 'h23',
        firstDayOfWeek: 1,
        calendar: 'gregory',
        datePattern: 'dd/MM/yyyy',
        timePattern: 'HH:mm:ss',
        dateTimePattern: 'dd/MM/yyyy HH:mm:ss',
      },
    },
  },
})
