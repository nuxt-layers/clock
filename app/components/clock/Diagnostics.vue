<script setup lang="ts">
import { computed, ref, onMounted, onBeforeUnmount } from 'vue'
import { createClock, createRequiredClock, type Disambiguation, type InterchangeFormat } from '../../../shared/core'
import { formatDiagnosticSample } from '../../../shared/diagnostics'
import { diagnosticResult, useClockDiagnostics } from '../../composables/useClockDiagnostics'

const props = defineProps<{ endpoint: string }>()
const { data, status, error, refresh, browserInstant, preferences, zoneSearch, zones, resetPreferences, preview, selected, delta } = useClockDiagnostics(props.endpoint)
const sampleState = computed(() => error.value ? (data.value ? 'stale' : 'unavailable') : data.value ? 'observed' : 'checking')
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
const sections = [{ id: 'clock-overview', label: 'Overview', path: 'M12 8v4l3 2 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0' }, { id: 'clock-preferences', label: 'Preferences', path: 'M4 7h16 M4 17h16 M8 4v6 M16 14v6' }, { id: 'clock-assurance', label: 'Assurance', path: 'M12 3l8 4v5c0 5-8 9-8 9s-8-4-8-9V7z M9 12l2 2 4-4' }, { id: 'clock-facilities', label: 'Verification facilities', path: 'M4 5h16v14H4z M8 10l2 2-2 2 M13 14h3' }]
const currentSection = ref('clock-overview')
function syncSection() {
  const id = window.location.hash.slice(1)
  currentSection.value = sections.some(item => item.id === id) ? id : 'clock-overview'
}
onMounted(() => {
  syncSection()
  window.addEventListener('hashchange', syncSection)
})
onBeforeUnmount(() => window.removeEventListener('hashchange', syncSection))
</script>

