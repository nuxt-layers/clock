<script setup lang="ts">
import { computed, ref } from 'vue'
import { createClock, createRequiredClock, type Disambiguation, type InterchangeFormat } from '../../../shared/core'
import { formatDiagnosticSample } from '../../../shared/diagnostics'
import { diagnosticResult, useClockDiagnostics } from '../../composables/useClockDiagnostics'

const props = defineProps<{ endpoint: string }>()
const { data, status, error, refresh, browserInstant, preferences, zoneSearch, zones, resetPreferences, preview, selected, delta } = useClockDiagnostics(props.endpoint)
const core = createClock()
const local = ref('2026-10-25T03:30:00')
const dstZone = ref('Europe/London')
const policy = ref<Disambiguation>('reject')
const dst = computed(() => diagnosticResult(() => {
  const zoned = core.resolveLocal(local.value, dstZone.value, policy.value)
  return zoned + ' → ' + core.toInstant(zoned)
}))
const dstGuidance = computed(() => {
  if (dst.value.value === 'CLOCK_AMBIGUOUS_LOCAL_TIME') return 'This local time occurs twice. Select earlier or later to choose the intended occurrence.'
  if (dst.value.value === 'CLOCK_NONEXISTENT_LOCAL_TIME') return 'This local time does not exist because the clocks moved forward. Enter a valid time, or select earlier or later to demonstrate the adjustment.'
  return dst.value.error ? 'Check the local date, time and time-zone identifier.' : null
})
const date = ref('2026-01-31')
const amount = ref<number | string>(1)
const dateUnit = ref<'days' | 'weeks' | 'months' | 'years'>('months')
const calendar = computed(() => diagnosticResult(() => core.add(core.parse('date', date.value), { [dateUnit.value]: typeof amount.value === 'number' ? amount.value : NaN }).value))
const from = ref('2026-03-28T12:00:00Z')
const to = ref('2026-03-29T11:00:00Z')
const elapsedUnit = ref<'hours' | 'minutes' | 'seconds' | 'milliseconds'>('hours')
const elapsed = computed(() => diagnosticResult(() => core.difference(core.parse('instant', from.value), core.parse('instant', to.value), elapsedUnit.value)))
const format = ref<InterchangeFormat>('rfc3339')
const input = ref('2026-11-08T17:00:00Z')
const examples: Record<InterchangeFormat, string> = {
  rfc3339: '2026-11-08T17:00:00Z', numericDate: '1794157200', epochMilliseconds: '1794157200000',
  httpDate: 'Sun, 08 Nov 2026 17:00:00 GMT', rfc5322: 'Sun, 08 Nov 2026 17:00:00 +0000',
  iso8601Basic: '20261108T170000Z', asn1UtcTime: '261108170000Z', asn1GeneralizedTime: '20261108170000Z',
}
const protocol = computed(() => diagnosticResult(() => {
  const clock = createRequiredClock({ now: () => {
    if (!data.value || error.value) throw new Error('Server sample unavailable')
    return data.value.instant
  } })
  const parsed = clock.parseInterchange(format.value, input.value)
  return parsed.value + ' → ' + clock.formatInterchange(parsed, format.value)
}))
const failed = ref(false)
const simulation = createRequiredClock({ now: () => {
  if (failed.value) throw new Error('Simulated outage')
  return '2026-11-30T12:00:00Z'
} })
const simulatedNow = computed(() => diagnosticResult(() => simulation.now(), 'provider-unavailable'))
const simulatedConversion = computed(() => diagnosticResult(() => simulation.parseInterchange('rfc3339', '2026-11-30T12:00:00Z').value))
const timePatternPreview = computed(() => diagnosticResult(() => {
  if (!data.value || !preferences.value) return 'Waiting for server sample'
  return formatDiagnosticSample(data.value.instant, preferences.value, 'time')
}))
const patternInput = ref('30/11/2026')
const parsedPattern = computed(() => diagnosticResult(() => {
  if (!preferences.value) return 'Waiting for preferences'
  return core.parsePattern('date', patternInput.value, preferences.value.datePattern).value
}))
</script>

