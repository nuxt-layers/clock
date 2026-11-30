<script setup lang="ts">
import { computed, ref } from 'vue'
import { createClock, createRequiredClock, type Disambiguation, type InterchangeFormat } from '../../../shared/core'
import { formatDiagnosticSample } from '../../../shared/diagnostics'
import { diagnosticResult, useClockDiagnostics } from '../../composables/useClockDiagnostics'

const props = defineProps<{ endpoint: string }>()
const { data, status, error, refresh, browserInstant, preferences, zoneSearch, zones, resetPreferences, preview, selected, delta } = useClockDiagnostics(props.endpoint)
const core = createClock()
const local = ref('2026-10-25T01:30:00')
const dstZone = ref('Europe/London')
const policy = ref<Disambiguation>('reject')
const dst = computed(() => diagnosticResult(() => {
  const zoned = core.resolveLocal(local.value, dstZone.value, policy.value)
  return zoned + ' → ' + core.toInstant(zoned)
}))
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
const simulatedNow = computed(() => diagnosticResult(() => simulation.now()))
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
  <section class="clock-diagnostics bg-fill-floor-default text-pen-floor-default" aria-label="Clock diagnostics">
    <header class="clock-heading">
      <div>
        <p class="clock-kicker text-pen-muted-default">FOUNDATION / DIAGNOSTICS</p>
        <h1>Clock verification</h1>
        <p>Inspect server time, presentation preferences and deterministic temporal operations.</p>
      </div>
      <button type="button" class="clock-button border-edge-base-default bg-fill-base-default text-pen-base-default hover:bg-fill-base-hover focus-visible:outline-edge-base-focus" :disabled="status === 'pending'" @click="refresh()">Refresh server sample</button>
    </header>
    <p v-if="error" role="alert" class="clock-alert">Server sample unavailable. Any previous values are stale; browser time is not a substitute.</p>
    <p v-else-if="!data" role="status">Waiting for the host's server sample…</p>
    <div class="clock-grid clock-time-grid">
      <section class="clock-panel bg-fill-base-default text-pen-base-default border-edge-base-default">
        <h2>Server UTC</h2>
        <time v-if="data" class="clock-display" :datetime="data.instant">{{ data.instant.slice(11, 19) }}</time>
        <p v-else class="clock-display">—</p>
        <p>{{ data?.instant.slice(0, 10) ?? 'No server reading' }} · UTC</p>
        <p class="clock-muted">{{ error ? 'Stale' : 'Server sample' }} · {{ data?.source ?? 'Unavailable' }}</p>
      </section>
      <section class="clock-panel bg-fill-base-default text-pen-base-default border-edge-base-default">
        <h2>Selected time zone</h2>
        <p class="clock-display clock-selected">{{ selected.value }}</p>
        <p>{{ preferences?.timeZone ?? 'No zone selected' }}</p>
        <p class="clock-muted">Converted from the same server sample</p>
      </section>
      <section class="clock-panel bg-fill-base-default text-pen-base-default border-edge-base-default">
        <h2>Browser comparison</h2>
        <p class="clock-display">{{ browserInstant ? browserInstant.slice(11, 19) : '—' }}</p>
        <p>{{ browserInstant ? browserInstant.slice(0, 10) : 'Awaiting browser' }} · UTC</p>
        <p class="clock-muted">Browser minus server: {{ delta.value }} ms (includes request latency; not synchronisation evidence)</p>
      </section>
    </div>

    <div class="clock-grid clock-main-grid">
      <section class="clock-panel bg-fill-base-default text-pen-base-default border-edge-base-default">
        <div class="clock-section-heading"><h2>Presentation preferences</h2><button type="button" class="clock-button border-edge-base-default bg-fill-base-default text-pen-base-default hover:bg-fill-base-hover focus-visible:outline-edge-base-focus" :disabled="!data" @click="resetPreferences">Reset to server values</button></div>
        <p class="clock-muted">Source: {{ data?.preferenceSource ?? 'Unavailable' }}. Edits are temporary previews, not saved settings.</p>
        <div v-if="preferences" class="clock-fields">
          <label>Locale (BCP 47)<input class="border-edge-base-default bg-fill-base-default text-pen-base-default focus-visible:outline-edge-base-focus" v-model="preferences.locale" maxlength="64"></label>
          <label>Search time zones<input class="border-edge-base-default bg-fill-base-default text-pen-base-default focus-visible:outline-edge-base-focus" v-model="zoneSearch" type="search" placeholder="e.g. Tokyo"></label>
          <label>Time zone<select aria-label="Time zone" class="border-edge-base-default bg-fill-base-default text-pen-base-default focus-visible:outline-edge-base-focus" v-model="preferences.timeZone"><option v-for="zone in zones" :key="zone" :value="zone">{{ zone }}</option></select></label>
          <label>Hour cycle<select aria-label="Hour cycle" class="border-edge-base-default bg-fill-base-default text-pen-base-default focus-visible:outline-edge-base-focus" v-model="preferences.hourCycle"><option v-for="cycle in ['h11','h12','h23','h24']" :key="cycle">{{ cycle }}</option></select></label>
          <label>Date pattern<input class="border-edge-base-default bg-fill-base-default text-pen-base-default focus-visible:outline-edge-base-focus" v-model="preferences.datePattern" maxlength="128"></label>
          <label>Time pattern<input class="border-edge-base-default bg-fill-base-default text-pen-base-default focus-visible:outline-edge-base-focus" v-model="preferences.timePattern" maxlength="128"></label>
          <label class="clock-wide">Date and time pattern<input class="border-edge-base-default bg-fill-base-default text-pen-base-default focus-visible:outline-edge-base-focus" v-model="preferences.dateTimePattern" maxlength="128"></label>
        </div>
        <div class="clock-result" role="status"><span>Formatted result</span><strong :class="{ 'clock-error': preview.error }">{{ preview.value }}</strong></div>
        <p>Time pattern result: <output :class="{ 'clock-error': timePatternPreview.error }">{{ timePatternPreview.value }}</output></p>
        <label>Parse a date with the selected pattern<input class="border-edge-base-default bg-fill-base-default text-pen-base-default focus-visible:outline-edge-base-focus" v-model="patternInput" maxlength="256"></label>
        <output class="clock-output" :class="{ 'clock-error': parsedPattern.error }">{{ parsedPattern.value }}</output>
      </section>
      <section class="clock-panel bg-fill-base-default text-pen-base-default border-edge-base-default">
        <h2>Time-source assurance</h2>
        <p class="clock-notice">Not verified</p>
        <p class="clock-muted">A valid server timestamp does not prove synchronisation. Infrastructure owns source assurance and recovery.</p>
        <dl class="clock-facts">
          <div><dt>Provider</dt><dd>{{ data?.source ?? 'Unavailable' }}</dd></div>
          <div><dt>Assurance</dt><dd>{{ data?.assurance ?? 'Unavailable' }}</dd></div>
          <div><dt>Node</dt><dd>{{ data?.rules.nodeVersion ?? 'Unknown' }}</dd></div>
          <div><dt>V8</dt><dd>{{ data?.rules.v8Version ?? 'Unknown' }}</dd></div>
          <div><dt>ICU</dt><dd>{{ data?.rules.icuVersion ?? 'Unknown' }}</dd></div>
          <div><dt>Time-zone rules</dt><dd>{{ data?.rules.tzdbVersion ?? 'Unknown' }}</dd></div>
          <div><dt>Evidence</dt><dd>{{ data?.rules.evidence ?? 'Unavailable' }}</dd></div>
        </dl>
      </section>
    </div>

    <h2 class="clock-tools-heading">Verification facilities</h2>
    <div class="clock-grid clock-main-grid">
      <section class="clock-panel bg-fill-base-default text-pen-base-default border-edge-base-default">
        <h3>Daylight-saving transitions</h3>
        <p class="clock-muted">Resolve a civil time using an explicit ambiguity policy.</p>
        <label>Local date and time<input class="border-edge-base-default bg-fill-base-default text-pen-base-default focus-visible:outline-edge-base-focus" v-model="local" maxlength="40"></label>
        <label>DST time zone<input class="border-edge-base-default bg-fill-base-default text-pen-base-default focus-visible:outline-edge-base-focus" v-model="dstZone" maxlength="64"></label>
        <label>Disambiguation<select aria-label="Disambiguation" class="border-edge-base-default bg-fill-base-default text-pen-base-default focus-visible:outline-edge-base-focus" v-model="policy"><option v-for="item in ['reject','earlier','later','compatible']" :key="item">{{ item }}</option></select></label>
        <div class="clock-actions"><button type="button" class="clock-button border-edge-base-default bg-fill-base-default text-pen-base-default hover:bg-fill-base-hover focus-visible:outline-edge-base-focus" @click="local = '2026-10-25T01:30:00'; dstZone = 'Europe/London'; policy = 'reject'">Autumn overlap</button><button type="button" class="clock-button border-edge-base-default bg-fill-base-default text-pen-base-default hover:bg-fill-base-hover focus-visible:outline-edge-base-focus" @click="local = '2026-03-29T01:30:00'; dstZone = 'Europe/London'; policy = 'reject'">Spring gap</button></div>
        <output class="clock-output" :class="{ 'clock-error': dst.error }">{{ dst.value }}</output>
      </section>
      <section class="clock-panel bg-fill-base-default text-pen-base-default border-edge-base-default">
        <h3>Calendar and elapsed arithmetic</h3>
        <label>Calendar date<input class="border-edge-base-default bg-fill-base-default text-pen-base-default focus-visible:outline-edge-base-focus" v-model="date" maxlength="10"></label>
        <div class="clock-fields"><label>Amount<input class="border-edge-base-default bg-fill-base-default text-pen-base-default focus-visible:outline-edge-base-focus" v-model.number="amount" type="number" step="1"></label><label>Calendar unit<select aria-label="Calendar unit" class="border-edge-base-default bg-fill-base-default text-pen-base-default focus-visible:outline-edge-base-focus" v-model="dateUnit"><option v-for="unit in ['days','weeks','months','years']" :key="unit">{{ unit }}</option></select></label></div>
        <output class="clock-output" :class="{ 'clock-error': calendar.error }">{{ calendar.value }}</output>
        <label>Start instant<input class="border-edge-base-default bg-fill-base-default text-pen-base-default focus-visible:outline-edge-base-focus" v-model="from" maxlength="40"></label><label>End instant<input class="border-edge-base-default bg-fill-base-default text-pen-base-default focus-visible:outline-edge-base-focus" v-model="to" maxlength="40"></label>
        <label>Elapsed unit<select aria-label="Elapsed unit" class="border-edge-base-default bg-fill-base-default text-pen-base-default focus-visible:outline-edge-base-focus" v-model="elapsedUnit"><option v-for="unit in ['hours','minutes','seconds','milliseconds']" :key="unit">{{ unit }}</option></select></label>
        <output class="clock-output" :class="{ 'clock-error': elapsed.error }">{{ elapsed.value }} {{ elapsed.error ? '' : elapsedUnit }}</output>
      </section>
      <section class="clock-panel bg-fill-base-default text-pen-base-default border-edge-base-default">
        <h3>Protocol interchange</h3>
        <label>Protocol format<select aria-label="Protocol format" class="border-edge-base-default bg-fill-base-default text-pen-base-default focus-visible:outline-edge-base-focus" v-model="format" @change="input = examples[format]"><option v-for="(_, name) in examples" :key="name" :value="name">{{ name }}</option></select></label>
        <label>Protocol input<input class="border-edge-base-default bg-fill-base-default text-pen-base-default focus-visible:outline-edge-base-focus" v-model="input" maxlength="64"></label>
        <output class="clock-output" :class="{ 'clock-error': protocol.error }">{{ protocol.value }}</output>
        <p class="clock-muted">Canonical instant → protocol representation. Fractional precision may be reduced by the selected format.</p>
      </section>
      <section class="clock-panel bg-fill-base-default text-pen-base-default border-edge-base-default">
        <h3>Provider failure and recovery</h3>
        <p class="clock-muted">Isolated simulation. Never changes the actual server provider.</p>
        <button type="button" class="clock-button border-edge-base-default bg-fill-base-default text-pen-base-default hover:bg-fill-base-hover focus-visible:outline-edge-base-focus" :aria-pressed="failed" @click="failed = !failed">{{ failed ? 'Restore simulated provider' : 'Simulate provider failure' }}</button>
        <dl class="clock-facts"><div><dt>Current instant</dt><dd :class="{ 'clock-error': simulatedNow.error }">{{ simulatedNow.value }}</dd></div><div><dt>Pure conversion</dt><dd>{{ simulatedConversion.value }}</dd></div></dl>
        <p class="clock-muted">Current-time access fails closed; absolute conversions remain available.</p>
      </section>
    </div>
  </section>
