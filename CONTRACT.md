# Clock — Consumer Contract

> **In short:** a single typed date/time interface for Nuxt server and browser code, with explicit temporal types, time zones and deterministic testing.

| Contract | Status |
|---|---|
| 1.3 (capability compatibility version 1) | Target contract. With the conceptual design it is the canonical record from which the implementation is built. Existing source code does not conform and is not a reference. No release or acceptance is claimed. |

The source resources `i18n/en-GB.json`, `help/` and `settings/declarations.json` are part of this contract: an implementation keeps and satisfies them.

Clock is a `foundation` capability. It gives instants, dates, times, durations, intervals, time zones and daylight saving one explicit, deterministic meaning. It owns no business records, preferences, tenant data, events or durable state, and it does not own UTC synchronisation or assurance, scheduling, working days, legal deadlines, monotonic timing, access decisions or input controls. The capability manifest, infrastructure requirements and toolchain record sit beside this document.

## Install

The framework-independent entry is `@nuxt-layers/clock/core`: import `createClock` directly in a TypeScript-capable Node or browser consumer; no Nuxt registration, error adapter or provider is used by the core. Nuxt, Error Normalisation and UI are optional installation peers; explicitly install the compatible peers for the selected integration mode. The core imports none of them.

For Nuxt integration declare `@nuxt-layers/error-normalisation` directly in the host dependencies from its accepted development contract (schema 1, package compatibility 0.1.0). It is required by the error helper, the diagnostics HTTP projection and the `/server` entry, which re-exports the diagnostics functions. Keep pnpm supply-chain controls and frozen-lockfile checks enabled.

Package: `@nuxt-layers/clock` (Git-backed dependency resolving the latest accepted `master` during development; commit resolution recorded in the host lockfile). Nuxt 4.6+ is required only for Nuxt integration. Hosts that typecheck need TypeScript 6 or later, whose `ESNext` library includes the `Temporal` types; Nuxt's generated `tsconfig` already includes `ESNext`. TypeScript 7 cannot yet run `nuxt typecheck` or `vue-tsc`. Supported runtimes are Node.js 26.13 or later on the server (CI tests 26.13.0 and the latest 26.x), and current Chromium, Firefox and WebKit in the browser; CI tests each. Results do not depend on the browser's own time zone or locale. Clock uses the runtime's native `Temporal` and `Intl.DurationFormat`; on a runtime without either, importing Clock throws an `Error` naming the supported runtimes. This is the one failure that is not a `ClockError`, because it happens before any operation can run. The accepted `master` is the current development integration target.

Host Nuxt configuration (the package root is the layer entry):

```ts
export default defineNuxtConfig({
  extends: ['@nuxt-layers/clock'],
  runtimeConfig: {
    public: {
      clock: { locale: 'en-GB', timeZone: 'UTC', hourCycle: 'h23' },
    },
  },
})
```

The host need not write adapters or register HTTP endpoints for the capability. The layer adds no HTTP routes unless the host opts in to the diagnostics route (see *Diagnostics route*). Install with the host's package manager, then compose with `extends` as above.

### Distribution

`/core`, `/errors`, `/messages` and `/settings` ship as compiled JavaScript with TypeScript declarations: each of those `package.json` exports gives a `types` target (`.d.ts`) and an `import` target (`.js` or `.mjs`). A Node or browser consumer never compiles Clock's source, uses a source alias or resolves a private path. A clean install of the package alone, without optional peers, installs and runs `/core`. The package has no runtime `dependencies`; Nuxt, Error Normalisation and UI are optional peers. The `package.json` exports are exactly the entry points listed under *Client and server functions*.

### Entry points and what they need

| Import | Needs installed | Runs in |
|---|---|---|
| `@nuxt-layers/clock/core`, `/messages`, `/settings` | Nothing else | Server and browser |
| `@nuxt-layers/clock/errors` | Error Normalisation | Server and browser |
| `@nuxt-layers/clock/server`, `/diagnostics-server` | Nuxt and Error Normalisation | Server only |
| `@nuxt-layers/clock` (layer) | Nuxt; `useClock` needs nothing else | Server and browser |
| `<ClockDiagnostics>` | Nuxt, Error Normalisation, UI and Theme Manager | Server and browser |
| `@nuxt-layers/clock/tailwind.css` | The host's Tailwind pipeline | Build |
| `@nuxt-layers/clock/i18n/en-GB.json`, `/settings/declarations.json`, `/help/*` | Nothing; static resources | Any |

## Settings

Clock declares its settings for Configuration in `settings/declarations.json` (schema version 1, namespace `clock`). Each immutable declaration gives the key, type, default, deployment/tenant/group scopes (deployment only for the route), `sensitive: false`, a validation rule and a JSON schema. Viewer preferences arrive from Profile, not a Configuration viewer scope. None is a secret, and no environment variables or network services are required.

| Setting | Default | Scopes | Meaning |
|---|---|---|---|
| `clock.locale` | `en-GB` | deployment, tenant, group | BCP 47 locale for presentation, resolved as in *Locale resolution* |
| `clock.timeZone` | `UTC` | as above | IANA zone for default presentation and `today`; never a rule's jurisdiction |
| `clock.hourCycle` | `h23` | as above | `h11`, `h12`, `h23` or `h24` |
| `clock.firstDayOfWeek` | `1` | as above | 1 (Monday) to 7 (Sunday); the default week start for `periodOf` |
| `clock.calendar` | `gregory` | as above | Display calendar, presentation only (see *Display calendars*) |
| `clock.datePattern` | `dd/MM/yyyy` | as above | Date pattern for patterned display and input |
| `clock.timePattern` | `HH:mm:ss` | as above | Time pattern |
| `clock.dateTimePattern` | `dd/MM/yyyy HH:mm:ss` | as above | Local date-time pattern |
| `clock.diagnostics.route` | `false` | deployment only | Registers the protected diagnostics route; `true` requires the ports |

**Precedence**, highest first: a call option, an instance setting, the viewer (Profile), group, tenant, deployment, then Clock's default. The host, or Configuration on its behalf, resolves the levels down to deployment; Clock applies only the call option, the instance setting and its own default. In Nuxt, deployment values are `runtimeConfig.public.clock` (`locale`, `timeZone`, `hourCycle`, `firstDayOfWeek`, `calendar`, `datePattern`, `timePattern`, `dateTimePattern`), and `clock.diagnostics.route` is the `clock.diagnostics.route` module option.

Invalid settings fail with `CLOCK_INVALID_CONFIG` when the Nuxt app initialises, on both the server and the client, so a bad value breaks hydration as well as SSR. A settings change applies to clock instances created afterwards; existing instances keep their settings.

The host resolves user preferences, when available, and passes them as explicit overrides. The layer never looks up identity, profile or tenant records. Browser time-zone detection must be an explicit opt-in at the presentation boundary; `runtimeZoneHint()` offers the runtime's zone as a hint only, and it never silently changes SSR output.

### Host-supplied presentation preferences

**Boundary:** Configuration owns the selected preferences; Clock owns their declaration, interpretation and validation. Clock does **not** query Configuration, depend on IAM, or persist values. The host reads effective settings and passes them explicitly into Clock or its presentation boundary. Clock remains usable without Configuration, with its own defaults.

`@nuxt-layers/clock/settings` (also re-exported from `/server`) exports:

```ts
type ClockPreferences = {
  locale: string; timeZone: string; hourCycle: 'h11' | 'h12' | 'h23' | 'h24'
  firstDayOfWeek: number; calendar: DisplayCalendar
  datePattern: string; timePattern: string; dateTimePattern: string
}
clockSettingDeclarations       // the frozen contents of settings/declarations.json
clockPreferenceDefaults        // Readonly<ClockPreferences>, Clock's defaults
validateClockPreferences(values?: Partial<ClockPreferences>): ClockPreferences
validateClockSetting(key: string, value: unknown): void
```

`validateClockPreferences` applies Clock's defaults to missing values and refuses unknown keys; every failure, including an invalid pattern, is `CLOCK_INVALID_CONFIG`, and nothing is partly applied. `createClockSettingValidator(key)` from `/settings` returns an async `(context: { value: unknown }) => Promise<boolean>` suitable for Configuration's source-owner validation callback, rejecting invalid values without duplicating validation. Unknown keys fail at creation. `validateClockSetting` checks one declared key and rejects undefined values as Configuration should before accepting a value. A `ClockPreferences` object can be passed directly as `ClockSettings` overrides (extra pattern keys are ignored), and its patterns as arguments to `formatPattern` and `parsePattern`. Patterns control display or explicitly patterned input only: never canonical persistence formats.

The **host**, not Clock, resolves scope, account permissions and SSR visibility. It should obtain effective values server-side, pass only viewer-authorised presentation values to the browser, and use the same resolved values for the initial SSR render and hydration. Never put another account's preferences into shared or public runtime configuration. Host tests should mock the resolved values, a missing or invalid preference and scoped overrides; no Configuration installation is needed in Clock's minimal host.

`validateClockPreferences` also checks `runtimeConfig.public.clock` when a Nuxt application initialises, so an unknown key there fails too. Nuxt's standard runtime-configuration environment overrides apply to those keys; Clock reads no environment variable itself.

Every bad setting value, including a zone, is `CLOCK_INVALID_CONFIG`: from `createClock`, `createRequiredClock`, `useClock` and the server factories, `validateClockPreferences`, `validateClockSetting` and Nuxt start-up. `CLOCK_INVALID_TIME_ZONE` is only for a zone name passed to an operation. A factory copies its settings, so later changes to the object passed have no effect.

Each validator refuses, with `CLOCK_INVALID_CONFIG` (and `false` from a setting validator callback), `null`, `undefined`, a value of the wrong type, and a value outside the setting's rule. A pattern setting must be a valid pattern of its kind under *Explicit pattern API*; for example `yyyy-yyyy` (repeated field), `hh:mm` (`hh` without `a`) and `dd/MM` (no year, no time) are refused for the date, time and date-time patterns.

The declaration resource has this shape:

```ts
type ClockSettingDeclaration = {
  key: string
  type: 'string' | 'integer' | 'boolean'
  default: string | number | boolean
  scopes: ('deployment' | 'tenant' | 'group')[]
  sensitive: false
  validation: string   // human-readable rule
  schema: object       // JSON Schema for the value
}
clockSettingDeclarations: { schemaVersion: 1; namespace: 'clock'; settings: ClockSettingDeclaration[]; precedence: string[] }
```

`precedence` is exactly `['call option', 'instance setting', 'viewer (Profile)', 'group', 'tenant', 'deployment', 'Clock default']`. The declarations and `clockPreferenceDefaults` are frozen at every level.

### Governed settings through Configuration