<template>
  <UiSurface as="section" :bordered="false" class="clock-diagnostics @container/clock grid grid-cols-[minmax(0,1fr)] min-w-0 max-w-full gap-step-md" aria-label="Clock diagnostics">
    <header class="clock-heading flex flex-wrap items-center justify-between gap-step-md">
      <div>
        <h1 class="text-title font-bold wrap-anywhere">Clock verification</h1>
      </div>
      <UiButton variant="secondary" touch-target class="clock-button" :disabled="status === 'pending'" @click="refresh()">Refresh server sample</UiButton>
    </header>
    <nav aria-label="Clock sections" class="min-w-0">
      <ul class="flex min-w-0 flex-wrap items-stretch gap-step-xs border-b border-edge-base-default pb-step-xs">
        <li v-for="item in sections" :key="item.id" class="min-w-0 max-w-full">
          <a :href="`#${item.id}`" :aria-current="currentSection === item.id ? 'location' : undefined" @click="currentSection = item.id"
            class="flex min-h-[44px] min-w-[44px] max-w-full items-center justify-center gap-step-xs rounded-control px-step-sm py-step-xs text-body font-medium no-underline focus-visible:outline-focus focus-visible:outline-offset-focus focus-visible:outline-edge-base-focus"
            :class="currentSection === item.id ? 'border-b-2 border-edge-base-selected bg-fill-base-selected text-pen-base-selected' : 'bg-fill-base-default text-pen-base-default hover:bg-fill-base-hover hover:text-pen-base-hover active:bg-fill-base-pressed active:text-pen-base-pressed'">
            <svg class="size-5 shrink-0" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path :d="item.path" /></svg><span class="min-w-0 wrap-anywhere">{{ item.label }}</span>
          </a>
        </li>
      </ul>
    </nav>
    <UiWorkspace>
      <div class="clock-content grid grid-cols-[minmax(0,1fr)] min-w-0 max-w-full gap-step-md">
        <slot name="toolbar" />
        <UiAlert v-if="error" tone="error" class="clock-alert" title="Server sample unavailable">Any previous values are stale; browser time is not a substitute.</UiAlert>
        <UiAlert v-else-if="!data" tone="info">Waiting for the host’s server sample…</UiAlert>
        <p class="text-body text-pen-muted-default wrap-anywhere">Inspect server time, presentation preferences and deterministic temporal operations.</p>
    <div id="clock-overview" class="clock-grid clock-time-grid grid grid-cols-[repeat(auto-fit,minmax(min(100%,14rem),1fr))] items-stretch min-w-0 gap-step-md">
      <UiSurface class="clock-panel min-w-0 space-y-step-sm">
        <h2 class="text-heading font-semibold">Server UTC</h2>
        <UiBadge :tone="sampleState === 'stale' ? 'warning' : sampleState === 'unavailable' ? 'error' : 'info'">{{ sampleState === 'observed' ? 'Ordinary · not verified' : sampleState === 'stale' ? 'Stale sample' : sampleState === 'unavailable' ? 'Unavailable' : 'Checking' }}</UiBadge>
        <time v-if="data && !error" class="clock-display block wrap-anywhere text-title font-semibold tabular-nums" :datetime="data.instant">{{ data.instant.slice(11, 19) }}</time>
        <p v-else class="clock-display block wrap-anywhere text-title font-semibold tabular-nums">—</p>
        <p>{{ !error && data ? data.instant.slice(0, 10) : 'No current server reading' }} · UTC</p>
        <p class="clock-muted text-caption text-pen-muted-default">{{ error ? 'Stale' : 'Server sample' }} · {{ data?.source ?? 'Unavailable' }}</p>
      </UiSurface>
      <UiSurface class="clock-panel min-w-0 space-y-step-sm">
        <h2 class="text-heading font-semibold">Selected time zone</h2>
        <p class="clock-display clock-selected block wrap-anywhere text-title font-semibold tabular-nums">{{ error ? 'No current server reading' : selected.value }}</p>
        <p>{{ preferences?.timeZone ?? 'No zone selected' }}</p>
        <p class="clock-muted text-caption text-pen-muted-default">Converted from the ordinary server sample</p>
      </UiSurface>
      <UiSurface class="clock-panel min-w-0 space-y-step-sm">
        <h2 class="text-heading font-semibold">Browser comparison</h2>
        <UiBadge tone="neutral">Device observation · not authoritative</UiBadge>
        <p class="clock-display block wrap-anywhere text-title font-semibold tabular-nums">{{ browserInstant ? browserInstant.slice(11, 19) : '—' }}</p>
        <p>{{ browserInstant ? browserInstant.slice(0, 10) : 'Awaiting browser' }} · UTC</p>
        <p class="clock-muted text-caption text-pen-muted-default">Browser minus server: {{ error ? 'Unavailable' : delta.value + ' ms' }} (includes request latency; not synchronisation evidence)</p>
      </UiSurface>
    </div>

    <div class="clock-grid clock-main-grid grid grid-cols-[repeat(auto-fit,minmax(min(100%,24rem),1fr))] items-start min-w-0 gap-step-md">
      <UiSurface id="clock-preferences" class="clock-panel min-w-0 space-y-step-sm">
        <div class="clock-section-heading flex flex-wrap items-center justify-between gap-step-sm"><h2 class="text-heading font-semibold">Presentation preferences</h2><UiButton variant="secondary" touch-target class="clock-button" :disabled="!data" @click="resetPreferences">Reset to server values</UiButton></div>
        <p class="clock-muted text-caption text-pen-muted-default">Source: {{ data?.preferenceSource ?? 'Unavailable' }}. Edits are temporary previews, not saved settings.</p>
        <div v-if="preferences" class="clock-fields grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] min-w-0 gap-step-sm">
          <label class="grid min-w-0 gap-step-xs text-label font-medium">Locale (BCP 47)<UiInput v-model="preferences.locale" class="min-h-[44px]" maxlength="64" /></label>
          <label class="grid min-w-0 gap-step-xs text-label font-medium">Search time zones<UiInput v-model="zoneSearch" class="min-h-[44px]" type="search" placeholder="e.g. Tokyo" /></label>
          <label class="grid min-w-0 gap-step-xs text-label font-medium">Time zone<UiSelectMenu v-model="preferences.timeZone" aria-label="Time zone" :items="zones" class="min-h-[44px] w-full" /></label>
          <label class="grid min-w-0 gap-step-xs text-label font-medium">Hour cycle<select aria-label="Hour cycle" class="min-h-[44px] block w-full min-w-0 rounded-control border border-edge-input-default bg-fill-input-default px-step-sm py-step-xs text-body text-pen-input-default focus-visible:outline-focus focus-visible:outline-offset-focus focus-visible:outline-edge-base-active" v-model="preferences.hourCycle"><option class="bg-fill-input-default text-pen-input-default" v-for="cycle in ['h11','h12','h23','h24']" :key="cycle">{{ cycle }}</option></select></label>
          <label class="grid min-w-0 gap-step-xs text-label font-medium">Date pattern<UiInput v-model="preferences.datePattern" class="min-h-[44px]" maxlength="128" /></label>
          <label class="grid min-w-0 gap-step-xs text-label font-medium">Time pattern<UiInput v-model="preferences.timePattern" class="min-h-[44px]" maxlength="128" /></label>
          <label class="clock-wide col-span-full grid min-w-0 gap-step-xs text-label font-medium">Date and time pattern<UiInput v-model="preferences.dateTimePattern" class="min-h-[44px]" maxlength="128" /></label>
        </div>
        <div class="clock-result grid gap-step-xs rounded-control border border-edge-base-default bg-fill-base-default p-step-sm text-pen-base-default tabular-nums" role="status"><span class="text-caption">Formatted result</span><strong class="wrap-anywhere rounded-control border p-step-xs text-xl" :class="preview.error ? 'clock-error border-edge-error-default bg-fill-error-default text-pen-error-default font-semibold' : 'border-edge-base-default bg-fill-base-default text-pen-base-default'">{{ error ? 'No current server reading' : preview.value }}</strong></div>
        <p>Time pattern result: <output class="wrap-anywhere rounded-control border px-step-xs" :class="timePatternPreview.error ? 'clock-error border-edge-error-default bg-fill-error-default text-pen-error-default font-semibold' : 'border-edge-base-default bg-fill-base-default text-pen-base-default'">{{ error ? 'No current server reading' : timePatternPreview.value }}</output></p>
        <label class="grid min-w-0 gap-step-xs text-label font-medium">Parse a date with the selected pattern<UiInput v-model="patternInput" class="min-h-[44px]" maxlength="256" /></label>
        <output class="clock-output block wrap-anywhere rounded-control border p-step-sm text-body tabular-nums" :class="parsedPattern.error ? 'clock-error border-edge-error-default bg-fill-error-default text-pen-error-default font-semibold' : 'border-edge-base-default bg-fill-base-default text-pen-base-default'">{{ parsedPattern.value }}</output>
      </UiSurface>
      <UiSurface id="clock-assurance" class="clock-panel min-w-0 space-y-step-sm">
        <h2 class="text-heading font-semibold">Time-source assurance</h2>
        <p v-if="!data || error" class="clock-notice rounded-control border border-edge-warning-default bg-fill-warning-default p-step-sm text-pen-warning-default font-semibold">Ordinary server sample unavailable or stale. Refresh the sample; if it remains unavailable, check the host connection.</p>
        <p v-else class="clock-muted text-caption text-pen-muted-default">The ordinary server reading is not independently assured. Infrastructure-qualified UTC is a separate reading, not an upgrade of this sample.</p>
        <slot name="infrastructure-assurance">
          <p class="clock-muted text-caption text-pen-muted-default">No infrastructure assurance panel supplied by this host. Consult its infrastructure status before relying on qualified UTC.</p>
        </slot>
        <h3 class="text-heading font-semibold">Ordinary sample and runtime provenance</h3>
        <dl class="clock-facts divide-y divide-edge-base-default">
          <div class="grid grid-cols-1 gap-step-xs py-step-sm @min-[36rem]/clock:grid-cols-2"><dt class="font-medium">Provider</dt><dd class="min-w-0 wrap-anywhere tabular-nums">{{ data?.source ?? 'Unavailable' }}</dd></div>
          <div class="grid grid-cols-1 gap-step-xs py-step-sm @min-[36rem]/clock:grid-cols-2"><dt class="font-medium">Sample assurance</dt><dd class="min-w-0 wrap-anywhere tabular-nums"><UiBadge :tone="error ? 'warning' : 'info'">{{ error ? 'Stale · not verified' : data?.assurance ?? 'Unavailable' }}</UiBadge></dd></div>
          <div class="grid grid-cols-1 gap-step-xs py-step-sm @min-[36rem]/clock:grid-cols-2"><dt class="font-medium">Node</dt><dd class="min-w-0 wrap-anywhere tabular-nums">{{ data?.rules.nodeVersion ?? 'Unknown' }}</dd></div>
          <div class="grid grid-cols-1 gap-step-xs py-step-sm @min-[36rem]/clock:grid-cols-2"><dt class="font-medium">V8</dt><dd class="min-w-0 wrap-anywhere tabular-nums">{{ data?.rules.v8Version ?? 'Unknown' }}</dd></div>
          <div class="grid grid-cols-1 gap-step-xs py-step-sm @min-[36rem]/clock:grid-cols-2"><dt class="font-medium">ICU</dt><dd class="min-w-0 wrap-anywhere tabular-nums">{{ data?.rules.icuVersion ?? 'Unknown' }}</dd></div>
          <div class="grid grid-cols-1 gap-step-xs py-step-sm @min-[36rem]/clock:grid-cols-2"><dt class="font-medium">Time-zone rules</dt><dd class="min-w-0 wrap-anywhere tabular-nums">{{ data?.rules.tzdbVersion ?? 'Unknown' }}</dd></div>
          <div class="grid grid-cols-1 gap-step-xs py-step-sm @min-[36rem]/clock:grid-cols-2"><dt class="font-medium">Evidence</dt><dd class="min-w-0 wrap-anywhere tabular-nums">{{ data?.rules.evidence ?? 'Unavailable' }}</dd></div>
        </dl>
      </UiSurface>
    </div>

    <h2 id="clock-facilities" class="clock-tools-heading text-heading font-semibold">Verification facilities</h2>
    <div class="clock-grid clock-main-grid grid grid-cols-[repeat(auto-fit,minmax(min(100%,24rem),1fr))] items-start min-w-0 gap-step-md">
      <UiSurface class="clock-panel min-w-0 space-y-step-sm">
        <h3 class="text-heading font-semibold">Daylight-saving transitions</h3>
        <p class="clock-muted text-caption text-pen-muted-default">Resolve a civil time using an explicit ambiguity policy.</p>
        <label class="grid min-w-0 gap-step-xs text-label font-medium">Local date and time<UiInput v-model="local" class="min-h-[44px]" maxlength="40" /></label>
        <label class="grid min-w-0 gap-step-xs text-label font-medium">DST time zone<UiInput v-model="dstZone" class="min-h-[44px]" maxlength="64" /></label>
        <label class="grid min-w-0 gap-step-xs text-label font-medium">Disambiguation<select aria-label="Disambiguation" class="min-h-[44px] block w-full min-w-0 rounded-control border border-edge-input-default bg-fill-input-default px-step-sm py-step-xs text-body text-pen-input-default focus-visible:outline-focus focus-visible:outline-offset-focus focus-visible:outline-edge-base-active" v-model="policy"><option class="bg-fill-input-default text-pen-input-default" v-for="item in ['reject','earlier','later','compatible']" :key="item">{{ item }}</option></select></label>
        <div class="clock-actions flex flex-wrap items-center gap-step-sm"><UiButton variant="secondary" touch-target class="clock-button" @click="local = '2026-10-25T01:30:00'; dstZone = 'Europe/London'; policy = 'reject'">Autumn overlap</UiButton><UiButton variant="secondary" touch-target class="clock-button" @click="local = '2026-03-29T01:30:00'; dstZone = 'Europe/London'; policy = 'reject'">Spring gap</UiButton></div>
        <output class="clock-output block wrap-anywhere rounded-control border p-step-sm text-body tabular-nums" :class="dst.error ? 'clock-error border-edge-error-default bg-fill-error-default text-pen-error-default font-semibold' : 'border-edge-base-default bg-fill-base-default text-pen-base-default'"><span v-if="dstGuidance" class="block">{{ dstGuidance }}</span><span :class="dstGuidance ? 'block text-caption' : ''">{{ dst.value }}</span></output>
      </UiSurface>
      <UiSurface class="clock-panel min-w-0 space-y-step-sm">
        <h3 class="text-heading font-semibold">Calendar and elapsed arithmetic</h3>
        <label class="grid min-w-0 gap-step-xs text-label font-medium">Calendar date<UiInput v-model="date" class="min-h-[44px]" maxlength="10" /></label>
        <div class="clock-fields grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] min-w-0 gap-step-sm"><label class="grid min-w-0 gap-step-xs text-label font-medium">Amount<input class="block w-full min-w-0 rounded-control border border-edge-input-default bg-fill-input-default px-step-sm py-step-xs text-body text-pen-input-default focus-visible:outline-focus focus-visible:outline-offset-focus focus-visible:outline-edge-base-active" v-model.number="amount" type="number" step="1"></label><label class="grid min-w-0 gap-step-xs text-label font-medium">Calendar unit<select aria-label="Calendar unit" class="min-h-[44px] block w-full min-w-0 rounded-control border border-edge-input-default bg-fill-input-default px-step-sm py-step-xs text-body text-pen-input-default focus-visible:outline-focus focus-visible:outline-offset-focus focus-visible:outline-edge-base-active" v-model="dateUnit"><option class="bg-fill-input-default text-pen-input-default" v-for="unit in ['days','weeks','months','years']" :key="unit">{{ unit }}</option></select></label></div>
        <output class="clock-output block wrap-anywhere rounded-control border p-step-sm text-body tabular-nums" :class="calendar.error ? 'clock-error border-edge-error-default bg-fill-error-default text-pen-error-default font-semibold' : 'border-edge-base-default bg-fill-base-default text-pen-base-default'">{{ calendar.value }}</output>
        <label class="grid min-w-0 gap-step-xs text-label font-medium">Start instant<UiInput v-model="from" class="min-h-[44px]" maxlength="40" /></label><label class="grid min-w-0 gap-step-xs text-label font-medium">End instant<UiInput v-model="to" class="min-h-[44px]" maxlength="40" /></label>
        <label class="grid min-w-0 gap-step-xs text-label font-medium">Elapsed unit<select aria-label="Elapsed unit" class="min-h-[44px] block w-full min-w-0 rounded-control border border-edge-input-default bg-fill-input-default px-step-sm py-step-xs text-body text-pen-input-default focus-visible:outline-focus focus-visible:outline-offset-focus focus-visible:outline-edge-base-active" v-model="elapsedUnit"><option class="bg-fill-input-default text-pen-input-default" v-for="unit in ['hours','minutes','seconds','milliseconds']" :key="unit">{{ unit }}</option></select></label>
        <output class="clock-output block wrap-anywhere rounded-control border p-step-sm text-body tabular-nums" :class="elapsed.error ? 'clock-error border-edge-error-default bg-fill-error-default text-pen-error-default font-semibold' : 'border-edge-base-default bg-fill-base-default text-pen-base-default'">{{ elapsed.value }} {{ elapsed.error ? '' : elapsedUnit }}</output>
      </UiSurface>
      <UiSurface class="clock-panel min-w-0 space-y-step-sm">
        <h3 class="text-heading font-semibold">Protocol interchange</h3>
        <label class="grid min-w-0 gap-step-xs text-label font-medium">Protocol format<select aria-label="Protocol format" class="min-h-[44px] block w-full min-w-0 rounded-control border border-edge-input-default bg-fill-input-default px-step-sm py-step-xs text-body text-pen-input-default focus-visible:outline-focus focus-visible:outline-offset-focus focus-visible:outline-edge-base-active" v-model="format" @change="input = examples[format]"><option class="bg-fill-input-default text-pen-input-default" v-for="(_, name) in examples" :key="name" :value="name">{{ name }}</option></select></label>
        <label class="grid min-w-0 gap-step-xs text-label font-medium">Protocol input<UiInput v-model="input" class="min-h-[44px]" maxlength="64" /></label>
        <output class="clock-output block wrap-anywhere rounded-control border p-step-sm text-body tabular-nums" :class="protocol.error ? 'clock-error border-edge-error-default bg-fill-error-default text-pen-error-default font-semibold' : 'border-edge-base-default bg-fill-base-default text-pen-base-default'">{{ protocol.value }}</output>
        <p class="clock-muted text-caption text-pen-muted-default">Canonical instant → protocol representation. Fractional precision may be reduced by the selected format.</p>
      </UiSurface>
      <UiSurface class="clock-panel min-w-0 space-y-step-sm">
        <h3 class="text-heading font-semibold">Provider failure and recovery</h3>
        <p class="clock-muted text-caption text-pen-muted-default">Isolated simulation. Never changes the actual server provider.</p>
        <UiButton variant="secondary" touch-target class="clock-button" :aria-pressed="failed" @click="failed = !failed">{{ failed ? 'Restore simulated provider' : 'Simulate provider failure' }}</UiButton>
        <dl class="clock-facts divide-y divide-edge-base-default"><div class="grid grid-cols-1 gap-step-xs py-step-sm @min-[36rem]/clock:grid-cols-2"><dt class="font-medium">Current instant</dt><dd class="min-w-0 wrap-anywhere rounded-control border px-step-xs tabular-nums" :class="simulatedNow.error ? 'clock-error border-edge-error-default bg-fill-error-default text-pen-error-default font-semibold' : 'border-edge-base-default bg-fill-base-default text-pen-base-default'">{{ simulatedNow.value }}</dd></div><div class="grid grid-cols-1 gap-step-xs py-step-sm @min-[36rem]/clock:grid-cols-2"><dt class="font-medium">Pure conversion</dt><dd class="min-w-0 wrap-anywhere tabular-nums">{{ simulatedConversion.value }}</dd></div></dl>
        <p class="clock-muted text-caption text-pen-muted-default">Current-time access fails closed; absolute conversions remain available.</p>
      </UiSurface>
    </div>
      </div>
    </UiWorkspace>
  </UiSurface>
</template>
<style scoped>
.clock-diagnostics,.clock-content{display:grid;grid-template-columns:minmax(0,1fr);min-width:0;max-width:100%}
.clock-diagnostics > *,.clock-content > *,.clock-grid > *,.clock-fields > *{min-width:0;max-width:100%}
.clock-time-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,14rem),1fr));align-items:stretch}
.clock-main-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,24rem),1fr));align-items:start}
.clock-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,12rem),1fr))}
.clock-wide{grid-column:1/-1}
</style>