</template>

<style scoped>
.clock-diagnostics { max-width: 88rem; margin: auto; padding: clamp(1rem, 3vw, 2rem); color: inherit; font: inherit; }
.clock-diagnostics * { box-sizing: border-box; }
.clock-heading,.clock-section-heading,.clock-actions { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:.75rem; }
.clock-heading { margin-bottom:1.5rem; }
.clock-heading h1 { font-size:clamp(1.8rem, 4vw, 2.5rem); margin:.25rem 0; font-weight:700; line-height:1.2; }
.clock-diagnostics h2 { font-size:1.15rem; font-weight:650; margin:0 0 .6rem; }
.clock-diagnostics h3 { font-size:1.05rem; font-weight:650; margin:0 0 .6rem; }
.clock-diagnostics p { margin:.4rem 0; line-height:1.5; }
.clock-kicker { font-size:.75rem; font-weight:650; letter-spacing:.1em; }
.clock-grid { display:grid; gap:1rem; margin-bottom:1.5rem; }
.clock-time-grid { grid-template-columns:repeat(auto-fit,minmax(min(100%,17rem),1fr)); }
.clock-main-grid { grid-template-columns:repeat(2,minmax(0,1fr)); }
.clock-panel { min-width:0; border-width:1px; border-style:solid; border-radius:.75rem; padding:1.15rem; }
.clock-display { display:block; font-size:clamp(1.65rem,3vw,2.4rem); font-weight:650; font-variant-numeric:tabular-nums; overflow-wrap:anywhere; line-height:1.3; }
.clock-selected { font-size:clamp(1.2rem,2.5vw,1.75rem); }
.clock-muted { font-size:.875rem; }
.clock-fields { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:0 .75rem; }
.clock-wide { grid-column:1/-1; }
.clock-diagnostics label { display:grid; gap:.35rem; font-size:.875rem; font-weight:600; margin:.75rem 0; min-width:0; }
.clock-diagnostics input,.clock-diagnostics select,.clock-button { font:inherit; color:inherit; background:transparent; border-width:1px; border-style:solid; border-radius:.4rem; min-height:2.75rem; padding:.5rem .65rem; width:100%; }
.clock-diagnostics select option { background:Canvas; color:CanvasText; }
.clock-button { width:auto; cursor:pointer; font-weight:600; }
.clock-button:hover { text-decoration:underline; }
.clock-button:disabled { opacity:.6; cursor:not-allowed; }
.clock-diagnostics :is(input,select,button):focus-visible { outline:3px solid currentColor; outline-offset:2px; }
.clock-result,.clock-output { display:grid; gap:.3rem; padding:.8rem; margin:.75rem 0; border-width:1px; border-style:solid; border-radius:.4rem; overflow-wrap:anywhere; font-variant-numeric:tabular-nums; }
.clock-result strong { font-size:1.25rem; }
.clock-result span { font-size:.8rem; }
.clock-notice,.clock-alert,.clock-error { font-weight:700; }
.clock-alert { border:2px solid currentColor; padding:.75rem; border-radius:.4rem; }
.clock-facts { margin:.75rem 0; }
.clock-facts div { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1.3fr); gap:.75rem; padding:.6rem 0; border-bottom:1px solid var(--clock-diagnostic-edge, GrayText); }
.clock-facts dt { font-weight:600; }
.clock-facts dd { margin:0; overflow-wrap:anywhere; font-variant-numeric:tabular-nums; }
.clock-tools-heading { margin:1.5rem 0 .75rem !important; }
@media(max-width:760px) { .clock-main-grid { grid-template-columns:1fr; } }
@media(max-width:400px) { .clock-fields { grid-template-columns:1fr; } }
</style>