Configuration accepts lower-case `namespace.name` keys only, so a host registers each governed Clock setting under the key below. The mapping is fixed and one-to-one; Clock's API keeps its own keys.

| Clock key and preference field | Configuration key |
|---|---|
| `clock.locale` (`locale`) | `clock.locale` |
| `clock.timeZone` (`timeZone`) | `clock.time-zone` |
| `clock.hourCycle` (`hourCycle`) | `clock.hour-cycle` |
| `clock.firstDayOfWeek` (`firstDayOfWeek`) | `clock.first-day-of-week` |
| `clock.calendar` (`calendar`) | `clock.calendar` |
| `clock.datePattern` (`datePattern`) | `clock.date-pattern` |
| `clock.timePattern` (`timePattern`) | `clock.time-pattern` |
| `clock.dateTimePattern` (`dateTimePattern`) | `clock.date-time-pattern` |
| `clock.diagnostics.route` | `clock.diagnostics-route`, locked deployment value only |

The host validates each candidate with Clock, for example `createClockSettingValidator('clock.timeZone')` as the validator of `clock.time-zone`; a structural schema alone does not prove a value valid to Clock. Do not register an account scope for locale or zone: personal preferences come from Profile.

## Host passes

Nothing is required. The default clock uses the system clock. Every host-supplied item is optional except the two access ports of an enabled diagnostics route.

| Host passes | Shape | Needed for |
|---|---|---|
| Clock provider | `ClockPort` | Trusted or deterministic current time |
| Effective preferences | `ClockSettings` or `ClockPreferences` values | Non-default presentation |
| Caller and access ports | `ClockDiagnosticsPorts` | The diagnostics route |
| Infrastructure UTC assurance | Host-read `utc-assurance` evidence; never passed to Clock | Authoritative decisions by the consuming operation |

For deterministic tests or trusted host integration, a host may supply the existing ADR-0012 structural clock port:

```ts
type ClockPort = { now(): string } // this layer returns UTC ISO 8601, e.g. 2026-11-05T14:30:00.000Z
```

`now()` is synchronous and returns a valid instant. It is scoped per application/server request or test invocation, never a mutable global shared across requests. The return-value definition here applies to Clock's use of the port; it does not constrain other capabilities that use the same shape.

### Trusted time

The original `ClockPort.now(): string`, default system-clock behaviour and all existing operations remain unchanged. For a server operation requiring a host provider, use the explicit provider-required variant:

```ts
import { useRequiredServerClock } from '@nuxt-layers/clock/server'
// trustedProvider is the host-supplied ClockPort, not a browser value.
// The owning server operation must separately enforce its required source assurance.
const clock = useRequiredServerClock(trustedProvider)
const instant = clock.now()
```

Portable consumers can call `createRequiredClock(provider, settings?)` from `/core`. Both variants refuse null, undefined or a missing callable `now` with `CLOCK_INVALID_CONFIG`. A provider exception or invalid reading fails with `CLOCK_PROVIDER_UNAVAILABLE`, as for every injected provider. Neither variant substitutes system or browser time. Pure conversions remain available on an instance whose provider subsequently fails.

A valid reading is **not** proof of synchronisation. Infrastructure owns the applied UTC source, host synchronisation, recovery and assurance; Observability owns operational health history. Configuration/Profile/host own effective display preferences. Source selection is an Infrastructure policy (CFG-07 and INF-05), not a tenant preference. The host supplies the trusted provider and separate quality evidence; the protected domain operation owns its trust/freshness threshold and must fail closed for missing, stale or insufficient assurance. No NTP queries, synchronisation daemon, quality certification, monotonic interval counter or automatic fallback are provided by Clock.

### Diagnostics route ports

The route is opt-in and off by default. Enable it in the host's Nuxt configuration with the deployment setting `clock.diagnostics.route` and a ports file:

```ts
export default defineNuxtConfig({
  extends: ['@nuxt-layers/clock'],
  clock: { diagnostics: { route: true, ports: '~~/server/clock-ports' } },
})
```

The ports file's default export supplies the ADR-0012 caller and access-decision ports, and optionally a viewer preference resolver and the clock provider:

```ts
import type { ClockDiagnosticsPorts } from '@nuxt-layers/clock/diagnostics-server'
export default {
  resolveCaller: event => /* Identity: { tenantId, subjectId | null, assurance } or null */,
  decide: (caller, action, resource) => /* Authorisation: { allowed, reason? } */,
  resolvePreferences: (event, caller) => /* optional: the viewer's effective Partial<ClockPreferences> */,
  provider: /* optional ClockPort */,
} satisfies ClockDiagnosticsPorts<H3Event>
```

The structural binding has exactly these types:

```ts
type ClockCaller = { tenantId: string | null; subjectId: string | null; assurance: string }
type ClockRequestEvent = { readonly method: string }
type MaybePromise<T> = T | Promise<T>
type ClockDiagnosticsPorts<E extends ClockRequestEvent = ClockRequestEvent> = {
  resolveCaller(event: E): MaybePromise<ClockCaller | null | undefined>
  decide(caller: ClockCaller, action: string, resource: string): MaybePromise<{ allowed: boolean; reason?: string }>
  resolvePreferences?(event: E, caller: ClockCaller): MaybePromise<Partial<ClockPreferences> | undefined>
  provider?: ClockPort
}
type ClockDiagnosticPreferences = ClockPreferences
type ClockDiagnosticSample = Reading & {
  preferences: ClockDiagnosticPreferences
  preferenceSource: 'host-resolved' | 'clock-defaults'
  zones: readonly string[]
  rules: ReturnType<typeof serverTimeRuleProvenance>
}
readClockDiagnosticSample(options?: { preferences?: Partial<ClockPreferences>; provider?: ClockPort }): ClockDiagnosticSample
createClockDiagnosticsHandler<E extends ClockRequestEvent>(ports: ClockDiagnosticsPorts<E>): (event: E) => Promise<Response>
```

Each authority or preference port may return a value or a promise. The caller and decision must be independently verified for the current request and active tenant; a caller-supplied identity, stale assertion or unauthorised preference is not an acceptable substitute. HEAD returns the same status and headers as GET without a body. JSON responses use `application/json; charset=utf-8`. If the `route` option is not a boolean, or the route is enabled without a ports file that resolves and supplies `resolveCaller` and `decide`, the build or server start fails with `CLOCK_INVALID_CONFIG`, so the route is never registered without protection.

Clock sets no timeout on a port and offers no cancellation: the host bounds every port call. A port that never settles leaves the request open. Ports are called at most once per request, in the order caller, decision, preferences, provider.

## Client and server functions

**Public source exports:** each entry point exports exactly the following.

| Entry point | Values | Types |
|---|---|---|
| `@nuxt-layers/clock/core` | `createClock`, `createRequiredClock`, `ClockError`, `isValidTimeZone`, `timeZones`, `displayCalendars`, `resolveLocale`, every operation in the tables below as a pure function, and `now`, `today`, `parseInterchange` bound to the system clock | Every type listed below, including `ClockErrorCode` |
| `@nuxt-layers/clock/server` | `useServerClock(overrides?, provider?)`, `useRequiredServerClock(provider, overrides?)`, `serverTimeRuleProvenance`, `resolveServerLocalWithProvenance`, `createClock`, `ClockError`, `isValidTimeZone`, `timeZones`, `clockDiagnosticsRoute`, `readClockDiagnosticSample`, `createClockDiagnosticsHandler`, `CLOCK_DIAGNOSTICS_PERMISSION`, `CLOCK_DIAGNOSTICS_RESOURCE`, `clockSettingDeclarations`, `clockPreferenceDefaults`, `validateClockPreferences`, `validateClockSetting` | `ClockSettings`, `ClockPort`, `ClockErrorCode`, `Reading`, `ReadingSource`, `ClockPreferences`, `ClockCaller`, `ClockDiagnosticsPorts`, `ClockRequestEvent` |
| `@nuxt-layers/clock/errors` | `clockErrorCatalogue`, `normaliseClockFailure`, `clockErrorMessageKey` | — |
| `@nuxt-layers/clock/messages` | `clockMessages`, `createClockMessages`, `createLocalisedClockMessages` | `ClockMessages`, `ClockMessageParams` |
| `@nuxt-layers/clock/diagnostics-server` | `clockDiagnosticsRoute`, `readClockDiagnosticSample`, `createClockDiagnosticsHandler`, `CLOCK_DIAGNOSTICS_PERMISSION` (`'clock.diagnostics.read'`), `CLOCK_DIAGNOSTICS_RESOURCE` (`'clock:diagnostics'`) | `ClockDiagnosticPreferences` (= `ClockPreferences`), `ClockDiagnosticSample`, `ClockCaller`, `ClockDiagnosticsPorts`, `ClockRequestEvent` |
| `@nuxt-layers/clock/settings` | `clockSettingDeclarations`, `clockPreferenceDefaults`, `validateClockPreferences`, `validateClockSetting`, `createClockSettingValidator` | `ClockPreferences`, `ClockSettingDeclaration` |
| `@nuxt-layers/clock/tailwind.css`, `/i18n/en-GB.json`, `/settings/declarations.json`, `/help/*` | Static resources | — |
| Nuxt auto-import | `useClock(overrides?, provider?)` for Vue/SSR; `<ClockDiagnostics>` | — |

`ClockError` is the same class from both entry points, so `error instanceof ClockError` holds whichever entry point created the clock (as long as the host resolves one copy of the package). Import it rather than matching on `code` prefixes:

```ts
import { ClockError, useServerClock } from '@nuxt-layers/clock/server'
try { useServerClock().toZone(instant, zone) }
catch (error) { if (error instanceof ClockError && error.code === 'CLOCK_INVALID_TIME_ZONE') { /* ... */ } else throw error }
```

`@nuxt-layers/clock` is solely the Nuxt layer configuration entry. Both helpers expose the same `createClock` operation set and read `runtimeConfig.public.clock`, with optional per-call overrides. No public import exposes private implementation paths. The `/server` entry is server-only. Request-dependent factories `useServerClock` and `useRequiredServerClock`, provenance operations, diagnostic sample and route execution require an active Nitro request; outside it they fail with `CLOCK_UNSUPPORTED_OPERATION`. Portable re-exports retain their core semantics in server runtimes without a request. Declaration imports and handler construction are permitted at startup; neither permits executing the request handler without current authority.

Client/SSR example:

```ts
const clock = useClock({ timeZone: 'Europe/London' })
const date = clock.format(clock.parse('date', '2026-11-05'))
```

Server handler example:

```ts
import { useServerClock } from '@nuxt-layers/clock/server'
const clock = useServerClock()
const issuedAt = clock.now()
```

