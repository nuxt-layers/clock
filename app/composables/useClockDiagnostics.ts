import { computed, onMounted, onBeforeUnmount, ref, watch } from 'vue'
import { useFetch } from '#imports'
import { createClock, describeZone, transition } from '../../shared/core'
import { clockErrorMessageKey, normaliseClockFailure } from '../../shared/error-normalisation'
import { formatDiagnosticSample, type ClockDiagnosticPreferences, type ClockDiagnosticSample } from '../../shared/diagnostics'

/** A localisable placeholder returned while an operation's input is not yet available. */
export type DiagnosticPending = { readonly messageKey: string }
export const pending = (messageKey: string): DiagnosticPending => ({ messageKey })

/**
 * Outcome of a diagnostic operation. Errors carry the public Clock code and its
 * interface message key; raw exception text is never shown.
 */
export type DiagnosticResult = { value: string; error: boolean; code?: string; messageKey?: string }

export function diagnosticResult(operation: () => string | number | DiagnosticPending, source?: 'provider-unavailable'): DiagnosticResult {
  try {
    const result = operation()
    return typeof result === 'object' ? { value: '', error: false, messageKey: result.messageKey } : { value: String(result), error: false }
  }
  catch (error) {
    const result = normaliseClockFailure(error, { outcome: 'unknown' }, { publicCode: true }, source)
    const code = result.resolution === 'recognised' ? result.public.code : undefined
    return { value: code ?? '', error: true, code, messageKey: clockErrorMessageKey(code) ?? 'clock.error.unknown' }
  }
}

/** Clock's own opt-in diagnostics route; a host route may be named instead. */
export const clockDiagnosticsEndpoint = '/api/clock/diagnostics'

/**
 * Client polling never substitutes browser time for a failed server reading. A 401 or 403
 * response clears any earlier sample, so a viewer who loses access sees no values.
 */
export function useClockDiagnostics(endpoint: string = clockDiagnosticsEndpoint) {
  const { data, status, error, refresh } = useFetch<ClockDiagnosticSample>(endpoint, { server: false, immediate: false, dedupe: 'defer', cache: 'no-store' })
  const noAccess = computed(() => [401, 403].includes((error.value as { statusCode?: number } | null | undefined)?.statusCode ?? 0))
  const browserInstant = ref('')
  const preferences = ref<ClockDiagnosticPreferences | null>(null)
  const zoneSearch = ref('')
  watch(noAccess, denied => {
    if (!denied) return
    data.value = undefined
    preferences.value = null
    browserInstant.value = ''
    zoneSearch.value = ''
  }, { flush: 'sync' })
  const zones = computed(() => {
    const query = zoneSearch.value.toLowerCase().trim()
    return [...new Set([...(data.value?.zones ?? []), ...(preferences.value ? [preferences.value.timeZone] : [])])]
      .filter(zone => zone === preferences.value?.timeZone || zone.toLowerCase().includes(query))
  })
  watch(data, sample => {
    if (sample && !noAccess.value && !preferences.value) preferences.value = { ...sample.preferences }
  }, { immediate: true })
  const resetPreferences = () => {
    if (data.value) preferences.value = { ...data.value.preferences }
    zoneSearch.value = ''
  }
  const preview = computed(() => diagnosticResult(() => {
    if (!data.value || !preferences.value) return pending('clock.diagnostics.value.waitingSample')
    return formatDiagnosticSample(data.value.instant, preferences.value, 'localDateTime')
  }))
  const selected = computed(() => diagnosticResult(() => {
    if (!data.value || !preferences.value) return pending('clock.diagnostics.value.waitingSample')
    return createClock(preferences.value).format({ kind: 'instant', value: data.value.instant }, { dateStyle: 'medium', timeStyle: 'medium' })
  }))
  const delta = computed(() => diagnosticResult(() => {
    if (!data.value || !browserInstant.value) return pending('clock.diagnostics.value.waitingSample')
    const clock = createClock()
    return clock.difference(clock.parse('instant', data.value.instant), clock.parse('instant', browserInstant.value), 'milliseconds')
  }))
  let timer: ReturnType<typeof setInterval> | undefined
  onMounted(() => {
    browserInstant.value = createClock().now()
    watch(data, sample => { if (sample) browserInstant.value = createClock().now() })
    // Start the first request only after hydration, so SSR and client initially agree.
    void refresh()
    timer = setInterval(() => { if (document.visibilityState === 'visible') void refresh() }, 5000)
  })
  onBeforeUnmount(() => { if (timer !== undefined) clearInterval(timer) })
  const zoneDescription = computed(() => diagnosticResult(() => {
    if (!data.value || !preferences.value) return pending('clock.diagnostics.value.waitingSample')
    const zone = describeZone(preferences.value.timeZone, data.value.instant, preferences.value.locale)
    return `${zone.offset} · ${zone.longName}`
  }))
  const nextTransition = computed(() => diagnosticResult(() => {
    if (!data.value || !preferences.value) return pending('clock.diagnostics.value.waitingSample')
    const next = transition(preferences.value.timeZone, data.value.instant, 'next')
    return next ? createClock(preferences.value).format({ kind: 'instant', value: next }, { dateStyle: 'medium', timeStyle: 'long' }) : pending('clock.diagnostics.preferences.noTransition')
  }))
  return { data, status, error, noAccess, refresh, browserInstant, preferences, zoneSearch, zones, resetPreferences, preview, selected, delta, zoneDescription, nextTransition }
}
