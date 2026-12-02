import { computed, onMounted, onBeforeUnmount, ref, watch } from 'vue'
import { useFetch } from '#imports'
import { createClock } from '../../shared/core'
import { normaliseClockFailure } from '../../shared/error-normalisation'
import { formatDiagnosticSample, type ClockDiagnosticPreferences, type ClockDiagnosticSample } from '../../shared/diagnostics'

export function diagnosticResult(operation: () => string | number, source?: 'provider-unavailable') {
  try { return { value: String(operation()), error: false } }
  catch (error) {
    const result = normaliseClockFailure(error, { outcome: 'unknown' }, { publicCode: true }, source)
    return { value: result.resolution === 'recognised' ? result.public.code : 'Unavailable', error: true }
  }
}

/** Client polling never substitutes browser time for a failed server reading. */
export function useClockDiagnostics(endpoint: string) {
  const { data, status, error, refresh } = useFetch<ClockDiagnosticSample>(endpoint, { server: false, immediate: false, dedupe: 'defer', cache: 'no-store' })
  const browserInstant = ref('')
  const preferences = ref<ClockDiagnosticPreferences | null>(null)
  const zoneSearch = ref('')
  const zones = computed(() => {
    const query = zoneSearch.value.toLowerCase().trim()
    return [...new Set([...(data.value?.zones ?? []), ...(preferences.value ? [preferences.value.timeZone] : [])])]
      .filter(zone => zone === preferences.value?.timeZone || zone.toLowerCase().includes(query))
  })
  watch(data, sample => {
    if (sample && !preferences.value) preferences.value = { ...sample.preferences }
  }, { immediate: true })
  const resetPreferences = () => {
    if (data.value) preferences.value = { ...data.value.preferences }
    zoneSearch.value = ''
  }
  const preview = computed(() => diagnosticResult(() => {
    if (!data.value || !preferences.value) return 'Waiting for server sample'
    return formatDiagnosticSample(data.value.instant, preferences.value, 'localDateTime')
  }))
  const selected = computed(() => diagnosticResult(() => {
    if (!data.value || !preferences.value) return 'Waiting for server sample'
    return createClock(preferences.value).format({ kind: 'instant', value: data.value.instant }, { dateStyle: 'medium', timeStyle: 'medium' })
  }))
  const delta = computed(() => diagnosticResult(() => {
    if (!data.value || !browserInstant.value) return 'Waiting for sample'
    const clock = createClock()
    return clock.difference(clock.parse('instant', data.value.instant), clock.parse('instant', browserInstant.value), 'milliseconds')
  }))
  let timer: ReturnType<typeof setInterval> | undefined
  onMounted(() => {
    browserInstant.value = createClock().now()
    watch(data, sample => { if (sample) browserInstant.value = createClock().now() })
    // Start the first request only after hydration, so SSR and client initially agree.
    void refresh()
    timer = setInterval(() => { void refresh() }, 5000)
  })
  onBeforeUnmount(() => { if (timer !== undefined) clearInterval(timer) })
  return { data, status, error, refresh, browserInstant, preferences, zoneSearch, zones, resetPreferences, preview, selected, delta }
}