Inject deterministic time with `createClock(settings?: ClockSettings, { now: () => '2026-11-05T14:30:00.000Z' })` or the optional provider argument on either helper. Provider injection is confined to that instance; no global mutation.

Canonical value types are strings, not JavaScript `Date` objects:

```ts
type Instant = string        // ISO 8601 UTC with Z, exact point in time
type CalendarDate = string   // YYYY-MM-DD, no zone
type ClockTime = string      // HH:mm:ss[.fraction], no zone
type LocalDateTime = string  // YYYY-MM-DDTHH:mm:ss[.fraction], no zone
type ZonedDateTime = string  // ISO offset + [IANA/Zone], e.g. 2026-11-05T14:30:00+00:00[Europe/London]
type TemporalKind = 'instant' | 'date' | 'time' | 'localDateTime' | 'zonedDateTime'
type Value = { kind: TemporalKind; value: string }
type HourCycle = 'h11' | 'h12' | 'h23' | 'h24'
type DisplayCalendar = 'gregory' | 'buddhist' | 'japanese' | 'roc' | 'persian' | 'hebrew' | 'islamic-umalqura'
type DisplayOptions = {
  locale?: string
  timeZone?: string
  hourCycle?: HourCycle               // default h23
  calendar?: DisplayCalendar          // default gregory
  dateStyle?: 'full' | 'long' | 'medium' | 'short'
  timeStyle?: 'full' | 'long' | 'medium' | 'short'
}
type Disambiguation = 'reject' | 'earlier' | 'later' | 'compatible'
type DateUnits = { years?: number; months?: number; weeks?: number; days?: number }
type TimeUnits = { hours?: number; minutes?: number; seconds?: number }
type ArithmeticOptions = { disambiguation?: Disambiguation }
type ClockSettings = { locale?: string; timeZone?: string; hourCycle?: HourCycle; calendar?: DisplayCalendar; firstDayOfWeek?: number }
type ClockPort = { now(): string }
type ReadingSource = 'host-provider' | 'system-clock'
type Reading = { readonly instant: Instant; readonly source: ReadingSource; readonly assurance: 'not-verified' }
type DurationCategory = 'calendar' | 'elapsed'
type Duration = { category: DurationCategory; text: string }   // e.g. { category: 'elapsed', text: 'PT90M' }
type Amount = DateUnits | TimeUnits | Duration
type IntervalKind = 'instant' | 'date' | 'localDateTime'
type Interval = { kind: IntervalKind; start: string; end: string }   // half-open [start, end)
type CalendarFacts = { isoWeekday: number; isoWeekYear: number; isoWeek: number; dayOfYear: number; daysInMonth: number; daysInYear: number; leapYear: boolean }
type PeriodUnit = 'day' | 'week' | 'month' | 'quarter' | 'year'
type CalendarUnit = 'years' | 'months' | 'weeks' | 'days'
type RoundingUnit = 'hour' | 'minute' | 'second' | 'millisecond' | 'microsecond' | 'nanosecond'
type RoundingMode = 'floor' | 'ceil' | 'halfExpand'
type RelativeUnit = 'seconds' | 'minutes' | 'hours' | 'days' | 'weeks' | 'months' | 'years'
type RelativeOptions = { locale?: string; unit?: RelativeUnit; numeric?: 'always' | 'auto'; style?: 'long' | 'short' | 'narrow' }
type DurationStyle = 'long' | 'short' | 'narrow' | 'digital'
type ZoneDescription = { zone: string; offset: string; longName: string; shortName: string; genericName: string; locale: string }
type ElapsedUnit = 'hours' | 'minutes' | 'seconds' | 'milliseconds'
type PatternKind = 'date' | 'time' | 'localDateTime'
type PatternOptions = { century?: number }
type InterchangeFormat =
  | 'rfc3339' | 'numericDate' | 'epochMilliseconds' | 'httpDate'
  | 'rfc5322' | 'iso8601Basic' | 'asn1UtcTime' | 'asn1GeneralizedTime'
type ClockErrorCode =
  | 'CLOCK_INVALID_CONFIG' | 'CLOCK_INVALID_PATTERN' | 'CLOCK_INVALID_INPUT' | 'CLOCK_INVALID_TIME_ZONE'
  | 'CLOCK_AMBIGUOUS_LOCAL_TIME' | 'CLOCK_NONEXISTENT_LOCAL_TIME' | 'CLOCK_INCOMPATIBLE_TYPES' | 'CLOCK_UNSUPPORTED_OPERATION'
  | 'CLOCK_OUT_OF_RANGE' | 'CLOCK_PROVIDER_UNAVAILABLE'
  | 'CLOCK_UNAUTHENTICATED' | 'CLOCK_FORBIDDEN' | 'CLOCK_AUTHORISATION_UNAVAILABLE'
class ClockError extends Error {
  readonly code: ClockErrorCode
  readonly params: Record<string, string | number>
}
```

`useClock`, `useServerClock` and `createClock` take `ClockSettings` overrides and an optional `ClockPort`, and return a frozen object with the operations below.

Public operations, exposed through the same semantic service on client and server:

| Operation | Signature | Behaviour |
|---|---|---|
| Current instant | `now(): Instant` | Reads injected clock or system clock; server readings require independently sufficient assurance for security-sensitive uses |
| Reading | `read(): Reading` | The current instant with its source, `host-provider` when the instance has a provider, otherwise `system-clock`, and the fixed assurance `not-verified`; instances only |
| Calendar date | `today(timeZone?: string): CalendarDate` | Current date in the stated/default zone |
| Strict parsing | `parse(kind: TemporalKind, input: string): Value` | Accepts documented canonical formats only; rejects ambiguity |
| Pattern parsing | `parsePattern(kind: PatternKind, input: string, pattern: string, options?: PatternOptions): Value` | Explicit strict patterns for dates, times and local date-times, including English names and the 12-hour clock |
| Pattern formatting | `formatPattern(value: Value, pattern: string): string` | Deterministic, locale-independent presentation, including intentionally lossy patterns |
| Interchange parsing | `parseInterchange(format: InterchangeFormat, input: string \| number): Value` | Protocol formats to an exact instant |
| Interchange formatting | `formatInterchange(value: Value, format: InterchangeFormat): string \| number` | Instant or zoned value to a protocol format |
| Formatting | `format(value: Value, options?: DisplayOptions): string` | Locale-aware human-readable output, never for persistence; without styles, dates use `medium`, times `medium`, and other kinds a `medium` date with a `short` time |
| Range formatting | `formatRange(a: Value, b: Value, options?: DisplayOptions): string` | Two values of one kind, `a` not after `b`, with shared fields collapsed (`5–7 Nov 2026`); a zoned end is shown in the start's zone |
| Relative formatting | `formatRelative(value: Value, reference: Value, options?: RelativeOptions): string` | `3 days ago`, `in 2 hours`; see *Relative time* |
| Duration formatting | `formatDuration(duration: Duration, options?: { locale?: string; style?: DurationStyle }): string` | `90 minutes`; style `long` by default |
| HTML `datetime` | `htmlDateTime(value: Value \| Duration): string` | The HTML `time` element's attribute value: zoned values without their bracketed zone, other kinds as canonical text, fractions truncated to milliseconds; durations as elapsed text, or calendar weeks and days as days. Negative durations and durations with years or months fail with `CLOCK_UNSUPPORTED_OPERATION` |
| Locale resolution | `resolveLocale(requested?: string, fallback?: string): string` | The locale formatting actually uses; see *Locale resolution* |
| Zone conversion | `toZone(instant: Instant, timeZone: string): ZonedDateTime` | Preserves the instant |
| Local resolution | `resolveLocal(local: LocalDateTime, timeZone: string, disambiguation?: Disambiguation): ZonedDateTime` | Default `reject` on DST gaps/overlaps |
| Conversion to instant | `toInstant(zoned: ZonedDateTime): Instant` | Preserves the instant |
| Arithmetic | `add(value: Value, amount: Amount, options?: ArithmeticOptions): Value` | Kind-specific calendar or elapsed-time arithmetic, described below; a `Duration` amount counts as its category |
| Comparison | `compare(a: Value, b: Value): -1 \| 0 \| 1` | Requires compatible kinds; no implicit time-zone coercion |
| Elapsed difference | `difference(a: Value, b: Value, unit: ElapsedUnit): number` | Elapsed time from `a` to `b` in whole `hours`, `minutes`, `seconds` or `milliseconds`, truncated towards zero; negative when `b` is earlier |
| Midpoint | `midpoint(a: Value, b: Value): Value` | The instant halfway between two instants, to the nanosecond |
| Calendar difference | `calendarDifference(a: Value, b: Value, unit: CalendarUnit): number` | The largest whole number of `unit` that can be added to the earlier date, with month-end clamping, without passing the later date; negative when `b` is before `a`. Dates only |
| Durations | `parseDuration(text)`, `isValidDuration(text)`, `serialiseDuration(d)`, `negateDuration(d)`, `totalDuration(d, unit: ElapsedUnit)`, `compareDurations(a, b)` | See *Durations and intervals* |
| Intervals | `parseInterval(kind, text)`, `isValidInterval(kind, text)`, `serialiseInterval(i)`, `contains(i, value)`, `overlaps(a, b)`, `intersect(a, b): Interval \| null`, `intervalLength(i): Duration \| number` | See *Durations and intervals* |
| Calendar facts | `calendarFacts(date: Value): CalendarFacts` | ISO weekday (Monday = 1), ISO week-year and week (1–53), day of year, days in month and year, leap year |
| Period | `periodOf(value: Value, unit: PeriodUnit, options?: { firstDayOfWeek?: number }): Interval` | The day, week, month, quarter or year containing a date or local date-time, as an interval of that kind. Weeks start on `firstDayOfWeek` (default the instance setting, else Monday) |
| Civil day | `civilDay(date: Value, timeZone: string): Interval` | An instant interval from the day's first instant in the zone to the next day's first instant: actual elapsed length under the named zone rules, including fractional-hour changes; may begin after midnight. For a wholly skipped date, return an empty interval at the first instant of the next existing civil date |
| Rounding | `round(value: Value, unit: RoundingUnit, mode?: RoundingMode): Value` | Times, local date-times and instants (on the UTC time line); default `halfExpand`. A time wraps at midnight |
| Zone description | `describeZone(timeZone: string, at: Instant, locale?: string): ZoneDescription` | Offset as `±HH:MM` (historical sub-minute offsets rounded to the minute), localised long, short and generic names, and the locale used |
| Zone transition | `transition(timeZone: string, at: Instant, direction: 'next' \| 'previous'): Instant \| null` | The next or previous offset change strictly after or before `at`, or `null` when there is none within 0001–9999 |
| Runtime zone hint | `runtimeZoneHint(): string \| null` | The runtime's own zone when it is a valid IANA name, otherwise `null`. A hint only; never applied automatically |
| Validation | `isValid(kind: TemporalKind, input: string): boolean` | Strict validation; no coercion |
| Zone validation | `isValidTimeZone(timeZone: string): boolean` | Whether every zone-taking operation accepts the name; never throws |
| Zone list | `timeZones(): readonly string[]` | Sorted primary IANA zone names plus `UTC`, for pickers; never throws |
| Serialisation | `serialise(value: Value): string` | Returns validated canonical value without localisation |

