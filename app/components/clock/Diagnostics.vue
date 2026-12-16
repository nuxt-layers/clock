<script setup lang="ts">
import { computed, ref, onMounted, onBeforeUnmount } from 'vue'
import { civilDay, createClock, createRequiredClock, displayCalendars, formatDuration, formatRelative, htmlDateTime, intervalLength, parseDuration, periodOf, serialiseInterval, type Disambiguation, type Duration, type InterchangeFormat, type PeriodUnit } from '../../../shared/core'
import { formatDiagnosticSample } from '../../../shared/diagnostics'
import { createClockMessages } from '../../../shared/messages'
import { diagnosticResult, pending, useClockDiagnostics, type DiagnosticResult } from '../../composables/useClockDiagnostics'

/**
 * `messages` optionally supplies host translations or overrides for Clock's
 * `clock.*` message keys; Clock's own `en-GB` catalogue is the fallback.
 */
const props = defineProps<{ endpoint?: string; messages?: Readonly<Record<string, string>> }>()
const t = computed(() => createClockMessages(props.messages))
/** Text for a diagnostic result: its value, a localised placeholder, or a localised error with its public code. */
function show(result: DiagnosticResult) {
  if (result.error) return result.code ? `${t.value(result.messageKey!)} (${result.code})` : t.value(result.messageKey!)
  return result.messageKey ? t.value(result.messageKey) : result.value
}
const label = (prefix: string, value: string | null | undefined, fallback = 'clock.diagnostics.value.unavailable') =>
  t.value(value ? `${prefix}.${value}` : fallback)