<template>
  <section class="clock-diagnostics mx-auto w-full max-w-7xl space-y-step-lg bg-fill-floor-default p-step-md text-pen-floor-default font-sans lg:p-step-xl" aria-label="Clock diagnostics">
    <header class="clock-heading flex flex-wrap items-center justify-between gap-step-md">
      <div>
        <p class="clock-kicker text-caption font-semibold tracking-caps text-pen-floor-default">FOUNDATION / DIAGNOSTICS</p>
        <h1 class="text-title font-bold">Clock verification</h1>
        <p>Inspect server time, presentation preferences and deterministic temporal operations.</p>
      </div>
      <button type="button" class="clock-button inline-flex items-center justify-center rounded-control border px-step-sm py-step-xs text-label font-semibold border-edge-secondary-default bg-fill-secondary-default text-pen-secondary-default hover:border-edge-secondary-hover hover:bg-fill-secondary-hover hover:text-pen-secondary-hover active:border-edge-secondary-active active:bg-fill-secondary-active active:text-pen-secondary-active disabled:border-edge-secondary-disabled disabled:bg-fill-secondary-disabled disabled:text-pen-secondary-disabled focus-visible:outline-focus focus-visible:outline-offset-focus focus-visible:outline-edge-floor-active" :disabled="status === 'pending'" @click="refresh()">Refresh server sample</button>
    </header>
    <p v-if="error" role="alert" class="clock-alert rounded-panel border border-edge-error-default bg-fill-error-default p-step-md text-pen-error-default font-semibold">Server sample unavailable. Any previous values are stale; browser time is not a substitute.</p>
    <p v-else-if="!data" role="status">Waiting for the host's server sample…</p>
    <div class="clock-grid clock-time-grid grid grid-cols-1 gap-step-md md:grid-cols-3">
      <section class="clock-panel min-w-0 space-y-step-sm rounded-panel border border-edge-base-default bg-fill-base-default p-step-md text-pen-base-default">
        <h2 class="text-heading font-semibold">Server UTC</h2>
        <time v-if="data" class="clock-display block break-all text-3xl font-semibold tabular-nums" :datetime="data.instant">{{ data.instant.slice(11, 19) }}</time>
        <p v-else class="clock-display block break-all text-3xl font-semibold tabular-nums">—</p>
        <p>{{ data?.instant.slice(0, 10) ?? 'No server reading' }} · UTC</p>
        <p class="clock-muted text-caption">{{ error ? 'Stale' : 'Server sample' }} · {{ data?.source ?? 'Unavailable' }}</p>
      </section>
      <section class="clock-panel min-w-0 space-y-step-sm rounded-panel border border-edge-base-default bg-fill-base-default p-step-md text-pen-base-default">
        <h2 class="text-heading font-semibold">Selected time zone</h2>
        <p class="clock-display clock-selected block break-all text-2xl font-semibold tabular-nums">{{ selected.value }}</p>
        <p>{{ preferences?.timeZone ?? 'No zone selected' }}</p>
        <p class="clock-muted text-caption">Converted from the same server sample</p>
      </section>
      <section class="clock-panel min-w-0 space-y-step-sm rounded-panel border border-edge-base-default bg-fill-base-default p-step-md text-pen-base-default">
        <h2 class="text-heading font-semibold">Browser comparison</h2>
        <p class="clock-display block break-all text-3xl font-semibold tabular-nums">{{ browserInstant ? browserInstant.slice(11, 19) : '—' }}</p>
        <p>{{ browserInstant ? browserInstant.slice(0, 10) : 'Awaiting browser' }} · UTC</p>
        <p class="clock-muted text-caption">Browser minus server: {{ delta.value }} ms (includes request latency; not synchronisation evidence)</p>
      </section>
    </div>

    <div class="clock-grid clock-main-grid grid grid-cols-1 gap-step-md lg:grid-cols-2">
      <section class="clock-panel min-w-0 space-y-step-sm rounded-panel border border-edge-base-default bg-fill-base-default p-step-md text-pen-base-default">
        <div class="clock-section-heading flex flex-wrap items-center justify-between gap-step-sm"><h2 class="text-heading font-semibold">Presentation preferences</h2><button type="button" class="clock-button inline-flex items-center justify-center rounded-control border px-step-sm py-step-xs text-label font-semibold border-edge-secondary-default bg-fill-secondary-default text-pen-secondary-default hover:border-edge-secondary-hover hover:bg-fill-secondary-hover hover:text-pen-secondary-hover active:border-edge-secondary-active active:bg-fill-secondary-active active:text-pen-secondary-active disabled:border-edge-secondary-disabled disabled:bg-fill-secondary-disabled disabled:text-pen-secondary-disabled focus-visible:outline-focus focus-visible:outline-offset-focus focus-visible:outline-edge-base-active" :disabled="!data" @click="resetPreferences">Reset to server values</button></div>
        <p class="clock-muted text-caption">Source: {{ data?.preferenceSource ?? 'Unavailable' }}. Edits are temporary previews, not saved settings.</p>
        <div v-if="preferences" class="clock-fields grid grid-cols-1 gap-step-sm sm:grid-cols-2">
          <label class="grid min-w-0 gap-step-xs text-label font-medium">Locale (BCP 47)<input class="block w-full min-w-0 rounded-control border border-edge-input-default bg-fill-input-default px-step-sm py-step-xs text-body text-pen-input-default focus-visible:outline-focus focus-visible:outline-offset-focus focus-visible:outline-edge-base-active" v-model="preferences.locale" maxlength="64"></label>
          <label class="grid min-w-0 gap-step-xs text-label font-medium">Search time zones<input class="block w-full min-w-0 rounded-control border border-edge-input-default bg-fill-input-default px-step-sm py-step-xs text-body text-pen-input-default focus-visible:outline-focus focus-visible:outline-offset-focus focus-visible:outline-edge-base-active" v-model="zoneSearch" type="search" placeholder="e.g. Tokyo"></label>
          <label class="grid min-w-0 gap-step-xs text-label font-medium">Time zone<select aria-label="Time zone" class="block w-full min-w-0 rounded-control border border-edge-input-default bg-fill-input-default px-step-sm py-step-xs text-body text-pen-input-default focus-visible:outline-focus focus-visible:outline-offset-focus focus-visible:outline-edge-base-active" v-model="preferences.timeZone"><option class="bg-fill-input-default text-pen-input-default" v-for="zone in zones" :key="zone" :value="zone">{{ zone }}</option></select></label>
          <label class="grid min-w-0 gap-step-xs text-label font-medium">Hour cycle<select aria-label="Hour cycle" class="block w-full min-w-0 rounded-control border border-edge-input-default bg-fill-input-default px-step-sm py-step-xs text-body text-pen-input-default focus-visible:outline-focus focus-visible:outline-offset-focus focus-visible:outline-edge-base-active" v-model="preferences.hourCycle"><option class="bg-fill-input-default text-pen-input-default" v-for="cycle in ['h11','h12','h23','h24']" :key="cycle">{{ cycle }}</option></select></label>
          <label class="grid min-w-0 gap-step-xs text-label font-medium">Date pattern<input class="block w-full min-w-0 rounded-control border border-edge-input-default bg-fill-input-default px-step-sm py-step-xs text-body text-pen-input-default focus-visible:outline-focus focus-visible:outline-offset-focus focus-visible:outline-edge-base-active" v-model="preferences.datePattern" maxlength="128"></label>
          <label class="grid min-w-0 gap-step-xs text-label font-medium">Time pattern<input class="block w-full min-w-0 rounded-control border border-edge-input-default bg-fill-input-default px-step-sm py-step-xs text-body text-pen-input-default focus-visible:outline-focus focus-visible:outline-offset-focus focus-visible:outline-edge-base-active" v-model="preferences.timePattern" maxlength="128"></label>
          <label class="clock-wide grid min-w-0 gap-step-xs text-label font-medium sm:col-span-2">Date and time pattern<input class="block w-full min-w-0 rounded-control border border-edge-input-default bg-fill-input-default px-step-sm py-step-xs text-body text-pen-input-default focus-visible:outline-focus focus-visible:outline-offset-focus focus-visible:outline-edge-base-active" v-model="preferences.dateTimePattern" maxlength="128"></label>
        </div>
        <div class="clock-result grid gap-step-xs rounded-control border border-edge-base-default bg-fill-base-default p-step-sm text-pen-base-default tabular-nums" role="status"><span class="text-caption">Formatted result</span><strong class="break-all rounded-control border p-step-xs text-xl" :class="preview.error ? 'clock-error border-edge-error-default bg-fill-error-default text-pen-error-default font-semibold' : 'border-edge-base-default bg-fill-base-default text-pen-base-default'">{{ preview.value }}</strong></div>
        <p>Time pattern result: <output class="break-all rounded-control border px-step-xs" :class="timePatternPreview.error ? 'clock-error border-edge-error-default bg-fill-error-default text-pen-error-default font-semibold' : 'border-edge-base-default bg-fill-base-default text-pen-base-default'">{{ timePatternPreview.value }}</output></p>
        <label class="grid min-w-0 gap-step-xs text-label font-medium">Parse a date with the selected pattern<input class="block w-full min-w-0 rounded-control border border-edge-input-default bg-fill-input-default px-step-sm py-step-xs text-body text-pen-input-default focus-visible:outline-focus focus-visible:outline-offset-focus focus-visible:outline-edge-base-active" v-model="patternInput" maxlength="256"></label>
        <output class="clock-output block break-all rounded-control border p-step-sm text-body tabular-nums" :class="parsedPattern.error ? 'clock-error border-edge-error-default bg-fill-error-default text-pen-error-default font-semibold' : 'border-edge-base-default bg-fill-base-default text-pen-base-default'">{{ parsedPattern.value }}</output>
      </section>
      <section class="clock-panel min-w-0 space-y-step-sm rounded-panel border border-edge-base-default bg-fill-base-default p-step-md text-pen-base-default">
        <h2 class="text-heading font-semibold">Time-source assurance</h2>
        <p v-if="!data || error" class="clock-notice rounded-control border border-edge-warning-default bg-fill-warning-default p-step-sm text-pen-warning-default font-semibold">Ordinary server sample unavailable or stale. Refresh the sample; if it remains unavailable, check the host connection.</p>
        <p v-else class="clock-muted text-caption">The ordinary server reading is not independently assured. Infrastructure-qualified UTC is a separate reading, not an upgrade of this sample.</p>
        <slot name="infrastructure-assurance">
          <p class="clock-muted text-caption">No infrastructure assurance panel supplied by this host. Consult its infrastructure status before relying on qualified UTC.</p>
        </slot>
        <h3 class="text-lg font-semibold">Ordinary sample and runtime provenance</h3>
        <dl class="clock-facts divide-y divide-edge-base-default">
          <div class="grid grid-cols-1 gap-step-xs py-step-sm sm:grid-cols-2"><dt class="font-medium">Provider</dt><dd class="min-w-0 break-all tabular-nums">{{ data?.source ?? 'Unavailable' }}</dd></div>
          <div class="grid grid-cols-1 gap-step-xs py-step-sm sm:grid-cols-2"><dt class="font-medium">Sample assurance</dt><dd class="min-w-0 break-all tabular-nums">{{ data?.assurance ?? 'Unavailable' }}</dd></div>
          <div class="grid grid-cols-1 gap-step-xs py-step-sm sm:grid-cols-2"><dt class="font-medium">Node</dt><dd class="min-w-0 break-all tabular-nums">{{ data?.rules.nodeVersion ?? 'Unknown' }}</dd></div>
          <div class="grid grid-cols-1 gap-step-xs py-step-sm sm:grid-cols-2"><dt class="font-medium">V8</dt><dd class="min-w-0 break-all tabular-nums">{{ data?.rules.v8Version ?? 'Unknown' }}</dd></div>
          <div class="grid grid-cols-1 gap-step-xs py-step-sm sm:grid-cols-2"><dt class="font-medium">ICU</dt><dd class="min-w-0 break-all tabular-nums">{{ data?.rules.icuVersion ?? 'Unknown' }}</dd></div>
          <div class="grid grid-cols-1 gap-step-xs py-step-sm sm:grid-cols-2"><dt class="font-medium">Time-zone rules</dt><dd class="min-w-0 break-all tabular-nums">{{ data?.rules.tzdbVersion ?? 'Unknown' }}</dd></div>
          <div class="grid grid-cols-1 gap-step-xs py-step-sm sm:grid-cols-2"><dt class="font-medium">Evidence</dt><dd class="min-w-0 break-all tabular-nums">{{ data?.rules.evidence ?? 'Unavailable' }}</dd></div>
        </dl>
      </section>
    </div>

    <h2 class="clock-tools-heading text-heading font-semibold">Verification facilities</h2>
    <div class="clock-grid clock-main-grid grid grid-cols-1 gap-step-md lg:grid-cols-2">
      <section class="clock-panel min-w-0 space-y-step-sm rounded-panel border border-edge-base-default bg-fill-base-default p-step-md text-pen-base-default">
        <h3 class="text-lg font-semibold">Daylight-saving transitions</h3>
        <p class="clock-muted text-caption">Resolve a civil time using an explicit ambiguity policy.</p>
        <label class="grid min-w-0 gap-step-xs text-label font-medium">Local date and time<input class="block w-full min-w-0 rounded-control border border-edge-input-default bg-fill-input-default px-step-sm py-step-xs text-body text-pen-input-default focus-visible:outline-focus focus-visible:outline-offset-focus focus-visible:outline-edge-base-active" v-model="local" maxlength="40"></label>
        <label class="grid min-w-0 gap-step-xs text-label font-medium">DST time zone<input class="block w-full min-w-0 rounded-control border border-edge-input-default bg-fill-input-default px-step-sm py-step-xs text-body text-pen-input-default focus-visible:outline-focus focus-visible:outline-offset-focus focus-visible:outline-edge-base-active" v-model="dstZone" maxlength="64"></label>
        <label class="grid min-w-0 gap-step-xs text-label font-medium">Disambiguation<select aria-label="Disambiguation" class="block w-full min-w-0 rounded-control border border-edge-input-default bg-fill-input-default px-step-sm py-step-xs text-body text-pen-input-default focus-visible:outline-focus focus-visible:outline-offset-focus focus-visible:outline-edge-base-active" v-model="policy"><option class="bg-fill-input-default text-pen-input-default" v-for="item in ['reject','earlier','later','compatible']" :key="item">{{ item }}</option></select></label>
        <div class="clock-actions flex flex-wrap items-center gap-step-sm"><button type="button" class="clock-button inline-flex items-center justify-center rounded-control border px-step-sm py-step-xs text-label font-semibold border-edge-secondary-default bg-fill-secondary-default text-pen-secondary-default hover:border-edge-secondary-hover hover:bg-fill-secondary-hover hover:text-pen-secondary-hover active:border-edge-secondary-active active:bg-fill-secondary-active active:text-pen-secondary-active disabled:border-edge-secondary-disabled disabled:bg-fill-secondary-disabled disabled:text-pen-secondary-disabled focus-visible:outline-focus focus-visible:outline-offset-focus focus-visible:outline-edge-base-active" @click="local = '2026-10-25T01:30:00'; dstZone = 'Europe/London'; policy = 'reject'">Autumn overlap</button><button type="button" class="clock-button inline-flex items-center justify-center rounded-control border px-step-sm py-step-xs text-label font-semibold border-edge-secondary-default bg-fill-secondary-default text-pen-secondary-default hover:border-edge-secondary-hover hover:bg-fill-secondary-hover hover:text-pen-secondary-hover active:border-edge-secondary-active active:bg-fill-secondary-active active:text-pen-secondary-active disabled:border-edge-secondary-disabled disabled:bg-fill-secondary-disabled disabled:text-pen-secondary-disabled focus-visible:outline-focus focus-visible:outline-offset-focus focus-visible:outline-edge-base-active" @click="local = '2026-03-29T01:30:00'; dstZone = 'Europe/London'; policy = 'reject'">Spring gap</button></div>
        <output class="clock-output block break-all rounded-control border p-step-sm text-body tabular-nums" :class="dst.error ? 'clock-error border-edge-error-default bg-fill-error-default text-pen-error-default font-semibold' : 'border-edge-base-default bg-fill-base-default text-pen-base-default'"><span v-if="dstGuidance" class="block">{{ dstGuidance }}</span><span :class="dstGuidance ? 'block text-caption' : ''">{{ dst.value }}</span></output>
      </section>
      <section class="clock-panel min-w-0 space-y-step-sm rounded-panel border border-edge-base-default bg-fill-base-default p-step-md text-pen-base-default">
        <h3 class="text-lg font-semibold">Calendar and elapsed arithmetic</h3>
        <label class="grid min-w-0 gap-step-xs text-label font-medium">Calendar date<input class="block w-full min-w-0 rounded-control border border-edge-input-default bg-fill-input-default px-step-sm py-step-xs text-body text-pen-input-default focus-visible:outline-focus focus-visible:outline-offset-focus focus-visible:outline-edge-base-active" v-model="date" maxlength="10"></label>
        <div class="clock-fields grid grid-cols-1 gap-step-sm sm:grid-cols-2"><label class="grid min-w-0 gap-step-xs text-label font-medium">Amount<input class="block w-full min-w-0 rounded-control border border-edge-input-default bg-fill-input-default px-step-sm py-step-xs text-body text-pen-input-default focus-visible:outline-focus focus-visible:outline-offset-focus focus-visible:outline-edge-base-active" v-model.number="amount" type="number" step="1"></label><label class="grid min-w-0 gap-step-xs text-label font-medium">Calendar unit<select aria-label="Calendar unit" class="block w-full min-w-0 rounded-control border border-edge-input-default bg-fill-input-default px-step-sm py-step-xs text-body text-pen-input-default focus-visible:outline-focus focus-visible:outline-offset-focus focus-visible:outline-edge-base-active" v-model="dateUnit"><option class="bg-fill-input-default text-pen-input-default" v-for="unit in ['days','weeks','months','years']" :key="unit">{{ unit }}</option></select></label></div>
        <output class="clock-output block break-all rounded-control border p-step-sm text-body tabular-nums" :class="calendar.error ? 'clock-error border-edge-error-default bg-fill-error-default text-pen-error-default font-semibold' : 'border-edge-base-default bg-fill-base-default text-pen-base-default'">{{ calendar.value }}</output>
        <label class="grid min-w-0 gap-step-xs text-label font-medium">Start instant<input class="block w-full min-w-0 rounded-control border border-edge-input-default bg-fill-input-default px-step-sm py-step-xs text-body text-pen-input-default focus-visible:outline-focus focus-visible:outline-offset-focus focus-visible:outline-edge-base-active" v-model="from" maxlength="40"></label><label class="grid min-w-0 gap-step-xs text-label font-medium">End instant<input class="block w-full min-w-0 rounded-control border border-edge-input-default bg-fill-input-default px-step-sm py-step-xs text-body text-pen-input-default focus-visible:outline-focus focus-visible:outline-offset-focus focus-visible:outline-edge-base-active" v-model="to" maxlength="40"></label>
        <label class="grid min-w-0 gap-step-xs text-label font-medium">Elapsed unit<select aria-label="Elapsed unit" class="block w-full min-w-0 rounded-control border border-edge-input-default bg-fill-input-default px-step-sm py-step-xs text-body text-pen-input-default focus-visible:outline-focus focus-visible:outline-offset-focus focus-visible:outline-edge-base-active" v-model="elapsedUnit"><option class="bg-fill-input-default text-pen-input-default" v-for="unit in ['hours','minutes','seconds','milliseconds']" :key="unit">{{ unit }}</option></select></label>
        <output class="clock-output block break-all rounded-control border p-step-sm text-body tabular-nums" :class="elapsed.error ? 'clock-error border-edge-error-default bg-fill-error-default text-pen-error-default font-semibold' : 'border-edge-base-default bg-fill-base-default text-pen-base-default'">{{ elapsed.value }} {{ elapsed.error ? '' : elapsedUnit }}</output>
      </section>
      <section class="clock-panel min-w-0 space-y-step-sm rounded-panel border border-edge-base-default bg-fill-base-default p-step-md text-pen-base-default">
        <h3 class="text-lg font-semibold">Protocol interchange</h3>
        <label class="grid min-w-0 gap-step-xs text-label font-medium">Protocol format<select aria-label="Protocol format" class="block w-full min-w-0 rounded-control border border-edge-input-default bg-fill-input-default px-step-sm py-step-xs text-body text-pen-input-default focus-visible:outline-focus focus-visible:outline-offset-focus focus-visible:outline-edge-base-active" v-model="format" @change="input = examples[format]"><option class="bg-fill-input-default text-pen-input-default" v-for="(_, name) in examples" :key="name" :value="name">{{ name }}</option></select></label>
        <label class="grid min-w-0 gap-step-xs text-label font-medium">Protocol input<input class="block w-full min-w-0 rounded-control border border-edge-input-default bg-fill-input-default px-step-sm py-step-xs text-body text-pen-input-default focus-visible:outline-focus focus-visible:outline-offset-focus focus-visible:outline-edge-base-active" v-model="input" maxlength="64"></label>
        <output class="clock-output block break-all rounded-control border p-step-sm text-body tabular-nums" :class="protocol.error ? 'clock-error border-edge-error-default bg-fill-error-default text-pen-error-default font-semibold' : 'border-edge-base-default bg-fill-base-default text-pen-base-default'">{{ protocol.value }}</output>
        <p class="clock-muted text-caption">Canonical instant → protocol representation. Fractional precision may be reduced by the selected format.</p>
      </section>
      <section class="clock-panel min-w-0 space-y-step-sm rounded-panel border border-edge-base-default bg-fill-base-default p-step-md text-pen-base-default">
        <h3 class="text-lg font-semibold">Provider failure and recovery</h3>
        <p class="clock-muted text-caption">Isolated simulation. Never changes the actual server provider.</p>
        <button type="button" class="clock-button inline-flex items-center justify-center rounded-control border px-step-sm py-step-xs text-label font-semibold border-edge-secondary-default bg-fill-secondary-default text-pen-secondary-default hover:border-edge-secondary-hover hover:bg-fill-secondary-hover hover:text-pen-secondary-hover active:border-edge-secondary-active active:bg-fill-secondary-active active:text-pen-secondary-active disabled:border-edge-secondary-disabled disabled:bg-fill-secondary-disabled disabled:text-pen-secondary-disabled focus-visible:outline-focus focus-visible:outline-offset-focus focus-visible:outline-edge-base-active" :aria-pressed="failed" @click="failed = !failed">{{ failed ? 'Restore simulated provider' : 'Simulate provider failure' }}</button>
        <dl class="clock-facts divide-y divide-edge-base-default"><div class="grid grid-cols-1 gap-step-xs py-step-sm sm:grid-cols-2"><dt class="font-medium">Current instant</dt><dd class="min-w-0 break-all rounded-control border px-step-xs tabular-nums" :class="simulatedNow.error ? 'clock-error border-edge-error-default bg-fill-error-default text-pen-error-default font-semibold' : 'border-edge-base-default bg-fill-base-default text-pen-base-default'">{{ simulatedNow.value }}</dd></div><div class="grid grid-cols-1 gap-step-xs py-step-sm sm:grid-cols-2"><dt class="font-medium">Pure conversion</dt><dd class="min-w-0 break-all tabular-nums">{{ simulatedConversion.value }}</dd></div></dl>
        <p class="clock-muted text-caption">Current-time access fails closed; absolute conversions remain available.</p>
      </section>
    </div>
  </section>
</template>