Functions are pure except `now`, `read`, `today`, `runtimeZoneHint` and `parseInterchange`, which read the clock or runtime (`parseInterchange` only for RFC 850 two-digit years). `/core` also exports `now`, `today` and `parseInterchange` bound to the system clock; use a clock instance to inject time. A date-only value is never silently interpreted as midnight UTC. Arithmetic crossing DST uses calendar semantics for zoned dates and elapsed-time semantics for instants; conversion between kinds must be explicit. Canonical strings accept 0–9 fractional-second digits; parsing preserves supplied precision, while `now()` emits milliseconds by default. Arithmetic results use at most nanosecond precision and must not silently round supplied values. Formatting is presentation-only and may reduce displayed precision.

The duration and interval signatures are:

```ts
parseDuration(text: string): Duration
isValidDuration(text: string): boolean
serialiseDuration(d: Duration): string
negateDuration(d: Duration): Duration
totalDuration(d: Duration, unit: ElapsedUnit): number
compareDurations(a: Duration, b: Duration): -1 | 0 | 1
parseInterval(kind: IntervalKind, text: string): Interval
isValidInterval(kind: IntervalKind, text: string): boolean
serialiseInterval(i: Interval): string
contains(i: Interval, value: Value): boolean
overlaps(a: Interval, b: Interval): boolean
intersect(a: Interval, b: Interval): Interval | null
intervalLength(i: Interval): Duration | number
```

Factories return the frozen instance operation set in the table, with `read` available on instances only. `createClock(settings?: ClockSettings, provider?: ClockPort)` and `createRequiredClock(provider: ClockPort | null | undefined, settings?: ClockSettings)` are portable. `useClock(overrides?: ClockSettings, provider?: ClockPort)`, `useServerClock(overrides?: ClockSettings, provider?: ClockPort)` and `useRequiredServerClock(provider: ClockPort | null | undefined, overrides?: ClockSettings)` use the same operation set. Server-only operations refuse unsupported contexts. The layer provides whatever Nitro request context that detection needs; the host configures nothing.

### Arithmetic rules

- `date`: integer years, months, weeks or days, using calendar arithmetic; no time units.
- `instant`: integer hours, minutes or seconds (elapsed time); no calendar units.
- `time`: integer hours, minutes or seconds; wraps within 24 hours and retains the time kind.
- `localDateTime`: one category per invocation: calendar units **or** elapsed time units, never both; no zone is inferred.
- `zonedDateTime`: calendar units advance local calendar fields preserving the named zone; time units advance the exact instant. For calendar operations that land in a DST gap or overlap, `options.disambiguation` defaults to `reject`.
- Calendar month/year overflow clamps to the last valid day (31 January + one month → 28 or 29 February). Empty, fractional or mixed-category amounts fail with `CLOCK_UNSUPPORTED_OPERATION`.
- Subtraction uses signed integer amounts. Comparisons require the same kind, except two zoned values may compare by their instants.

### Durations and intervals

- A duration is ISO 8601 text of **one category**: calendar (`P1Y2M`, `-P3W`: years, months, weeks, days) or elapsed (`PT36H`, `PT0.5S`: hours, minutes, seconds with up to nine fraction digits). A leading `-` (ISO 8601-2) makes it negative. Mixed durations such as `P1DT2H`, empty durations (`P`, `PT`), fractions on any unit other than seconds, leading zeros (`P01D`), lower case and surrounding spaces fail with `CLOCK_INVALID_INPUT`. Absolute component ceilings are 9,999 years, 119,988 months, 521,722 weeks, 3,652,059 days, 87,649,416 hours, 5,258,964,960 minutes and 315,537,897,600 seconds including any fraction (`PT315537897600S` is accepted and `PT315537897600.000000001S` refused). These are per-component limits, not a promise that adding a combined duration produces an in-range date. A component beyond its ceiling fails with `CLOCK_INVALID_INPUT`.
- Components are kept as written: `PT90M` stays `PT90M`. `negateDuration` flips the sign; `P0D` stays unsigned.
- `totalDuration` gives an elapsed duration in whole `hours`, `minutes`, `seconds` or `milliseconds`, truncated towards zero. `compareDurations` orders two elapsed durations. Calendar durations have no fixed length, so both fail with `CLOCK_INCOMPATIBLE_TYPES` for them.
- An interval is a half-open span `[start, end)` of two values of the same kind (`instant`, `date` or `localDateTime`), written `start/end`. The start must not be after the end; an equal start and end is a valid empty interval. Zoned spans are instant intervals, and times of day cannot form intervals because they wrap at midnight (`CLOCK_UNSUPPORTED_OPERATION`).
- `contains` includes the start and excludes the end. `overlaps` is true when the intervals share any point, so adjacent intervals and empty intervals overlap nothing. `intersect` gives the common span, or `null`. `intervalLength` gives whole days for dates, and an elapsed `Duration` for instants and local date-times.
- Values of a different kind fail with `CLOCK_INCOMPATIBLE_TYPES`.

### Locale resolution and display calendars

- A requested locale must be a valid BCP 47 tag of at most 64 characters, otherwise `CLOCK_INVALID_CONFIG`. It is matched against the runtime's supported locales by removing subtags from the end; if nothing matches, the instance's (or configured) locale is used, and failing that `en-GB`. `resolveLocale` returns the locale formatting actually uses, and `describeZone` reports it.
- Explicit `hourCycle` and `calendar` settings take precedence over a tag's `-u-hc` and `-u-ca` extensions; a numbering-system extension (`-u-nu`) is honoured.
- Display calendars (`displayCalendars`): `gregory` (the default), `buddhist`, `japanese`, `roc`, `persian`, `hebrew` and `islamic-umalqura`. They affect presentation only; parsing, arithmetic, calendar facts and periods always use the ISO calendar. An unsupported calendar in a call fails with `CLOCK_UNSUPPORTED_OPERATION`, and in settings with `CLOCK_INVALID_CONFIG`.

### Relative time

Without a `unit`, instants and zoned values use seconds below a minute, minutes below an hour, hours below a day, and days otherwise. Dates use days below a week, weeks below a calendar month, months below a calendar year, and years otherwise, counted with `calendarDifference`. The magnitude is truncated towards zero. A stated `unit` overrides the choice; dates accept only days, weeks, months and years. `numeric` defaults to `always`; `auto` allows phrases such as `yesterday`. `style` defaults to `long`. Other kinds fail with `CLOCK_UNSUPPORTED_OPERATION`.

### Elapsed differences

- `difference` and `midpoint` measure exact elapsed time, never calendar time: a day across a daylight-saving change is 23 or 25 hours. Count calendar units with `calendarDifference` on dates in a stated zone.
- `difference` takes two `instant` values or two `zonedDateTime` values (measured between their instants, as `compare` does). Other kinds, or mixed kinds, fail with `CLOCK_INCOMPATIBLE_TYPES`; an unknown unit fails with `CLOCK_UNSUPPORTED_OPERATION`. The result is an integer, truncated towards zero (unlike integer epoch encoding, which floors), and is exact and safe across the whole year range in every unit. Nanoseconds are not a unit, because they exceed a safe integer after about 104 days.
- `midpoint` takes two `instant` values in either order and returns an `instant` at full nanosecond precision. When the two instants are an odd number of nanoseconds apart, it returns the earlier of the two middle nanoseconds. Other kinds fail with `CLOCK_INCOMPATIBLE_TYPES`.

### Instance operation set

Every factory returns a frozen object of exactly this shape. The types are those listed above.

```ts
type ClockInstance = Readonly<{
  now(): Instant
  read(): Reading
  today(timeZone?: string): CalendarDate
  parse(kind: TemporalKind, input: string): Value
  isValid(kind: TemporalKind, input: string): boolean
  serialise(value: Value): string
  parsePattern(kind: PatternKind, input: string, pattern: string, options?: PatternOptions): Value
  formatPattern(value: Value, pattern: string): string
  parseInterchange(format: InterchangeFormat, input: string | number): Value
  formatInterchange(value: Value, format: InterchangeFormat): string | number
  format(value: Value, options?: DisplayOptions): string
  formatRange(a: Value, b: Value, options?: DisplayOptions): string
  formatRelative(value: Value, reference: Value, options?: RelativeOptions): string
  formatDuration(duration: Duration, options?: { locale?: string; style?: DurationStyle }): string
  htmlDateTime(value: Value | Duration): string
  resolveLocale(requested?: string): string
  isValidTimeZone(timeZone: string): boolean
  timeZones(): readonly string[]
  toZone(value: Instant, timeZone: string): ZonedDateTime
  toInstant(value: ZonedDateTime): Instant
  resolveLocal(local: LocalDateTime, timeZone: string, disambiguation?: Disambiguation): ZonedDateTime
  describeZone(timeZone: string, at: Instant, locale?: string): ZoneDescription
  transition(timeZone: string, at: Instant, direction: 'next' | 'previous'): Instant | null
  runtimeZoneHint(): string | null
  add(value: Value, amount: Amount, options?: ArithmeticOptions): Value
  compare(a: Value, b: Value): -1 | 0 | 1
  difference(a: Value, b: Value, unit: ElapsedUnit): number
  midpoint(a: Value, b: Value): Value
  calendarDifference(a: Value, b: Value, unit: CalendarUnit): number
  parseDuration(text: string): Duration
  isValidDuration(text: string): boolean
  serialiseDuration(d: Duration): string
  negateDuration(d: Duration): Duration
  totalDuration(d: Duration, unit: ElapsedUnit): number
  compareDurations(a: Duration, b: Duration): -1 | 0 | 1
  parseInterval(kind: IntervalKind, text: string): Interval
  isValidInterval(kind: IntervalKind, text: string): boolean
  serialiseInterval(i: Interval): string
  contains(i: Interval, value: Value): boolean
  overlaps(a: Interval, b: Interval): boolean
  intersect(a: Interval, b: Interval): Interval | null
  intervalLength(i: Interval): Duration | number
  calendarFacts(date: Value): CalendarFacts
  periodOf(value: Value, unit: PeriodUnit, options?: { firstDayOfWeek?: number }): Interval
  civilDay(date: Value, timeZone: string): Interval
  round(value: Value, unit: RoundingUnit, mode?: RoundingMode): Value
}>
```

