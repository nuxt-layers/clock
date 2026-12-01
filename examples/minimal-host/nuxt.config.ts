import { defineNuxtConfig } from 'nuxt/config'
import hostCompatibility from './host-compatibility'

export default defineNuxtConfig({
  ...hostCompatibility,
  extends: ['@nuxt-layers/clock'],
  runtimeConfig: {
    public: {
      clock: {
        locale: 'en-GB',
        timeZone: 'Europe/London',
        hourCycle: 'h23',
      },
    },
  },
})
