<script setup lang="ts">
import { mockConfigurationAnswer } from '#shared/mock-configuration'

// Mocked resolved viewer settings: identical for the initial SSR and hydration.
const showDiagnostics = ref(false)
const preferences = mockConfigurationAnswer()
const clock = useClock(preferences)
const date = clock.parse('date', '2026-11-05')
const formattedDate = clock.formatPattern(date, preferences.datePattern)
const restored = clock.parsePattern('date', formattedDate, preferences.datePattern)

// Runtime probe for tests/browsers.mjs: deterministic results computed during SSR and again
// in each browser during hydration, so any engine difference is a hydration mismatch.
// Compare locale-sensitive output as well; incompatible locale/rule data must fail parity.
const instant = clock.parse('instant', '2026-03-29T00:30:00.123456789Z')
const autumn = '2026-10-25T01:30:00'
const probe = JSON.stringify({
  nanoseconds: clock.serialise(clock.add(instant, { seconds: 1 })),
  zone: clock.toZone(instant.value, 'Europe/London'),
  springGap: clock.resolveLocal('2026-03-29T01:30:00', 'Europe/London', 'compatible'),
  autumnEarlier: clock.resolveLocal(autumn, 'Europe/London', 'earlier'),
  autumnLater: clock.resolveLocal(autumn, 'Europe/London', 'later'),
  farZone: clock.toZone('2026-11-08T17:00:00Z', 'Pacific/Kiritimati'),
  tzdata2024a: clock.toZone('2026-07-01T00:00:00Z', 'Asia/Almaty'),
  tzdata2024b: clock.toZone('2026-07-01T00:00:00Z', 'America/Asuncion'),
  halfHourDst: clock.toZone('2026-07-01T00:00:00Z', 'Australia/Lord_Howe'),
  leapDay: clock.add(clock.parse('date', '2028-01-31'), { months: 1 }).value,
  pattern: clock.formatPattern(clock.parse('localDateTime', '2026-11-08T17:05:09.120'), "EEEE d MMMM yyyy 'at' h:mm:ss.SSS a"),
  parsedPattern: clock.parsePattern('time', '5:30 PM', 'h:mm a').value,
  httpDate: clock.formatInterchange(instant, 'httpDate'),
  numericDate: clock.formatInterchange(instant, 'numericDate'),
  rfc850: clock.parseInterchange('httpDate', 'Sunday, 06-Nov-94 08:49:37 GMT').value,
  utcTime: clock.parseInterchange('asn1UtcTime', '491231235959Z').value,
  timeZones: clock.timeZones().join(' '),
  formatted: clock.format(instant, { locale: 'en-GB', timeZone: 'UTC', dateStyle: 'full', timeStyle: 'medium' }),
  range: clock.formatRange(clock.parse('date','2026-11-05'),clock.parse('date','2026-11-07'),{locale:'en-GB',dateStyle:'medium'}),
  relative: clock.formatRelative(clock.parse('date','2026-11-07'),date,{locale:'en-GB'}),
  duration: clock.formatDuration(clock.parseDuration('PT1H30M'),{locale:'en-GB',style:'long'}),
  zoneDescription: clock.describeZone('Europe/London',instant.value,'en-GB'),
  calendars: ['gregory','buddhist','japanese','roc','persian','hebrew','islamic-umalqura'].map(calendar=>clock.format(date,{calendar:calendar as import('@nuxt-layers/clock/core').DisplayCalendar,locale:'en-GB',dateStyle:'long'})),
  difference: clock.difference(clock.parse('instant', '2026-10-24T11:00:00Z'), instant, 'milliseconds'),
  midpoint: clock.midpoint(instant, clock.parse('instant', '2026-03-29T00:30:00.123456792Z')).value,
  zoneChecks: ['Europe/Kiev', 'Etc/UTC', 'europe/london', '+01:00'].map(clock.isValidTimeZone),
})
</script>

<template>
  <main class="min-h-screen bg-fill-floor-default p-step-md text-pen-floor-default font-sans">
    <h1 class="text-title font-bold">Clock consumer</h1>
    <time :datetime="restored.value">{{ formattedDate }}</time>
    <pre data-runtime-probe class="my-step-md whitespace-pre-wrap break-all text-caption">{{ probe }}</pre>
    <button type="button" class="inline-flex items-center justify-center rounded-control border px-step-sm py-step-xs text-label font-semibold border-edge-secondary-default bg-fill-secondary-default text-pen-secondary-default hover:border-edge-secondary-hover hover:bg-fill-secondary-hover hover:text-pen-secondary-hover active:border-edge-secondary-active active:bg-fill-secondary-active active:text-pen-secondary-active disabled:border-edge-secondary-disabled disabled:bg-fill-secondary-disabled disabled:text-pen-secondary-disabled focus-visible:outline-focus focus-visible:outline-offset-focus focus-visible:outline-edge-floor-active" @click="showDiagnostics = !showDiagnostics">{{ showDiagnostics ? 'Hide Clock diagnostics' : 'Show Clock diagnostics' }}</button>
    <ClockDiagnostics v-if="showDiagnostics" />
  </main>
</template>
