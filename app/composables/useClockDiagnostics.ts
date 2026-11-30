import { computed, onMounted, onBeforeUnmount, ref, watch } from 'vue'
import { useFetch } from '#imports'
import { createClock, ClockError } from '../../shared/core'
import type { ClockDiagnosticPreferences, ClockDiagnosticSample } from '../../shared/diagnostics'

export function diagnosticResult(operation: () => string | number) {
  try { return { value: String(operation()), error: false } }
  catch (error) { return { value: error instanceof ClockError ? error.code : 'Unavailable', error: true } }
}

/** Client polling never substitutes browser time for a failed server reading. */
export function useClockDiagnostics(endpoint: string) {
  const { data, status, error, refresh } = useFetch<ClockDiagnosticSample>(endpoint, { server: false, dedupe: 'defer', cache: 'no-store' })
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
  }
  const preview = computed(() => diagnosticResult(() => {
    if (!data.value || !preferences.value) return 'Waiting for server sample'
    const clock = createClock(preferences.value)
    const zoned = clock.toZone(data.value.instant, preferences.value.timeZone)
    const local = zoned.replace(/[+-][0-9]{2}:[0-9]{2}\\[.*\\]$/, '')
    return clock.formatPattern(clock.parse('localDateTime', local), preferences.value.dateTimePattern)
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
    timer = setInterval(() => { void refresh() }, 5000)
  })
  onBeforeUnmount(() => { if (timer !== undefined) clearInterval(timer) })
  return { data, status, error, refresh, browserInstant, preferences, zoneSearch, zones, resetPreferences, preview, selected, delta }
}