`/core` exports each of these operations except `read` as a function with the same parameters, and also `resolveLocale(requested?: string, fallback?: string): string`. `ClockDiagnosticSample` and the other diagnostics types are listed under *Diagnostics route*.

**Presentation zone.** An instance presents instants and zoned values in `options.timeZone`, otherwise in its `timeZone` setting (default `UTC`); a zoned value is therefore converted to that zone. The `/core` functions `format` and `formatRange` use `options.timeZone`, otherwise a zoned value's own zone, otherwise `UTC`. `formatRange` presents both ends in the start's presentation zone.

**Calls, state and concurrency.** All operations are synchronous, return new values and change nothing, so they are safe to repeat and to call concurrently. There is no idempotency key, retry, timeout or cancellation to manage. Clock publishes no events or messages, subscribes to none and schedules no work.

### Deadlines across daylight saving

For a deadline defined by calendar days, weeks or months, add calendar units to a `zonedDateTime` in the rule's zone with the domain owner's disambiguation policy, then convert back to an instant. The following example assumes that policy permits `compatible`.

```ts
const due = clock.toInstant(clock.add(
  { kind: 'zonedDateTime', value: clock.toZone(start, 'Europe/London') },
  { days: 7 },                           // or { months: 1 }
  { disambiguation: 'compatible' },
).value)
// 10:00 BST on 20 October + 7 days → 10:00 GMT on 27 October (2026-10-27T10:00:00Z), not 09:00
```