const { data, status, error, noAccess, refresh, browserInstant, preferences, zoneSearch, zones, resetPreferences, preview, selected, delta, zoneDescription, nextTransition } = useClockDiagnostics(props.endpoint)
const sampleState = computed(() => noAccess.value ? 'noAccess' : error.value ? (data.value ? 'stale' : 'unavailable') : data.value ? 'observed' : 'checking')
const weekdays = [1, 2, 3, 4, 5, 6, 7]
const core = createClock()
const local = ref('2026-10-25T03:30:00')
const dstZone = ref('Europe/London')
const policy = ref<Disambiguation>('reject')
const dst = computed(() => diagnosticResult(() => {
  const zoned = core.resolveLocal(local.value, dstZone.value, policy.value)
  return zoned + ' → ' + core.toInstant(zoned)
}))
const dstGuidance = computed(() => {
  if (dst.value.code === 'CLOCK_AMBIGUOUS_LOCAL_TIME') return t.value('clock.diagnostics.dst.guidance.ambiguous')
  if (dst.value.code === 'CLOCK_NONEXISTENT_LOCAL_TIME') return t.value('clock.diagnostics.dst.guidance.nonexistent')
  return dst.value.error ? t.value('clock.diagnostics.dst.guidance.invalid') : null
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
    if (!data.value || error.value) throw new Error('server sample unavailable')
    return data.value.instant
  } })
  const parsed = clock.parseInterchange(format.value, input.value)
  return parsed.value + ' → ' + clock.formatInterchange(parsed, format.value)
}))
const periodDate = ref('2026-03-29')
const periodZone = ref('Europe/London')
const periodUnit = ref<PeriodUnit>('week')
const periodUnits: PeriodUnit[] = ['day', 'week', 'month', 'quarter', 'year']
const day = computed(() => diagnosticResult(() => {
  const interval = civilDay(core.parse('date', periodDate.value), periodZone.value)
  return serialiseInterval(interval) + ' · ' + formatDuration(intervalLength(interval) as Duration, { locale: preferences.value?.locale })
}))
const period = computed(() => diagnosticResult(() => serialiseInterval(periodOf(core.parse('date', periodDate.value), periodUnit.value, { firstDayOfWeek: preferences.value?.firstDayOfWeek }))))
const relative = computed(() => diagnosticResult(() => {
  if (!data.value || error.value) return pending('clock.diagnostics.value.waitingSample')
  return formatRelative(core.parse('date', periodDate.value), core.parse('date', data.value.instant.slice(0, 10)), { locale: preferences.value?.locale, numeric: 'auto' })
}))
const durationText = ref('PT90M')
const duration = computed(() => diagnosticResult(() => {
  const parsed = parseDuration(durationText.value)
  return formatDuration(parsed, { locale: preferences.value?.locale }) + ' · ' + htmlDateTime(parsed)
}))
const failed = ref(false)
const simulation = createRequiredClock({ now: () => {
  if (failed.value) throw new Error('simulated outage')
  return '2026-11-30T12:00:00Z'
} })
const simulatedNow = computed(() => diagnosticResult(() => simulation.now(), 'provider-unavailable'))
const simulatedConversion = computed(() => diagnosticResult(() => simulation.parseInterchange('rfc3339', '2026-11-30T12:00:00Z').value))
const timePatternPreview = computed(() => diagnosticResult(() => {
  if (!data.value || !preferences.value) return pending('clock.diagnostics.value.waitingSample')
  return formatDiagnosticSample(data.value.instant, preferences.value, 'time')
}))
const patternInput = ref('30/11/2026')
const parsedPattern = computed(() => diagnosticResult(() => {
  if (!preferences.value) return pending('clock.diagnostics.value.waitingPreferences')
  return core.parsePattern('date', patternInput.value, preferences.value.datePattern).value
}))
const sections = [{ id: 'clock-overview', label: 'clock.diagnostics.nav.overview', path: 'M12 8v4l3 2 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0' }, { id: 'clock-preferences', label: 'clock.diagnostics.nav.preferences', path: 'M4 7h16 M4 17h16 M8 4v6 M16 14v6' }, { id: 'clock-assurance', label: 'clock.diagnostics.nav.assurance', path: 'M12 3l8 4v5c0 5-8 9-8 9s-8-4-8-9V7z M9 12l2 2 4-4' }, { id: 'clock-facilities', label: 'clock.diagnostics.nav.facilities', path: 'M4 5h16v14H4z M8 10l2 2-2 2 M13 14h3' }]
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
  <UiSurface as="section" :bordered="false" class="clock-diagnostics @container/clock grid grid-cols-[minmax(0,1fr)] min-w-0 max-w-full gap-step-md" data-help-context="clock.diagnostics" :aria-label="t('clock.diagnostics.label')">
    <header class="clock-heading flex flex-wrap items-center justify-between gap-step-md">
      <div>
        <h1 class="text-title font-bold wrap-anywhere">{{ t('clock.diagnostics.title') }}</h1>
      </div>
      <UiButton variant="secondary" touch-target class="clock-button" :disabled="status === 'pending'" @click="refresh()">{{ t('clock.diagnostics.refresh') }}</UiButton>
    </header>
    <nav :aria-label="t('clock.diagnostics.nav.label')" class="min-w-0">
      <ul class="flex min-w-0 flex-wrap items-stretch gap-step-xs border-b border-edge-base-default pb-step-xs">
        <li v-for="item in sections" :key="item.id" class="min-w-0 max-w-full">
          <a :href="`#${item.id}`" :aria-current="currentSection === item.id ? 'location' : undefined" @click="currentSection = item.id"
            class="flex min-h-[44px] min-w-[44px] max-w-full items-center justify-center gap-step-xs rounded-control px-step-sm py-step-xs text-body font-medium no-underline focus-visible:outline-focus focus-visible:outline-offset-focus focus-visible:outline-edge-base-focus"
            :class="currentSection === item.id ? 'border-b-2 border-edge-base-selected bg-fill-base-selected text-pen-base-selected' : 'bg-fill-base-default text-pen-base-default hover:bg-fill-base-hover hover:text-pen-base-hover active:bg-fill-base-pressed active:text-pen-base-pressed'">
            <svg class="size-5 shrink-0" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path :d="item.path" /></svg><span class="min-w-0 wrap-anywhere">{{ t(item.label) }}</span>
          </a>
        </li>
      </ul>
    </nav>
    <UiWorkspace>
      <div class="clock-content grid grid-cols-[minmax(0,1fr)] min-w-0 max-w-full gap-step-md">
        <slot name="toolbar" />
        <UiAlert v-if="noAccess" tone="error" class="clock-alert" :title="t('clock.diagnostics.alert.noAccess.title')">{{ t('clock.diagnostics.alert.noAccess.body') }}</UiAlert>
        <UiAlert v-else-if="error" tone="error" class="clock-alert" :title="t('clock.diagnostics.alert.unavailable.title')">{{ t('clock.diagnostics.alert.unavailable.body') }}</UiAlert>
        <UiAlert v-else-if="!data" tone="info">{{ t('clock.diagnostics.alert.waiting') }}</UiAlert>
        <p class="text-body text-pen-muted-default wrap-anywhere">{{ t('clock.diagnostics.intro') }}</p>
    <div v-if="!noAccess" id="clock-overview" data-help-context="clock.diagnostics.overview" class="clock-grid clock-time-grid grid grid-cols-[repeat(auto-fit,minmax(min(100%,14rem),1fr))] items-stretch min-w-0 gap-step-md">
      <UiSurface class="clock-panel min-w-0 space-y-step-sm">
        <h2 class="text-heading font-semibold">{{ t('clock.diagnostics.overview.server.heading') }}</h2>
        <UiBadge :tone="sampleState === 'stale' ? 'warning' : sampleState === 'unavailable' || sampleState === 'noAccess' ? 'error' : 'info'">{{ t(`clock.diagnostics.state.${sampleState}`) }}</UiBadge>
        <time v-if="data && !error" class="clock-display block wrap-anywhere text-title font-semibold tabular-nums" :datetime="data.instant">{{ data.instant.slice(11, 19) }}</time>
        <p v-else class="clock-display block wrap-anywhere text-title font-semibold tabular-nums">{{ t('clock.diagnostics.value.none') }}</p>
        <p>{{ t('clock.diagnostics.value.utcDate', { date: !error && data ? data.instant.slice(0, 10) : t('clock.diagnostics.value.noReading') }) }}</p>
        <p class="clock-muted text-caption text-pen-muted-default">{{ t('clock.diagnostics.overview.server.caption', { state: t(error ? 'clock.diagnostics.overview.server.stale' : 'clock.diagnostics.overview.server.sample'), source: label('clock.diagnostics.source', data?.source) }) }}</p>
      </UiSurface>
      <UiSurface class="clock-panel min-w-0 space-y-step-sm">
        <h2 class="text-heading font-semibold">{{ t('clock.diagnostics.overview.zone.heading') }}</h2>
        <p class="clock-display clock-selected block wrap-anywhere text-title font-semibold tabular-nums">{{ error ? t('clock.diagnostics.value.noReading') : show(selected) }}</p>
        <p>{{ preferences?.timeZone ?? t('clock.diagnostics.overview.zone.none') }}</p>
        <p class="clock-muted text-caption text-pen-muted-default">{{ t('clock.diagnostics.overview.zone.caption') }}</p>
      </UiSurface>
      <UiSurface class="clock-panel min-w-0 space-y-step-sm">
        <h2 class="text-heading font-semibold">{{ t('clock.diagnostics.overview.browser.heading') }}</h2>
        <UiBadge tone="neutral">{{ t('clock.diagnostics.overview.browser.badge') }}</UiBadge>
        <p class="clock-display block wrap-anywhere text-title font-semibold tabular-nums">{{ browserInstant ? browserInstant.slice(11, 19) : t('clock.diagnostics.value.none') }}</p>
        <p>{{ t('clock.diagnostics.value.utcDate', { date: browserInstant ? browserInstant.slice(0, 10) : t('clock.diagnostics.value.awaitingBrowser') }) }}</p>
        <p class="clock-muted text-caption text-pen-muted-default">{{ t('clock.diagnostics.overview.browser.delta', { delta: error ? t('clock.diagnostics.value.unavailable') : delta.error || delta.messageKey ? show(delta) : t('clock.diagnostics.value.milliseconds', { value: delta.value }) }) }}</p>
      </UiSurface>
    </div>

    <div v-if="!noAccess" class="clock-grid clock-main-grid grid grid-cols-[repeat(auto-fit,minmax(min(100%,24rem),1fr))] items-start min-w-0 gap-step-md">
      <UiSurface id="clock-preferences" data-help-context="clock.diagnostics.preferences" class="clock-panel min-w-0 space-y-step-sm">
        <div class="clock-section-heading flex flex-wrap items-center justify-between gap-step-sm"><h2 class="text-heading font-semibold">{{ t('clock.diagnostics.preferences.heading') }}</h2><UiButton variant="secondary" touch-target class="clock-button" :disabled="!data" @click="resetPreferences">{{ t('clock.diagnostics.preferences.reset') }}</UiButton></div>
        <p class="clock-muted text-caption text-pen-muted-default">{{ t('clock.diagnostics.preferences.source', { source: label('clock.diagnostics.preferenceSource', data?.preferenceSource) }) }}</p>
        <div v-if="preferences" class="clock-fields grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] min-w-0 gap-step-sm">
          <label class="grid min-w-0 gap-step-xs text-label font-medium">{{ t('clock.diagnostics.preferences.locale') }}<UiInput v-model="preferences.locale" class="min-h-[44px]" maxlength="64" /></label>
          <label class="grid min-w-0 gap-step-xs text-label font-medium">{{ t('clock.diagnostics.preferences.zoneSearch') }}<UiInput v-model="zoneSearch" class="min-h-[44px]" type="search" :placeholder="t('clock.diagnostics.preferences.zoneSearchPlaceholder')" /></label>
          <label class="grid min-w-0 gap-step-xs text-label font-medium">{{ t('clock.diagnostics.preferences.timeZone') }}<UiSelectMenu v-model="preferences.timeZone" :aria-label="t('clock.diagnostics.preferences.timeZone')" :items="zones" class="min-h-[44px] w-full" /></label>
          <label class="grid min-w-0 gap-step-xs text-label font-medium">{{ t('clock.diagnostics.preferences.hourCycle') }}<select :aria-label="t('clock.diagnostics.preferences.hourCycle')" class="min-h-[44px] block w-full min-w-0 rounded-control border border-edge-input-default bg-fill-input-default px-step-sm py-step-xs text-body text-pen-input-default focus-visible:outline-focus focus-visible:outline-offset-focus focus-visible:outline-edge-base-active" v-model="preferences.hourCycle"><option class="bg-fill-input-default text-pen-input-default" v-for="cycle in ['h11','h12','h23','h24']" :key="cycle">{{ cycle }}</option></select></label>
          <label class="grid min-w-0 gap-step-xs text-label font-medium">{{ t('clock.diagnostics.preferences.firstDayOfWeek') }}<select :aria-label="t('clock.diagnostics.preferences.firstDayOfWeek')" class="min-h-[44px] block w-full min-w-0 rounded-control border border-edge-input-default bg-fill-input-default px-step-sm py-step-xs text-body text-pen-input-default focus-visible:outline-focus focus-visible:outline-offset-focus focus-visible:outline-edge-base-active" v-model.number="preferences.firstDayOfWeek"><option class="bg-fill-input-default text-pen-input-default" v-for="weekday in weekdays" :key="weekday" :value="weekday">{{ t(`clock.diagnostics.weekday.${weekday}`) }}</option></select></label>
          <label class="grid min-w-0 gap-step-xs text-label font-medium">{{ t('clock.diagnostics.preferences.calendar') }}<select :aria-label="t('clock.diagnostics.preferences.calendar')" class="min-h-[44px] block w-full min-w-0 rounded-control border border-edge-input-default bg-fill-input-default px-step-sm py-step-xs text-body text-pen-input-default focus-visible:outline-focus focus-visible:outline-offset-focus focus-visible:outline-edge-base-active" v-model="preferences.calendar"><option class="bg-fill-input-default text-pen-input-default" v-for="item in displayCalendars" :key="item" :value="item">{{ t(`clock.diagnostics.calendar.${item}`) }}</option></select></label>
          <label class="grid min-w-0 gap-step-xs text-label font-medium">{{ t('clock.diagnostics.preferences.datePattern') }}<UiInput v-model="preferences.datePattern" class="min-h-[44px]" maxlength="128" /></label>
          <label class="grid min-w-0 gap-step-xs text-label font-medium">{{ t('clock.diagnostics.preferences.timePattern') }}<UiInput v-model="preferences.timePattern" class="min-h-[44px]" maxlength="128" /></label>
          <label class="clock-wide col-span-full grid min-w-0 gap-step-xs text-label font-medium">{{ t('clock.diagnostics.preferences.dateTimePattern') }}<UiInput v-model="preferences.dateTimePattern" class="min-h-[44px]" maxlength="128" /></label>
        </div>
        <div class="clock-result grid gap-step-xs rounded-control border border-edge-base-default bg-fill-base-default p-step-sm text-pen-base-default tabular-nums" role="status"><span class="text-caption">{{ t('clock.diagnostics.preferences.formatted') }}</span><strong class="wrap-anywhere rounded-control border p-step-xs text-xl" :class="preview.error ? 'clock-error border-edge-error-default bg-fill-error-default text-pen-error-default font-semibold' : 'border-edge-base-default bg-fill-base-default text-pen-base-default'">{{ error ? t('clock.diagnostics.value.noReading') : show(preview) }}</strong></div>
        <dl class="clock-facts divide-y divide-edge-base-default">
          <div class="grid grid-cols-1 gap-step-xs py-step-sm @min-[36rem]/clock:grid-cols-2"><dt class="font-medium">{{ t('clock.diagnostics.preferences.zoneDescription') }}</dt><dd class="min-w-0 wrap-anywhere tabular-nums">{{ error ? t('clock.diagnostics.value.noReading') : show(zoneDescription) }}</dd></div>
          <div class="grid grid-cols-1 gap-step-xs py-step-sm @min-[36rem]/clock:grid-cols-2"><dt class="font-medium">{{ t('clock.diagnostics.preferences.nextTransition') }}</dt><dd class="min-w-0 wrap-anywhere tabular-nums">{{ error ? t('clock.diagnostics.value.noReading') : show(nextTransition) }}</dd></div>
        </dl>
        <p>{{ t('clock.diagnostics.preferences.timeResult') }} <output class="wrap-anywhere rounded-control border px-step-xs" :class="timePatternPreview.error ? 'clock-error border-edge-error-default bg-fill-error-default text-pen-error-default font-semibold' : 'border-edge-base-default bg-fill-base-default text-pen-base-default'">{{ error ? t('clock.diagnostics.value.noReading') : show(timePatternPreview) }}</output></p>
        <label class="grid min-w-0 gap-step-xs text-label font-medium">{{ t('clock.diagnostics.preferences.parse') }}<UiInput v-model="patternInput" class="min-h-[44px]" maxlength="256" /></label>
        <output class="clock-output block wrap-anywhere rounded-control border p-step-sm text-body tabular-nums" :class="parsedPattern.error ? 'clock-error border-edge-error-default bg-fill-error-default text-pen-error-default font-semibold' : 'border-edge-base-default bg-fill-base-default text-pen-base-default'">{{ show(parsedPattern) }}</output>
      </UiSurface>
      <UiSurface id="clock-assurance" data-help-context="clock.diagnostics.assurance" class="clock-panel min-w-0 space-y-step-sm">
        <h2 class="text-heading font-semibold">{{ t('clock.diagnostics.assurance.heading') }}</h2>
        <p v-if="!data || error" class="clock-notice rounded-control border border-edge-warning-default bg-fill-warning-default p-step-sm text-pen-warning-default font-semibold">{{ t('clock.diagnostics.assurance.unavailable') }}</p>
        <p v-else class="clock-muted text-caption text-pen-muted-default">{{ t('clock.diagnostics.assurance.ordinary') }}</p>
        <slot name="infrastructure-assurance">
          <p class="clock-muted text-caption text-pen-muted-default">{{ t('clock.diagnostics.assurance.noHostPanel') }}</p>
        </slot>
        <h3 class="text-heading font-semibold">{{ t('clock.diagnostics.assurance.provenance') }}</h3>
        <dl class="clock-facts divide-y divide-edge-base-default">
          <div class="grid grid-cols-1 gap-step-xs py-step-sm @min-[36rem]/clock:grid-cols-2"><dt class="font-medium">{{ t('clock.diagnostics.assurance.provider') }}</dt><dd class="min-w-0 wrap-anywhere tabular-nums">{{ label('clock.diagnostics.source', data?.source) }}</dd></div>
          <div class="grid grid-cols-1 gap-step-xs py-step-sm @min-[36rem]/clock:grid-cols-2"><dt class="font-medium">{{ t('clock.diagnostics.assurance.sampleAssurance') }}</dt><dd class="min-w-0 wrap-anywhere tabular-nums"><UiBadge :tone="error ? 'warning' : 'info'">{{ error ? t('clock.diagnostics.assurance.staleNotVerified') : label('clock.diagnostics.assurance', data?.assurance) }}</UiBadge></dd></div>
          <div class="grid grid-cols-1 gap-step-xs py-step-sm @min-[36rem]/clock:grid-cols-2"><dt class="font-medium">{{ t('clock.diagnostics.assurance.node') }}</dt><dd class="min-w-0 wrap-anywhere tabular-nums">{{ data?.rules.nodeVersion ?? t('clock.diagnostics.value.unknown') }}</dd></div>
          <div class="grid grid-cols-1 gap-step-xs py-step-sm @min-[36rem]/clock:grid-cols-2"><dt class="font-medium">{{ t('clock.diagnostics.assurance.v8') }}</dt><dd class="min-w-0 wrap-anywhere tabular-nums">{{ data?.rules.v8Version ?? t('clock.diagnostics.value.unknown') }}</dd></div>
          <div class="grid grid-cols-1 gap-step-xs py-step-sm @min-[36rem]/clock:grid-cols-2"><dt class="font-medium">{{ t('clock.diagnostics.assurance.icu') }}</dt><dd class="min-w-0 wrap-anywhere tabular-nums">{{ data?.rules.icuVersion ?? t('clock.diagnostics.value.unknown') }}</dd></div>
          <div class="grid grid-cols-1 gap-step-xs py-step-sm @min-[36rem]/clock:grid-cols-2"><dt class="font-medium">{{ t('clock.diagnostics.assurance.tzdb') }}</dt><dd class="min-w-0 wrap-anywhere tabular-nums">{{ data?.rules.tzdbVersion ?? t('clock.diagnostics.value.unknown') }}</dd></div>
          <div class="grid grid-cols-1 gap-step-xs py-step-sm @min-[36rem]/clock:grid-cols-2"><dt class="font-medium">{{ t('clock.diagnostics.assurance.evidence') }}</dt><dd class="min-w-0 wrap-anywhere tabular-nums">{{ label('clock.diagnostics.evidence', data?.rules.evidence) }}</dd></div>
        </dl>
      </UiSurface>
    </div>

    <h2 id="clock-facilities" class="clock-tools-heading text-heading font-semibold">{{ t('clock.diagnostics.facilities.heading') }}</h2>
    <div data-help-context="clock.diagnostics.facilities" class="clock-grid clock-main-grid grid grid-cols-[repeat(auto-fit,minmax(min(100%,24rem),1fr))] items-start min-w-0 gap-step-md">
      <UiSurface class="clock-panel min-w-0 space-y-step-sm">
        <h3 class="text-heading font-semibold">{{ t('clock.diagnostics.dst.heading') }}</h3>
        <p class="clock-muted text-caption text-pen-muted-default">{{ t('clock.diagnostics.dst.intro') }}</p>
        <label class="grid min-w-0 gap-step-xs text-label font-medium">{{ t('clock.diagnostics.dst.local') }}<UiInput v-model="local" class="min-h-[44px]" maxlength="40" /></label>
        <label class="grid min-w-0 gap-step-xs text-label font-medium">{{ t('clock.diagnostics.dst.zone') }}<UiInput v-model="dstZone" class="min-h-[44px]" maxlength="64" /></label>
        <label class="grid min-w-0 gap-step-xs text-label font-medium">{{ t('clock.diagnostics.dst.policy') }}<select :aria-label="t('clock.diagnostics.dst.policy')" class="min-h-[44px] block w-full min-w-0 rounded-control border border-edge-input-default bg-fill-input-default px-step-sm py-step-xs text-body text-pen-input-default focus-visible:outline-focus focus-visible:outline-offset-focus focus-visible:outline-edge-base-active" v-model="policy"><option class="bg-fill-input-default text-pen-input-default" v-for="item in ['reject','earlier','later','compatible']" :key="item" :value="item">{{ t(`clock.diagnostics.dst.policy.${item}`) }}</option></select></label>
        <div class="clock-actions flex flex-wrap items-center gap-step-sm"><UiButton variant="secondary" touch-target class="clock-button" @click="local = '2026-10-25T01:30:00'; dstZone = 'Europe/London'; policy = 'reject'">{{ t('clock.diagnostics.dst.overlap') }}</UiButton><UiButton variant="secondary" touch-target class="clock-button" @click="local = '2026-03-29T01:30:00'; dstZone = 'Europe/London'; policy = 'reject'">{{ t('clock.diagnostics.dst.gap') }}</UiButton></div>
        <output class="clock-output block wrap-anywhere rounded-control border p-step-sm text-body tabular-nums" :class="dst.error ? 'clock-error border-edge-error-default bg-fill-error-default text-pen-error-default font-semibold' : 'border-edge-base-default bg-fill-base-default text-pen-base-default'"><span v-if="dstGuidance" class="block">{{ dstGuidance }}</span><span :class="dstGuidance ? 'block text-caption' : ''">{{ dst.error ? dst.code : dst.value }}</span></output>
      </UiSurface>
      <UiSurface class="clock-panel min-w-0 space-y-step-sm">
        <h3 class="text-heading font-semibold">{{ t('clock.diagnostics.arithmetic.heading') }}</h3>
        <label class="grid min-w-0 gap-step-xs text-label font-medium">{{ t('clock.diagnostics.arithmetic.date') }}<UiInput v-model="date" class="min-h-[44px]" maxlength="10" /></label>
        <div class="clock-fields grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] min-w-0 gap-step-sm"><label class="grid min-w-0 gap-step-xs text-label font-medium">{{ t('clock.diagnostics.arithmetic.amount') }}<input class="block w-full min-w-0 rounded-control border border-edge-input-default bg-fill-input-default px-step-sm py-step-xs text-body text-pen-input-default focus-visible:outline-focus focus-visible:outline-offset-focus focus-visible:outline-edge-base-active" v-model.number="amount" type="number" step="1"></label><label class="grid min-w-0 gap-step-xs text-label font-medium">{{ t('clock.diagnostics.arithmetic.calendarUnit') }}<select :aria-label="t('clock.diagnostics.arithmetic.calendarUnit')" class="min-h-[44px] block w-full min-w-0 rounded-control border border-edge-input-default bg-fill-input-default px-step-sm py-step-xs text-body text-pen-input-default focus-visible:outline-focus focus-visible:outline-offset-focus focus-visible:outline-edge-base-active" v-model="dateUnit"><option class="bg-fill-input-default text-pen-input-default" v-for="unit in ['days','weeks','months','years']" :key="unit" :value="unit">{{ t(`clock.diagnostics.unit.${unit}`) }}</option></select></label></div>
        <output class="clock-output block wrap-anywhere rounded-control border p-step-sm text-body tabular-nums" :class="calendar.error ? 'clock-error border-edge-error-default bg-fill-error-default text-pen-error-default font-semibold' : 'border-edge-base-default bg-fill-base-default text-pen-base-default'">{{ show(calendar) }}</output>
        <label class="grid min-w-0 gap-step-xs text-label font-medium">{{ t('clock.diagnostics.arithmetic.start') }}<UiInput v-model="from" class="min-h-[44px]" maxlength="40" /></label><label class="grid min-w-0 gap-step-xs text-label font-medium">{{ t('clock.diagnostics.arithmetic.end') }}<UiInput v-model="to" class="min-h-[44px]" maxlength="40" /></label>
        <label class="grid min-w-0 gap-step-xs text-label font-medium">{{ t('clock.diagnostics.arithmetic.elapsedUnit') }}<select :aria-label="t('clock.diagnostics.arithmetic.elapsedUnit')" class="min-h-[44px] block w-full min-w-0 rounded-control border border-edge-input-default bg-fill-input-default px-step-sm py-step-xs text-body text-pen-input-default focus-visible:outline-focus focus-visible:outline-offset-focus focus-visible:outline-edge-base-active" v-model="elapsedUnit"><option class="bg-fill-input-default text-pen-input-default" v-for="unit in ['hours','minutes','seconds','milliseconds']" :key="unit" :value="unit">{{ t(`clock.diagnostics.unit.${unit}`) }}</option></select></label>
        <output class="clock-output block wrap-anywhere rounded-control border p-step-sm text-body tabular-nums" :class="elapsed.error ? 'clock-error border-edge-error-default bg-fill-error-default text-pen-error-default font-semibold' : 'border-edge-base-default bg-fill-base-default text-pen-base-default'">{{ elapsed.error ? show(elapsed) : t('clock.diagnostics.arithmetic.elapsedResult', { value: elapsed.value, unit: t(`clock.diagnostics.unit.${elapsedUnit}`) }) }}</output>
      </UiSurface>
      <UiSurface class="clock-panel min-w-0 space-y-step-sm">
        <h3 class="text-heading font-semibold">{{ t('clock.diagnostics.periods.heading') }}</h3>
        <p class="clock-muted text-caption text-pen-muted-default">{{ t('clock.diagnostics.periods.intro') }}</p>
        <label class="grid min-w-0 gap-step-xs text-label font-medium">{{ t('clock.diagnostics.periods.date') }}<UiInput v-model="periodDate" class="min-h-[44px]" maxlength="10" /></label>
        <label class="grid min-w-0 gap-step-xs text-label font-medium">{{ t('clock.diagnostics.periods.zone') }}<UiInput v-model="periodZone" class="min-h-[44px]" maxlength="64" /></label>
        <p class="text-caption">{{ t('clock.diagnostics.periods.civilDay') }}</p>
        <output class="clock-output block wrap-anywhere rounded-control border p-step-sm text-body tabular-nums" :class="day.error ? 'clock-error border-edge-error-default bg-fill-error-default text-pen-error-default font-semibold' : 'border-edge-base-default bg-fill-base-default text-pen-base-default'">{{ show(day) }}</output>
        <label class="grid min-w-0 gap-step-xs text-label font-medium">{{ t('clock.diagnostics.periods.unit') }}<select :aria-label="t('clock.diagnostics.periods.unit')" class="min-h-[44px] block w-full min-w-0 rounded-control border border-edge-input-default bg-fill-input-default px-step-sm py-step-xs text-body text-pen-input-default focus-visible:outline-focus focus-visible:outline-offset-focus focus-visible:outline-edge-base-active" v-model="periodUnit"><option class="bg-fill-input-default text-pen-input-default" v-for="unit in periodUnits" :key="unit" :value="unit">{{ t(`clock.diagnostics.period.${unit}`) }}</option></select></label>
        <output class="clock-output block wrap-anywhere rounded-control border p-step-sm text-body tabular-nums" :class="period.error ? 'clock-error border-edge-error-default bg-fill-error-default text-pen-error-default font-semibold' : 'border-edge-base-default bg-fill-base-default text-pen-base-default'">{{ show(period) }}</output>
        <p class="text-caption">{{ t('clock.diagnostics.periods.relative') }}</p>
        <output class="clock-output block wrap-anywhere rounded-control border p-step-sm text-body tabular-nums" :class="relative.error ? 'clock-error border-edge-error-default bg-fill-error-default text-pen-error-default font-semibold' : 'border-edge-base-default bg-fill-base-default text-pen-base-default'">{{ show(relative) }}</output>
        <label class="grid min-w-0 gap-step-xs text-label font-medium">{{ t('clock.diagnostics.periods.duration') }}<UiInput v-model="durationText" class="min-h-[44px]" maxlength="256" /></label>
        <output class="clock-output block wrap-anywhere rounded-control border p-step-sm text-body tabular-nums" :class="duration.error ? 'clock-error border-edge-error-default bg-fill-error-default text-pen-error-default font-semibold' : 'border-edge-base-default bg-fill-base-default text-pen-base-default'">{{ show(duration) }}</output>
        <p class="clock-muted text-caption text-pen-muted-default">{{ t('clock.diagnostics.periods.note') }}</p>
      </UiSurface>
      <UiSurface class="clock-panel min-w-0 space-y-step-sm">
        <h3 class="text-heading font-semibold">{{ t('clock.diagnostics.interchange.heading') }}</h3>
        <label class="grid min-w-0 gap-step-xs text-label font-medium">{{ t('clock.diagnostics.interchange.format') }}<select :aria-label="t('clock.diagnostics.interchange.format')" class="min-h-[44px] block w-full min-w-0 rounded-control border border-edge-input-default bg-fill-input-default px-step-sm py-step-xs text-body text-pen-input-default focus-visible:outline-focus focus-visible:outline-offset-focus focus-visible:outline-edge-base-active" v-model="format" @change="input = examples[format]"><option class="bg-fill-input-default text-pen-input-default" v-for="(_, name) in examples" :key="name" :value="name">{{ name }}</option></select></label>
        <label class="grid min-w-0 gap-step-xs text-label font-medium">{{ t('clock.diagnostics.interchange.input') }}<UiInput v-model="input" class="min-h-[44px]" maxlength="256" /></label>
        <output class="clock-output block wrap-anywhere rounded-control border p-step-sm text-body tabular-nums" :class="protocol.error ? 'clock-error border-edge-error-default bg-fill-error-default text-pen-error-default font-semibold' : 'border-edge-base-default bg-fill-base-default text-pen-base-default'">{{ show(protocol) }}</output>
        <p class="clock-muted text-caption text-pen-muted-default">{{ t('clock.diagnostics.interchange.note') }}</p>
      </UiSurface>
      <UiSurface class="clock-panel min-w-0 space-y-step-sm">
        <h3 class="text-heading font-semibold">{{ t('clock.diagnostics.provider.heading') }}</h3>
        <p class="clock-muted text-caption text-pen-muted-default">{{ t('clock.diagnostics.provider.intro') }}</p>
        <UiButton variant="secondary" touch-target class="clock-button" :aria-pressed="failed" @click="failed = !failed">{{ t(failed ? 'clock.diagnostics.provider.restore' : 'clock.diagnostics.provider.fail') }}</UiButton>
        <dl class="clock-facts divide-y divide-edge-base-default"><div class="grid grid-cols-1 gap-step-xs py-step-sm @min-[36rem]/clock:grid-cols-2"><dt class="font-medium">{{ t('clock.diagnostics.provider.now') }}</dt><dd class="min-w-0 wrap-anywhere rounded-control border px-step-xs tabular-nums" :class="simulatedNow.error ? 'clock-error border-edge-error-default bg-fill-error-default text-pen-error-default font-semibold' : 'border-edge-base-default bg-fill-base-default text-pen-base-default'">{{ show(simulatedNow) }}</dd></div><div class="grid grid-cols-1 gap-step-xs py-step-sm @min-[36rem]/clock:grid-cols-2"><dt class="font-medium">{{ t('clock.diagnostics.provider.conversion') }}</dt><dd class="min-w-0 wrap-anywhere tabular-nums">{{ show(simulatedConversion) }}</dd></div></dl>
        <p class="clock-muted text-caption text-pen-muted-default">{{ t('clock.diagnostics.provider.note') }}</p>
      </UiSurface>
    </div>
      </div>
    </UiWorkspace>
  </UiSurface>
</template>