- **Calendar days, not 24-hour blocks.** `instant` plus `hours: N * 24` is elapsed time; use it only when the rule really is a number of hours.
- **The caller states the zone.** It is the jurisdiction the rule is read in (the controller's or the person's), resolved by the host; do not rely on the configured default `timeZone`, which is a presentation setting. `UTC` is acceptable only where the rule is defined in UTC.
- **Explicit policy.** Where the domain rule permits `compatible`, `compatible` moves a nonexistent local time forward by the gap and picks the earlier of two repeated times.
- **End of a local day:** take `today(zone)` (or the start's local date), `add` calendar days to the `date`, and `resolveLocal` midnight of the following date with `compatible`; the deadline is strictly before that instant.
- **Display:** a stored deadline is an instant. Show it in the zone the rule was computed in, and name that zone when another reader could see a different date (see *Headless surface*).

### Parsing and zones

- ISO calendar dates use the proleptic Gregorian calendar, with four-digit years from `0001` to `9999`. Leap seconds (`:60`) are rejected.
- An instant always has an explicit `Z`; a zoned value must contain both a numeric offset and bracketed IANA identifier, and its offset must be valid for that zone at the represented instant.
- An unrecognised disambiguation option fails with `CLOCK_INVALID_CONFIG` (including in zoned calendar arithmetic).
- `compatible` follows Temporal-style resolution: choose the earlier offset for an overlap, or advance by the size of the gap for a nonexistent local time. `earlier`/`later` explicitly choose the corresponding possible instant or gap-side adjustment.
- Zone rules come from the runtime's IANA time-zone data, which must be release 2024b or later. Every supported runtime meets this; Server and browsers must agree on the rules they use. A zone name is kept exactly as given, so a link such as `Europe/Kiev` is not rewritten to `Europe/Kyiv`. Rules published after a runtime's data release apply only once that runtime is updated.
- A zone name is valid when the runtime's IANA data knows it **and** it is spelt exactly as given, letter case included: `Europe/London` is valid, `europe/london` is not. `UTC`, `Etc/*` zones such as `Etc/GMT+5`, and links such as `Europe/Kiev` are valid. Offsets such as `+01:00`, `Z`, the empty string and non-strings are never zones. `isValidTimeZone` answers by exactly this rule, and every operation that takes a zone fails with `CLOCK_INVALID_TIME_ZONE` on a name it rejects.
- `timeZones()` lists IANA's primary `Area/Location` zones, sorted, plus `UTC`, from a fixed list generated from tzdata that Clock ships, not from the engine's own list, because engines spell renamed zones differently (V8 lists `Europe/Kiev`, Firefox and WebKit `Europe/Kyiv`). Links, `Etc/*` and legacy names such as `EST` are not listed, though `isValidTimeZone` accepts them. A listed zone the runtime does not know is left out, so every name returned works with every operation; every supported browser returns exactly the server's list. The array is frozen and the same on every call.
- Validating untrusted input: call `isValidTimeZone`; do not keep your own list or call `Intl` yourself. A schema library that cannot import Clock should check only the shape (a non-empty string) and leave the zone check to `isValidTimeZone` on the server and in the browser.
- `describeZone`, `transition` and `civilDay` use the same IANA data and exact zone names as every other zone operation.
- Precision: values keep up to nine fractional-second digits through parsing, zone conversion, arithmetic, DST resolution and `numericDate`; two values one nanosecond apart compare as different. The default system clock reads milliseconds.

### Explicit pattern API

Alongside `parse(kind, input)` and `format(value, options?)`, every clock instance and the `/core` entry provide:

```ts
// PatternKind and PatternOptions are listed with the other types below
formatPattern(value: Value, pattern: string): string
parsePattern(kind: PatternKind, input: string, pattern: string, options?: PatternOptions): Value
```

Pattern parsing and formatting share one token grammar:

| Token | Writes | Reads |
|---|---|---|
| `yyyy` | Four-digit year | Exactly four digits |
| `yy` | Last two digits of the year | Two digits; requires an explicit `century`, such as `2000` |
| `MM`, `dd`, `HH`, `mm`, `ss` | Month, day, 24-hour hour, minute, second, two digits | Exactly two digits |
| `M`, `d`, `H` | Month, day or 24-hour hour without padding: `5/1/2026` | One or two digits |
| `MMM`, `MMMM` | English month name, abbreviated (`Nov`) or full (`November`) | The same name in any letter case; no other length |
| `EEE`, `EEEE` | English weekday name, abbreviated (`Sun`) or full (`Sunday`) | The same name in any letter case; must agree with the date |
| `hh`, `h` | 12-hour hour, `01`–`12` or `1`–`12`; requires `a` | Two digits, or one or two digits; `1`–`12` only |
| `a` | `am` or `pm`, lower-case | Either, in any letter case; `12 am` is midnight and `12 pm` noon |
| `S`, `SS`, `SSS` | One, two or three fractional-second digits | Exactly that many digits |

Rules:

- Separators `/`, `-`, `:`, `.`, `,`, spaces and `T` are literal and case-sensitive. Any other alphabetic text must be single-quoted, with `''` for a quote; quoted text is case-sensitive too.
- A field may appear once. `HH` with `hh`, `h` or `hh` without `a`, and `a` without `h` or `hh` are contradictory.
- An unpadded token (`M`, `d`, `H`, `h`) may not sit directly next to another numeric token, as in `dMyyyy`, because the digits could not be split unambiguously.
- `date` requires year, month and day and allows a weekday; `time` requires hour and minute and allows seconds, fractions and `a`; `localDateTime` requires both. Seconds are optional: a pattern without them reads as zero seconds (`h:mm a` reads `5:30 pm` as `17:30:00`) and writes without them, dropping any seconds as presentation only. Fractions require seconds.
- Names are English, because a pattern is a fixed, locale-independent format; localised names are output only, through `format`.
- No automatic pattern detection, trimming, rollover or inferred zones, and no missing-field defaults other than zero seconds. `yy` never uses a sliding or current-year pivot.

A valid pattern with non-matching or impossible input fails with `CLOCK_INVALID_INPUT`; malformed or incompatible patterns and unsupported pattern kinds fail with `CLOCK_INVALID_PATTERN`; a missing or invalid century and other invalid options fail with `CLOCK_INVALID_CONFIG`. These codes are part of the public `ClockErrorCode`. Patterns omitting significant fields or truncating fractional precision are presentation-only and are not guaranteed to round-trip; complete lossless patterns, including those with names, unpadded fields and the 12-hour clock, round-trip through the canonical value. `instant` and `zonedDateTime` are not pattern kinds: use the interchange formats below for protocol dates, or canonical parsing and zone conversion.

Limits: `options` may contain only `century`, a multiple of 100 from `0` to `9900`, otherwise `CLOCK_INVALID_CONFIG`; a pattern is at most 128 characters (`CLOCK_INVALID_PATTERN`); parsed input is at most 256 characters (`CLOCK_INVALID_INPUT`).

### Interchange formats

Protocols exchange instants in fixed machine formats that Clock's canonical strings do not cover. Two operations, separate from `parse` and `format`, keep canonical parsing strict. Both are on every clock instance and the `/core` entry:

```ts
type InterchangeFormat =
  | 'rfc3339' | 'numericDate' | 'epochMilliseconds' | 'httpDate'
  | 'rfc5322' | 'iso8601Basic' | 'asn1UtcTime' | 'asn1GeneralizedTime'
parseInterchange(format: InterchangeFormat, input: string | number): Value   // always kind 'instant'
formatInterchange(value: Value, format: InterchangeFormat): string | number  // from 'instant' or 'zonedDateTime'
```

| Format | Standard | Used by | Reads | Writes |
|---|---|---|---|---|
| `rfc3339` | RFC 3339 | SAML `IssueInstant` and `NotOnOrAfter`, SCIM `meta`, OAuth/OIDC JSON bodies, most APIs | `Z` or a numeric offset, 0–9 fractional digits | `Z`; a zoned value keeps its offset |
| `numericDate` | RFC 7519 §2 | JWT and OIDC `exp`, `iat`, `nbf`, `auth_time`; OAuth introspection | Seconds since the epoch, integer or decimal, as a number or string | Integer seconds, truncated |
| `epochMilliseconds` | ECMAScript time value | JavaScript, WebAuthn and many JSON APIs | Integer milliseconds | Integer milliseconds |
| `httpDate` | RFC 9110 §5.6.7 | `Expires`, `Last-Modified`, `Retry-After`, cookie `Expires` | IMF-fixdate, and the obsolete RFC 850 and asctime forms that RFC 9110 requires recipients to accept | IMF-fixdate |
| `rfc5322` | RFC 5322 §3.3 | Email `Date` headers on notifications | Optional day name and seconds; numeric zone, or `UT`, `GMT` and the US zones of §4.3 | `Sun, 08 Nov 2026 17:00:00 +0000` |
| `iso8601Basic` | ISO 8601 basic format | AWS SigV4 `X-Amz-Date`, iCalendar UTC times | `YYYYMMDDTHHMMSSZ` | The same |
| `asn1UtcTime` | RFC 5280 §4.1.2.5.1 | X.509 certificate validity before 2050 (mTLS, SAML signing) | `YYMMDDHHMMSSZ`, years `50`–`99` as 19xx and `00`–`49` as 20xx, fixed by the standard | The same, for 1950–2049 only |
| `asn1GeneralizedTime` | RFC 5280 §4.1.2.5.2 | X.509 validity from 2050 | `YYYYMMDDHHMMSSZ`, no fractional seconds | The same |

Rules: every format resolves to an exact instant, so input without an offset or zone is rejected; names of days, months and zones are English as the standards define them, never localised; output is the strictest form the standard defines; RFC 3339 retains supported fractional precision. NumericDate and epoch milliseconds round towards the past (floor on the UTC timeline), including negative epoch values: 1969-12-31T23:59:59.999999999Z encodes as -1 second and -1 millisecond. HTTP-date, RFC 5322, ISO basic and both ASN.1 formats omit fractions, also rounding towards the past. This is representation precision reduction, not a rule for deadline validity. No precision reduction is implicit in canonical parsing. Input that does not match fails with `CLOCK_INVALID_INPUT`, an unknown format with `CLOCK_UNSUPPORTED_OPERATION`, and an instant outside a format's range (such as `asn1UtcTime` after 2049) with `CLOCK_INVALID_INPUT`. Where a format names the weekday, it must agree with the date. Every format shares canonical parsing's year range (`0001`–`9999`) and rejects leap seconds. `rfc3339` also accepts lower-case `t` and `z`, and treats `-00:00` as UTC. `numericDate` accepts at most 16 integer and 9 fractional digits; `epochMilliseconds` accepts integers only, and as numbers only safe integers; neither accepts exponent notation such as `1e9`. The asctime form of `httpDate` pads single-digit days with a space (`Nov  6`). Protocol text is bounded to 256 characters before format-specific validation. RFC 850 two-digit years follow RFC 9110: a year more than 50 years after the clock's current year belongs to the previous century, so an injected `now()` makes this deterministic. Durations such as OAuth `expires_in` remain integer seconds added with `add`.

### Rule provenance

The Node server entry also exports:

```ts
serverTimeRuleProvenance(): {
  readonly runtime: 'node'
  readonly nodeVersion: string
  readonly v8Version: string
  readonly icuVersion: string | null
  readonly tzdbVersion: string | null
  readonly evidence: 'runtime-reported'
}
resolveServerLocalWithProvenance(local: LocalDateTime, timeZone: string, disambiguation?: Disambiguation): {
  readonly localDateTime: LocalDateTime
  readonly timeZone: string
  readonly disambiguation: Disambiguation
  readonly zonedDateTime: ZonedDateTime
  readonly instant: Instant
  readonly rules: ReturnType<typeof serverTimeRuleProvenance>
}
```

The second function delegates to the established strict resolution and conversion operations and retains the original local intent, zone, resolution policy and resulting instant. The default policy is `reject`; existing ambiguity/gap errors are unchanged. Metadata comes from Node's actual runtime-reported versions; unknown ICU or tzdb versions are explicitly null. This is not independently verified rules-data identity, a historical tzdb archive, a guarantee of replay across runtime versions or browser provenance. Evidence owners retain this record and their own policy revision when needed. No persistence is added.

### Diagnostics route

| Method and path | Permission | Request | Responses |
|---|---|---|---|
| `GET /api/clock/diagnostics` (and `HEAD`, without a body) | `clock.diagnostics.read` on resource `clock:diagnostics` | No query or body is read. Preferences come only from `resolvePreferences`. | `200`: the diagnostic sample. <br>`401` `CLOCK_UNAUTHENTICATED`: no caller, or a caller with a null `subjectId`. <br>`403` `CLOCK_FORBIDDEN`: the decision is not `allowed: true`. <br>`503` `CLOCK_AUTHORISATION_UNAVAILABLE`: a caller or decision port failed. <br>`503` `CLOCK_PROVIDER_UNAVAILABLE`: the provider failed. <br>`405` `CLOCK_UNSUPPORTED_OPERATION` with `Allow: GET, HEAD`: any other method. <br>`500` `unclassified`: any other fault, including invalid host-resolved preferences. |

Every response carries `Cache-Control: no-store`. The route resolves the caller first and decides second, and never decides for an unauthenticated caller. Any absent, failed or negative result fails closed, and no response other than `200` contains sample data. Error bodies are Error Normalisation's default safe public projection; raw messages and parameters never appear. The request is safe and idempotent, so a client may retry a `503` after a pause. The route sets no rate limit; the host's request limits apply. `createClockDiagnosticsHandler(ports)` from `@nuxt-layers/clock/diagnostics-server` is the structural binding and returns a web `Response`; it must not be used to circumvent the reusable protected boundary.

The method is checked first, so another method receives `405` without any port call. A caller is unauthenticated (`401`) when it is missing, or when `subjectId` or `assurance` is blank or not a string, or `tenantId` is neither `null` nor a non-blank string. A ports object that has a `provider` property whose value is absent or has no callable `now` yields `503`; omit the property to use the system clock. `preferenceSource` is `host-resolved` whenever the resolver returns an object, even an empty one.

The `200` body is a `ClockDiagnosticSample`. Every error body, whatever the status, is the same generic projection and carries no Clock code, so clients and substitutes distinguish failures by status:

```json
{ "schemaVersion": 1, "code": "unclassified", "category": "unclassified", "messageKey": "error.unclassified", "retry": "unknown" }
```

A route enabled without usable ports fails composition: the Nuxt module stops the build with an error whose message begins `CLOCK_INVALID_CONFIG`, and `createClockDiagnosticsHandler` throws `ClockError` with that code.

### Protected composition boundary

Clock builds two things, both exported from `/diagnostics-server` and `/server`.

**Route declaration.** `clockDiagnosticsRoute`, frozen at every level, is exactly:

```ts
{
  path: '/api/clock/diagnostics',
  methods: ['GET', 'HEAD'],
  permission: 'clock.diagnostics.read',
  resource: 'clock:diagnostics',
  response: 'ClockDiagnosticSample',
  errorProjection: 'default-safe',
  cacheControl: 'no-store',
  statuses: [200, 401, 403, 405, 500, 503],
}
```

**Structural binding.** `createClockDiagnosticsHandler(ports)` binds the ADR-0012 caller and decision ports once and invokes a private sample handler only with request authority created by that binding. The private handler verifies permission, resource and positive authority without calling IAM. That authority cannot be constructed or supplied through the public API, and it is never reused for another request.

The reusable platform boundary, which establishes current verified authority (including expiry) for the exact request, permission and resource, is a composition deliverable and not part of Clock. The structural binding serves isolated development and is not evidence of protected composition. Clock performs no credential lifetime checks and no IAM calls, and assumes no unpublished provider API.

### Errors

**Error contract:** failed operations throw `ClockError` with stable `code` and serialisable `params` fields; `isValid()` returns a boolean. Provider exceptions, missing provider values and invalid provider instants map to `CLOCK_PROVIDER_UNAVAILABLE`, distinct from invalid caller input; the error establishes only that no reading was obtained. Invalid settings, including a zone setting, map to `CLOCK_INVALID_CONFIG`; an invalid zone name passed to an operation maps to `CLOCK_INVALID_TIME_ZONE`. A computed result outside years 0001–9999 (from conversion, arithmetic, rounding, periods or civil days) fails with `CLOCK_OUT_OF_RANGE`; supplied values outside the range are `CLOCK_INVALID_INPUT`. Raw implementation exceptions do not cross the public API.

**Error codes:** `CLOCK_INVALID_CONFIG`, `CLOCK_INVALID_PATTERN`, `CLOCK_INVALID_INPUT`, `CLOCK_INVALID_TIME_ZONE`, `CLOCK_AMBIGUOUS_LOCAL_TIME`, `CLOCK_NONEXISTENT_LOCAL_TIME`, `CLOCK_INCOMPATIBLE_TYPES`, `CLOCK_UNSUPPORTED_OPERATION`, `CLOCK_OUT_OF_RANGE`, `CLOCK_PROVIDER_UNAVAILABLE`, and, from the diagnostics route only, `CLOCK_UNAUTHENTICATED`, `CLOCK_FORBIDDEN` and `CLOCK_AUTHORISATION_UNAVAILABLE`.

`ClockError.message` equals its `code`. `params` is a serialisable object that may be empty; no parameter name is guaranteed.

| Operation condition | Code |
|---|---|
| Unknown `kind`, non-string or non-canonical text given to `parse`, or to an operation taking a `Value` | `CLOCK_INVALID_INPUT` (`isValid` returns `false`) |
| `compare`, `difference`, `midpoint`, `formatRange`, `formatRelative`, `contains`, `overlaps` or `intersect` given unlike kinds | `CLOCK_INCOMPATIBLE_TYPES` |
| `calendarDifference`, `calendarFacts` or `civilDay` given a non-date; `periodOf` given neither date nor local date-time; `round` given a date or zoned value | `CLOCK_INCOMPATIBLE_TYPES` |
| `formatInterchange` given neither instant nor zoned value | `CLOCK_INCOMPATIBLE_TYPES` |
| `formatRange` with its first value after its second | `CLOCK_INVALID_INPUT` |
| Unknown unit, rounding mode, direction, interval kind, interchange format or display calendar given to a call | `CLOCK_UNSUPPORTED_OPERATION` |
| Unknown hour cycle, date or time style, relative numeric or style, duration style, or `firstDayOfWeek` outside 1–7 | `CLOCK_INVALID_CONFIG` |
| Unsupported pattern kind or malformed pattern | `CLOCK_INVALID_PATTERN` |

### Limits and performance

| Limit | Value | When exceeded |
|---|---|---|
| Canonical, patterned, protocol, duration and interval text | 256 characters, checked before parsing | `CLOCK_INVALID_INPUT` |
| Pattern | 128 characters | `CLOCK_INVALID_PATTERN` |
| Zone name; locale tag | 64 characters each | Passed to an operation: `CLOCK_INVALID_TIME_ZONE`; `CLOCK_INVALID_CONFIG`. As a setting: `CLOCK_INVALID_CONFIG` |
| Supplied value or duration component | Years 0001–9999; per-component ceilings in Durations and intervals | `CLOCK_INVALID_INPUT` |
| Computed result | Years 0001–9999 | `CLOCK_OUT_OF_RANGE` |
| Locale formatter cache | 256 entries per runtime, least recently used evicted | Evicted entries are rebuilt; results are unchanged |

The formatter cache and the fixed zone list are the only caches. Cache keys hold only locales and options, never values or viewers, so sharing them across requests and tenants discloses nothing. All work is synchronous. Targets on the CI reference runner, after warm-up: any operation on maximum-length input within 1 ms at the 99th percentile; 100,000 mixed parse, format and convert operations within 5 s on one thread; the zone list within 50 ms on first use; the diagnostics route at most 100 ms in Clock, excluding host ports.

### Error normalisation

The optional `@nuxt-layers/clock/errors` entry exports
`normaliseClockFailure(raw, context?, disclosure?, source?)` using Clock's
versioned, source-owned Error Normalisation catalogue (source `clock`, revision
`2`), and `clockErrorMessageKey(code)`, which returns the interface message key
for a Clock error code or `undefined` for any other value. Callers explicitly
authorise disclosure; raw messages and parameters are never projected.
A failed provider is recognised from the `ClockError` itself
(`CLOCK_PROVIDER_UNAVAILABLE`). The optional fourth argument
`source: 'provider-unavailable'` remains supported for a caller that knows a
provider operation failed outside Clock. The classification is advisory and
never creates a qualified reading or authorises fallback/retry. The diagnostics
component uses this adapter for its real operation failures. An unknown
exception remains unclassified.

| Code | Category | Retry | Severity |
|---|---|---|---|
| `CLOCK_INVALID_CONFIG`, `CLOCK_INVALID_PATTERN`, `CLOCK_INVALID_INPUT`, `CLOCK_INVALID_TIME_ZONE`, `CLOCK_NONEXISTENT_LOCAL_TIME`, `CLOCK_INCOMPATIBLE_TYPES`, `CLOCK_UNSUPPORTED_OPERATION`, `CLOCK_OUT_OF_RANGE` | `invalid` | `no` | warning |
| `CLOCK_AMBIGUOUS_LOCAL_TIME` | `conflict` | `no` | warning |
| `CLOCK_FORBIDDEN` | `forbidden` | `no` | warning |
| `CLOCK_UNAUTHENTICATED` | `unauthenticated` | `conditional` | error |
| `CLOCK_PROVIDER_UNAVAILABLE`, `CLOCK_AUTHORISATION_UNAVAILABLE` | `unavailable` | `conditional` | error |

Message keys are `clock.error.` followed by the code without its `CLOCK_` prefix, in kebab case: `CLOCK_INVALID_TIME_ZONE` → `clock.error.invalid-time-zone`. `clock.error.unknown` covers unclassified faults.

The adapter signature uses the canonical provider types, not copied definitions:

```ts
import type { Context, Disclosure, Result } from '@nuxt-layers/error-normalisation'
normaliseClockFailure(raw: unknown, context?: Context, disclosure?: Disclosure, source?: 'provider-unavailable'): Result
clockErrorMessageKey(code: unknown): string | undefined
```

The `/errors` entry exports `clockErrorCatalogue: Catalogue`, an immutable schema-1 source catalogue (including its definitions array and entries). Unknown exceptions stay unclassified. The legacy explicit provider-failure source argument is only for a caller with independently established provider failure; it must never be derived from untrusted text.

With no disclosure argument the `public` projection is the generic one shown under *Diagnostics route*. `{ publicCode: true }` projects the Clock code, category, message key and retry.

### Help and interface messages

Clock owns its interface wording and help; it publishes no wording in errors or results, only codes and message keys.

| Resource | Source | Export | Contents |
|---|---|---|---|
| Interface messages | `i18n/en-GB.json` | `@nuxt-layers/clock/i18n/en-GB.json` | Flat map of every `clock.error.*` and `clock.diagnostics.*` key to `en-GB` text. Parameters are named `{name}` placeholders. |
| Message resolution | — | `@nuxt-layers/clock/messages` | `clockMessages` (the frozen `en-GB` catalogue) and `createClockMessages(overrides?)`, returning `(key, params?) => string`. Overrides apply after the source defaults, only for `clock.*` keys with string values; a missing key renders as the key itself so a gap is visible. |
| Setting declarations | `settings/declarations.json` | `@nuxt-layers/clock/settings/declarations.json`, and `@nuxt-layers/clock/settings` | Clock's declared settings for Configuration (see *Settings*). |
| Native help | `help/<locale>/<topic>.md` | `@nuxt-layers/clock/help/*` | One Markdown topic per context: `clock.diagnostics`, `clock.diagnostics.overview`, `.preferences`, `.assurance`, `.facilities`. Front matter gives `topic`, `contexts`, `audience`, `access: protected`, `locale` and `contract`. |

`package.json` declares the messages, help and setting declarations, and Clock's one permission, under `resources` (type, namespace `clock`, schema version, release, location, locales and access) for the host's resource composition. Messages are public; help is for the diagnostic workspace's authorised audience, so deliver it only behind the host's authorisation. The initial locale is `en-GB`. To add a language, the host passes its translated `clock.*` keys through the component's `messages` prop or its own i18n integration; untranslated keys fall back to `en-GB`. Each workspace section carries a `data-help-context` attribute with its context identifier, so the host's help presentation can offer the matching topic. Neither resource set requires Help or an i18n module.

`createLocalisedClockMessages(locale, catalogues?, overrides?)` from `/messages` resolves each key from the requested locale, then its language, then `en-GB`, then returns the key. A value that is not a string, or a key outside `clock.*`, is ignored at every level, so the next level applies. Catalogues are keyed by canonical locale tags and contain message maps; explicit overrides take precedence. It returns the same resolver as `createClockMessages`.

## Permissions

Clock declares one permission and makes no access decision of its own:

| Permission | Resource | Grants | Risk and effect |
|---|---|---|---|
| `clock.diagnostics.read` | `clock:diagnostics` | Reading the diagnostic sample through the route, and therefore using the diagnostics workspace | Low. Read-only; discloses server time, runtime and rule versions and the viewer's own effective preferences |

The host's Authorisation decides it for the caller's active tenant and assignments; Clock does not restrict which roles may hold it, and no step-up is needed because the route changes nothing. Every other operation needs no Clock permission: callers authenticate and authorise their own use, choose and protect the provider, and treat temporal input as untrusted. The server, not client time, must make access, expiry and deadline enforcement decisions.

## Screens

No pages, standalone visual clock or date picker are provided. The optional artefact-owned `ClockDiagnostics` component is documented below. Its states are observed, stale, unavailable, checking and no access; it previews locale, zone (with its description and next transition), hour cycle, first day of week, display calendar and patterns, and demonstrates durations, intervals, periods and civil days; its wording comes from Clock's message catalogue and its help from `help/`. Visible labels, control names and state texts are the `en-GB` values of the `clock.diagnostics.*` keys. Each failure shows its localised message and, as separate text, its Clock error code. A stale reading is shown marked as stale and is not presented in a current `<time datetime>` element. Headless consumers need no theme dependency.

The approved workspace refreshes every five seconds while visible and on demand; no sampling continues after removal. Reset or removal discards local previews and simulations. Invalid inputs show inline localised guidance and preserve the previous valid preview. Sample state changes are announced to assistive technology, with keyboard operation, container responsiveness and light/dark support to WCAG 2.2 AA. Host navigation is visible only to authorised viewers. These are acceptance requirements.

### Embedding the diagnostics workspace

The Nuxt layer remains headless by default. A host may explicitly mount its auto-imported `<ClockDiagnostics />` component in an authorised developer/diagnostic page. It reads `GET /api/clock/diagnostics` by default; the optional `endpoint` prop names another host route. The optional `messages` prop takes the host's translations or overrides for `clock.*` message keys (see *Help and interface messages*); without it the workspace uses Clock's `en-GB` catalogue. Clock registers no navigation, preference storage or operational synchronisation controls, and no route unless the host enables the diagnostics route.

The host resolves effective preferences through Configuration and Profile and supplies verified authority through the reusable protected composition boundary. User-facing routes, including alternative endpoints, use Clock's source-owned declaration and handler with the same permission and no-store policy. The internal sample operation is not a public user-facing endpoint; hosts must not recreate diagnostic authorisation or expose the sample directly without the reusable protected boundary. An explicitly supplied absent, non-callable or failing diagnostic provider raises `CLOCK_PROVIDER_UNAVAILABLE` (HTTP 503), never substituted. Required factory creation without a callable provider instead raises `CLOCK_INVALID_CONFIG`. Without a provider, the sample's source is `system-clock`, not verified. When the caller lacks access the workspace shows a no-access state and clears any server values. The component refreshes server data after hydration, shows browser comparison separately, and keeps preview changes and failure simulations local. It does not certify source quality or edit Configuration. The host controls access and selects the effective appearance through Theme Manager. To render the optional diagnostics, compose `@nuxt-layers/theme-manager` and `@nuxt-layers/ui` (optional peer, development package compatibility 0.1.0) and register Clock’s sources with `@import '@nuxt-layers/clock/tailwind.css';` and `@import '@nuxt-layers/ui/tailwind.css';` in the host’s Tailwind entry using the public Theme Manager vocabulary. The diagnostic workspace uses container-responsive shared UI surfaces, actions and passive status indicators. Ordinary, stale and unavailable samples are explicitly distinguished; stale samples are not displayed as current readings. Host-owned infrastructure evidence remains separate and privileged where applicable. Clock declares no runtime Theme Manager dependency and its headless API remains independent. The owning Clock component uses semantic utilities for colour, typography, spacing, radius, borders, focus and responsive layout; no private theme variables or mode-specific styles.

| Component surface | Name | Contract |
|---|---|---|
| Property | `endpoint?: string` | Route to read; default `/api/clock/diagnostics`. Read once, when the component is created |
| Property | `messages?: Readonly<Record<string, string>>` | Overrides for `clock.*` keys |
| Slot | `toolbar` | Host content above the workspace, without slot properties. Shown in every state, including no access, so put nothing restricted in it |
| Slot | `infrastructure-assurance` | Host evidence panel in the assurance section, without slot properties; a "no host panel" message shows when unused. Not rendered in the no-access state. The host authorises its content |
| Events | None | |

The route's sample states are `checking`, `observed`, `stale`, `unavailable` and `no access`, as above. Class names, markup, internal composables and element identifiers are private, apart from the `data-help-context` values.

## Headless surface

A consuming screen must provide accessible labels for presented times, mark machine-readable times with `<time datetime>` using `htmlDateTime`, identify time zones when omission could mislead, and handle localisation and DST ambiguity. SSR must use an explicit stable locale/time zone; browser preference changes may be applied after hydration or passed through host-controlled SSR context. Do not treat formatted strings as stored values.

## You will hit this

- **Input is strict:** no guesswork for `05/11/26`, missing offsets or free-text dates. Other formats are read only through an explicit pattern (`parsePattern`) or a named protocol format (`parseInterchange`).
- **Zone identifiers:** IANA names such as `Europe/London`; never infer a zone from a UTC offset.
- **DST:** `resolveLocal` rejects overlaps/gaps by default; callers select a documented policy.
- **Clock trust:** browser/device time is adjustable; authoritative timestamps require a trusted server.
- **Persistence:** consumers store canonical values and preserve zone information when the domain requires it; this layer reads/writes representations but does not write to databases, cookies or local storage.
- **Testing:** inject a fixed `now()` port; no network clock synchronisation or background timers.
- **Development consumption:** the package is private and unpublished; consumers follow the accepted `master` and refresh resolution after provider changes.
- **Two presentation zones:** an instance converts a zoned value to its own zone; `/core` `format` keeps the value's zone.
- **Generic route errors:** read the HTTP status, not the body, to tell diagnostics failures apart.
- **Configuration keys differ:** governed settings use hyphenated keys (see *Settings*).

## Dependency and composition reconciliation

| Provider or owner | Public boundary and conditional behaviour |
|---|---|
| Error Normalisation | Schema-1 catalogue, `normaliseError` and public projection; required for error adapter and HTTP errors only; pure operations remain independent. |
| Configuration | Optional, host-mediated: the host registers the keys under *Settings* with Clock's validators, resolves effective values and passes them to Clock. Clock never queries Configuration and Configuration never imports Clock. If it is unavailable, pass the values already held or Clock's defaults. |
| Profile | Host resolves viewer locale and zone through Profile's authorised contract. No direct dependency or cross-viewer access. Missing preferences fall through. |
| Authentication / Authorisation | Current verified caller and resource decision through protected composition. Required only for diagnostics. The source-owned route declaration and binding use the published ADR-0012 structural ports. No direct Clock-to-IAM imports. |
| UI / Theme Manager | Component library and effective theme for optional diagnostics only. Headless operations continue if absent; do not render diagnostics without both. |
| Infrastructure / Observability | Host obtains fresh read-only `utc-assurance` evidence and supplies the synchronous ClockPort; the domain owner enforces trust policy. Without assurance for the environment there is no authoritative mode. Neither is a Clock service import. |
| Help / Localisation / Logging / Audit | Source-owned resource contributions and caller-owned safe error/evidence delivery. No runtime service dependency, implicit telemetry or audit write. |

Every relationship runs one way: consumers call Clock, and Clock calls only Error Normalisation and the ports a host passes to it. No provider listed here needs Clock to be imported into its own contract for Clock to work, so no dependency cycle is created.

## Compatibility and versioning

The contract revision (1.3) identifies this document; the capability compatibility version (1) changes only for a breaking change. Removing or renaming an export, operation, type member, setting key, message key, permission, route or slot, narrowing accepted input, or changing a result or error code is breaking. Additions are compatible, except that a new `ClockErrorCode` affects exhaustive handling and is announced in the changelog. A member is deprecated in this document, with its replacement, before an owner-approved release removes it. Localised formatted text, zone names and offsets follow the runtime's CLDR and IANA data and may change with it; store canonical values only.

**Upgrading from 1.2:**

- A clock factory or composable given an invalid zone setting fails with `CLOCK_INVALID_CONFIG` instead of `CLOCK_INVALID_TIME_ZONE`. A zone name passed to an operation is still `CLOCK_INVALID_TIME_ZONE`.

- A **computed** result outside years 0001–9999 now fails with `CLOCK_OUT_OF_RANGE` instead of `CLOCK_INVALID_INPUT` (for example `add` past 9999-12-31, or `toZone` of the last instant into a zone ahead of UTC). Invalid supplied input is still `CLOCK_INVALID_INPUT`. An exhaustive `switch` on `ClockErrorCode` needs the four new codes.
- **Message keys** are kebab case: `clock.error.clock_invalid_input` is now `clock.error.invalid-input`, and so on for every code. Host translations and overrides must use the new keys. Error Normalisation's catalogue revision is `2`.
- The diagnostic sample's `source` for the system clock is `system-clock` (was `server-system-clock`), matching `read()`; its message key is `clock.diagnostics.source.system-clock`. The sample's `preferences` now include `firstDayOfWeek` and `calendar`.
- `format` now formats with an explicit `gregory` calendar by default, and an invalid locale tag fails with `CLOCK_INVALID_CONFIG`; output for valid Gregorian locales is unchanged.
- Clock requires `Intl.DurationFormat` as well as `Temporal`; every supported runtime has both.
- `<ClockDiagnostics>` reads `/api/clock/diagnostics` by default. An alternative endpoint uses the same source-owned protected composition and permission, and is passed as `endpoint`.

**Upgrading from 1.1:** a failing, missing or invalid provider reading raises `CLOCK_PROVIDER_UNAVAILABLE` instead of `CLOCK_INVALID_INPUT`, from `now`, `today` and the RFC 850 form of `parseInterchange`.

No HTTP endpoints other than the opt-in diagnostics route, and no events, database migrations or persistence schemas.

## Contract conformance and substitutes

A substitute implements the documented entry points and instance semantics for the selected mode. Use fixed per-instance providers, real canonical validation and deterministic zone/locale fixtures with declared rule data. Exercise invalid input, incompatible kinds, range boundaries, precision, DST gaps/overlaps, half-open intervals, calendar versus elapsed arithmetic and provider absence/failure without fallback. Validate settings atomically and preserve independent request/viewer contexts. A route substitute must preserve method handling, caller-before-decision ordering, no-store, all response statuses, current authority and no sample on denial or failure. Never install a permissive test authority or mutable global provider in production. No substitute may claim trusted UTC solely from a reading.

Independent acceptance must demonstrate explicit compiled JavaScript and declaration exports for the portable core, clean installation and execution without Nuxt, Nitro or Vue or optional integration peers, optional Nuxt composition within 50 lines, exact exports and type signatures, runtime parity, bounded parsing and documented performance, safe error projection, settings parity, and optional diagnostics accessibility and failure states. Integrated authoritative acceptance additionally requires fresh Infrastructure evidence and a protected operation that rejects insufficient assurance. Publishing this document implies no test or acceptance result.

Clock owns no storage, events, transactions, scheduled work, durable lifecycle, or business records. No retries occur in synchronous semantic operations. Wall-clock corrections can move readings backwards or forwards; consumers own monotonic timers, deadline reconciliation and expiry enforcement. No clock step revalidates expired credentials or independently authorises irreversible work. Temporal inputs and preferences may be personal data in context: consumers own lawful handling and retention; Clock retains no input/output and emits no telemetry.

### Reference behaviour for substitutes

A substitute must give these results. Localised formatted text depends on runtime locale data, so assert it against the same runtime, not against copied strings.

| Call | Result |
|---|---|
| `parse('date', '2026-02-29')` | throws `CLOCK_INVALID_INPUT` |
| `resolveLocal('2026-03-29T01:30:00', 'Europe/London')` | throws `CLOCK_NONEXISTENT_LOCAL_TIME` |
| `createClock({ timeZone: '+01:00' })` / `toZone(instant, '+01:00')` | throws `CLOCK_INVALID_CONFIG` / `CLOCK_INVALID_TIME_ZONE` |
| `isValidDuration('PT315537897600.000000001S')` | `false` |
| the same with `earlier` / `later` or `compatible` | `2026-03-29T00:30:00+00:00[Europe/London]` / `2026-03-29T02:30:00+01:00[Europe/London]` |
| `resolveLocal('2026-10-25T01:30:00', 'Europe/London')` | throws `CLOCK_AMBIGUOUS_LOCAL_TIME` |
| the same with `earlier` or `compatible` / `later` | `2026-10-25T01:30:00+01:00[Europe/London]` / `2026-10-25T01:30:00+00:00[Europe/London]` |
| `add` one month to date `2026-01-31` | date `2026-02-28` |
| `add` one hour to time `23:30:00` | time `00:30:00` |
| `civilDay` of `2026-03-29` in `Europe/London` | instants `2026-03-29T00:00:00Z/2026-03-29T23:00:00Z` |
| `civilDay` of `2026-10-25` in `Europe/London` | instants `2026-10-24T23:00:00Z/2026-10-26T00:00:00Z` |
| `calendarFacts` of `2021-01-01` | weekday 5, ISO week 53 of 2020, day 1, 31 and 365 days, not leap |
| `formatPattern` of date `2026-11-05` with `EEE d MMMM yyyy` | `Thu 5 November 2026` |
| `formatInterchange` of `1969-12-31T23:59:59.999999999Z` as `numericDate` | `-1` |
| `parseInterchange('httpDate', 'Sun, 06 Nov 1994 08:49:37 GMT')` | instant `1994-11-06T08:49:37Z` |
| Provider throws, or returns a non-instant | `now`, `read` and `today` throw `CLOCK_PROVIDER_UNAVAILABLE`; pure operations still succeed |
| Route: no caller / denied / port throws / provider fails / other method | `401` / `403` / `503` / `503` / `405` with `Allow: GET, HEAD` |


## Additive Node provenance target (architecture PR #213, owner-approved refinement)

The portable Node-only subpath `@nuxt-layers/clock/node` adds exactly the following two exports. The existing `/server` exports and their active-request restrictions remain unchanged.

```ts
import type { LocalDateTime, ZonedDateTime, Instant, Disambiguation } from '@nuxt-layers/clock/core'
export type NodeRuleProvenance = { readonly runtime: 'node'; readonly nodeVersion: string;
  readonly v8Version: string; readonly icuVersion: string|null; readonly tzdbVersion: string|null;
  readonly evidence: 'runtime-reported' }
export type NodeProvenancedResolution = { readonly localDateTime: LocalDateTime;
  readonly timeZone: string; readonly disambiguation: Disambiguation;
  readonly zonedDateTime: ZonedDateTime; readonly instant: Instant; readonly rules: NodeRuleProvenance }
export declare function nodeTimeRuleProvenance(): NodeRuleProvenance
export declare function resolveNodeLocalWithProvenance(local: LocalDateTime, timeZone: string,
  disambiguation?: Disambiguation): NodeProvenancedResolution
```

Use identical strict input validation, default reject, gap/fold handling and ClockError codes as the existing server functions. No active request, Nuxt dependency, caller, network, persistence, fake runtime metadata or historical tzdb replay. Unsupported runtime refuses with CLOCK_UNSUPPORTED_OPERATION; unknown metadata is null, not invented. Runtime-reported metadata does not establish UTC quality. Scheduler and Workforce Scheduling retain local intent, rule evidence and chosen instant and own recurrence and business policy. Verify standalone Node and same-runtime parity, both disambiguations and default rejection, missing metadata and unchanged server restrictions before operational acceptance. This is target documentation, not an available export or accepted implementation.
