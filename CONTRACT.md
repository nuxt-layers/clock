# Clock — Consumer Contract

> **In short:** a single typed date/time interface for Nuxt server and browser code, with explicit temporal types, time zones and deterministic testing.

**Status:** Contract revision 1.2 implements the accepted Clock conceptual design (`nuxt-layers/architecture`, `docs/services/clock/services-record.md`). It adds `CLOCK_PROVIDER_UNAVAILABLE` for provider failures (previously reported as `CLOCK_INVALID_INPUT`; see *Upgrading from 1.1*), source-owned interface messages and native help for the optional diagnostic workspace. Revision 1.2 requires independent acceptance. Core, Nuxt/Nitro and independent Git-backed consumption passed the Quality workflow, including frozen installs, tests, typechecks, production builds and the 50-line composition budget. This is not a formal package release.

## Install

Declare `@nuxt-layers/error-normalisation` directly in the consuming host's dependencies using the accepted Git commit (currently `github:nuxt-layers/error-normalisation#0f9b3c3eb33f63113232e470ea3c896a07037191`, package version `0.1.0`). It is a required peer of this artefact, not an implicit transitive Git dependency. Standalone development uses the same pinned dev dependency. Keep pnpm's `blockExoticSubdeps` and frozen-lockfile checks enabled.

Package: `@nuxt-layers/clock` (Git-backed dependency resolving the latest accepted `master` during development; commit resolution recorded in the host lockfile). Nuxt 4.6+ is required. Hosts that typecheck need TypeScript 6 or later, whose `ESNext` library includes the `Temporal` types; Nuxt's generated `tsconfig` already includes `ESNext`. TypeScript 7 cannot yet run `nuxt typecheck` or `vue-tsc`. Supported runtimes are Node.js 26.13 or later on the server (CI tests 26.13.0 and the latest 26.x), and current Chromium, Firefox and WebKit in the browser; CI tests each. Results do not depend on the browser's own time zone or locale. Clock uses the runtime's native `Temporal`; on a runtime without it, importing Clock throws an `Error` naming the supported runtimes. This is the one failure that is not a `ClockError`, because it happens before any operation can run. The accepted `master` is the current development integration target.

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

The host need not write adapters or register HTTP endpoints for the capability. The layer adds no HTTP routes. Install with the host's package manager, then compose with `extends` as above; an example is in `examples/minimal-host`.

## Optional diagnostic presentation

The Nuxt layer remains headless by default. A host may explicitly mount its auto-imported `<ClockDiagnostics endpoint="/api/clock-diagnostics" />` component in an authorised developer/diagnostic page. The optional `messages` prop takes the host's translations or overrides for `clock.*` message keys (see *Help and interface messages*); without it the workspace uses Clock's `en-GB` catalogue. No routes, navigation, preference storage or operational synchronisation controls are registered by Clock.

The host owns the Nitro GET route, authorisation and viewer-scoped Configuration resolution. From that handler import `readClockDiagnosticSample` from `@nuxt-layers/clock/diagnostics-server`, return its result with `Cache-Control: no-store`, and pass authorised presentation preferences and, when appropriate, the injected server provider. An explicitly missing/failing provider is rejected, not replaced. Without a provider, the sample is labelled server system clock, not verified. The optional entry point exports the sample/preferences types and helper only; existing core and server entry points are unchanged. See the local minimal host for an example. The component refreshes server data after hydration, shows browser comparison separately, and keeps preview changes and failure simulations local. It does not certify source quality or edit Configuration. The host controls access and selects the effective appearance through Theme Manager. To render the optional diagnostics, compose `@nuxt-layers/theme-manager` and `@nuxt-layers/ui` (optional peer, version 0.1.0, pinned accepted revision) and register Clock’s sources with `@import '@nuxt-layers/clock/tailwind.css';` and `@import '@nuxt-layers/ui/tailwind.css';` in the host’s Tailwind entry using the public Theme Manager vocabulary. The diagnostic workspace uses container-responsive shared UI surfaces, actions and passive status indicators. Ordinary, stale and unavailable samples are explicitly distinguished; stale samples are not displayed as current readings. Host-owned infrastructure evidence remains separate and privileged where applicable. Clock declares no runtime Theme Manager dependency and its headless API remains independent. The owning Clock component uses semantic utilities for colour, typography, spacing, radius, borders, focus and responsive layout; no private theme variables or mode-specific styles.

### Error normalisation

The optional `@nuxt-layers/clock/errors` entry exports
`normaliseClockFailure(raw, context?, disclosure?, source?)` using Clock's
versioned, source-owned Error Normalisation catalogue (source `clock`, revision
`1`), and `clockErrorMessageKey(code)`, which returns the interface message key
for a Clock error code or `undefined` for any other value. Callers explicitly
authorise disclosure; raw messages and parameters are never projected.
A failed provider is recognised from the `ClockError` itself
(`CLOCK_PROVIDER_UNAVAILABLE`). The optional fourth argument
`source: 'provider-unavailable'` remains supported for a caller that knows a
provider operation failed outside Clock. The classification is advisory and
never creates a qualified reading or authorises fallback/retry. The diagnostics
component uses this adapter for its real operation failures. An unknown
exception remains unclassified.

| Code | Category | Retry | Message key |
|---|---|---|---|
| `CLOCK_INVALID_CONFIG`, `CLOCK_INVALID_PATTERN`, `CLOCK_INVALID_INPUT`, `CLOCK_INVALID_TIME_ZONE`, `CLOCK_NONEXISTENT_LOCAL_TIME`, `CLOCK_INCOMPATIBLE_TYPES`, `CLOCK_UNSUPPORTED_OPERATION` | `invalid` | `no` | `clock.error.` + the code in lower case, e.g. `clock.error.clock_invalid_input` |
| `CLOCK_AMBIGUOUS_LOCAL_TIME` | `conflict` | `no` | `clock.error.clock_ambiguous_local_time` |
| `CLOCK_PROVIDER_UNAVAILABLE` | `unavailable` | `conditional` | `clock.error.provider-unavailable` |

## Help and interface messages

Clock owns its interface wording and help; it publishes no wording in errors or results, only codes and message keys.

| Resource | Location | Export | Contents |
|---|---|---|---|
| Interface messages | `i18n/en-GB.json` | `@nuxt-layers/clock/i18n/en-GB.json` | Flat map of every `clock.error.*` and `clock.diagnostics.*` key to `en-GB` text. Parameters are named `{name}` placeholders. |
| Message resolution | `shared/messages.ts` | `@nuxt-layers/clock/messages` | `clockMessages` (the frozen `en-GB` catalogue) and `createClockMessages(overrides?)`, returning `(key, params?) => string`. Overrides apply after the source defaults, only for `clock.*` keys with string values; a missing key renders as the key itself so a gap is visible. |
| Native help | `help/<locale>/<topic>.md` | `@nuxt-layers/clock/help/*` | One Markdown topic per context: `clock.diagnostics`, `clock.diagnostics.overview`, `.preferences`, `.assurance`, `.facilities`. Front matter gives `topic`, `contexts`, `audience`, `access: protected`, `locale` and `contract`. |

`package.json` declares both resource sets under `resources` (type, namespace `clock`, schema version, release, location, locales and access) for the host's resource composition. Messages are public; help is for the diagnostic workspace's authorised audience, so deliver it only behind the host's authorisation. The initial locale is `en-GB`. To add a language, the host passes its translated `clock.*` keys through the component's `messages` prop or its own i18n integration; untranslated keys fall back to `en-GB`. Each workspace section carries a `data-help-context` attribute with its context identifier, so the host's help presentation can offer the matching topic. Neither resource set requires Help or an i18n module.

## Settings

| Setting | Default | Meaning |
|---|---|---|
| `runtimeConfig.public.clock.locale` | `en-GB` | BCP 47 locale used when formatting without an override |
| `runtimeConfig.public.clock.timeZone` | `UTC` | IANA time zone for calendar operations and default presentation |
| `runtimeConfig.public.clock.hourCycle` | `h23` | Hour-cycle preference for localised output (`h11`, `h12`, `h23`, `h24`) |

A caller may override locale, time zone and hour cycle per clock instance or formatting call. Invalid configuration fails with `CLOCK_INVALID_CONFIG` when the Nuxt app initialises, on both the server and the client, so a bad value breaks hydration as well as SSR. No environment variables, secrets or network services are required.

The host resolves user preferences, when available, and passes them as explicit overrides. The layer never looks up identity, profile or tenant records. Browser time-zone detection must be an explicit opt-in at the presentation boundary; it cannot silently change SSR output.

### Host-supplied presentation preferences

**Boundary:** Configuration owns the selected preferences; Clock owns their interpretation and validation. Clock does **not** query Configuration, depend on IAM, or persist values. The composition host reads effective settings and passes them explicitly into Clock or its presentation boundary. Clock remains usable without Configuration, with its existing `en-GB`, `UTC` and `h23` defaults.

Clock reads no preference settings beyond `locale`, `timeZone` and `hourCycle`. The host owns this shape and passes its values into Clock: the first three as `ClockSettings` overrides, the patterns as arguments to `formatPattern` and `parsePattern`. Clock does not export this type; the minimal host's consumer tests use it with mocked Configuration values:

```ts
type ClockPresentationPreferences = {
  locale: string             // BCP 47, e.g. en-GB
  timeZone: string           // IANA identifier, e.g. Europe/London
  hourCycle: 'h11' | 'h12' | 'h23' | 'h24'
  datePattern: string        // e.g. dd/MM/yyyy
  timePattern: string        // e.g. HH:mm:ss
  dateTimePattern: string    // e.g. dd/MM/yyyy HH:mm:ss
}
```

Suggested Configuration keys are `clock.locale`, `clock.time-zone`, `clock.hour-cycle`, `clock.date-pattern`, `clock.time-pattern`, `clock.date-time-pattern`. They are for the host to declare; they are **not** built-in Configuration keys. Suggested defaults: `en-GB`, `UTC`, `h23`, `dd/MM/yyyy`, `HH:mm:ss`, `dd/MM/yyyy HH:mm:ss` respectively. An application without Configuration may supply the same values directly. Patterns control display or explicitly patterned input only: never canonical persistence formats.

The **host**, not Clock, resolves scope, precedence, account permissions and SSR visibility. It should obtain effective values server-side, pass only viewer-authorised presentation values to the browser, and use the same resolved values for the initial SSR render and hydration. Never put another account's preferences into shared or public runtime configuration. Host tests should mock the six resolved values, a missing/invalid preference and scoped overrides; no Configuration installation is needed in Clock's minimal host.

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
- A field may appear once. `HH` with `hh`, `h` without `a`, and `a` without `h` or `hh` are contradictory.
- An unpadded token (`M`, `d`, `H`, `h`) may not sit directly next to another numeric token, as in `dMyyyy`, because the digits could not be split unambiguously.
- `date` requires year, month and day and allows a weekday; `time` requires hour and minute and allows seconds, fractions and `a`; `localDateTime` requires both. Seconds are optional: a pattern without them reads as zero seconds (`h:mm a` reads `5:30 pm` as `17:30:00`) and writes without them, dropping any seconds as presentation only. Fractions require seconds.
- Names are English, because a pattern is a fixed, locale-independent format; localised names are output only, through `format`.
- No automatic pattern detection, trimming, rollover or inferred zones, and no missing-field defaults other than zero seconds. `yy` never uses a sliding or current-year pivot.

A valid pattern with non-matching or impossible input fails with `CLOCK_INVALID_INPUT`; malformed or incompatible patterns fail with `CLOCK_INVALID_PATTERN`; invalid century/options fail with `CLOCK_INVALID_CONFIG`. These codes are part of the public `ClockErrorCode`. Patterns omitting significant fields or truncating fractional precision are presentation-only and are not guaranteed to round-trip; complete lossless patterns, including those with names, unpadded fields and the 12-hour clock, round-trip through the canonical value. `instant` and `zonedDateTime` are not pattern kinds: use the interchange formats below for protocol dates, or canonical parsing and zone conversion.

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

Rules: every format resolves to an exact instant, so input without an offset or zone is rejected; names of days, months and zones are English as the standards define them, never localised; output is the strictest form the standard defines; truncation (`numericDate`, the ASN.1 formats and `rfc5322` drop fractional seconds) is documented, not silent. Input that does not match fails with `CLOCK_INVALID_INPUT`, an unknown format with `CLOCK_UNSUPPORTED_OPERATION`, and an instant outside a format's range (such as `asn1UtcTime` after 2049) with `CLOCK_INVALID_INPUT`. Where a format names the weekday, it must agree with the date. Every format shares canonical parsing's year range (`0001`–`9999`) and rejects leap seconds. `rfc3339` also accepts lower-case `t` and `z`, and treats `-00:00` as UTC. `numericDate` accepts at most 16 integer and 9 fractional digits; `epochMilliseconds` accepts integers only, and as numbers only safe integers; neither accepts exponent notation such as `1e9`. The asctime form of `httpDate` pads single-digit days with a space (`Nov  6`). Text input is at most 64 characters. RFC 850 two-digit years follow RFC 9110: a year more than 50 years after the clock's current year belongs to the previous century, so an injected `now()` makes this deterministic. Durations such as OAuth `expires_in` remain integer seconds added with `add`.

## Host passes

Nothing is required. The default clock uses the system clock.

For deterministic tests or trusted host integration, a host may supply the existing ADR-0012 structural clock port:

```ts
type ClockPort = { now(): string } // this layer returns UTC ISO 8601, e.g. 2026-11-05T14:30:00.000Z
```

`now()` is synchronous and returns a valid instant. It is scoped per application/server request or test invocation, never a mutable global shared across requests. The return-value definition here applies to Clock's use of the port; it does not constrain other capabilities that use the same shape.

## Trusted time and rule provenance — additive contract revision 1.1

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

For CLK-01, the Node server entry also exports:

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

## Client and server functions

**Public source exports:** each entry point exports exactly the following.

| Entry point | Values | Types |
|---|---|---|
| `@nuxt-layers/clock/core` | `createClock`, `createRequiredClock`, `ClockError`, `isValidTimeZone`, `timeZones`, every operation in the table below as a pure function, and `now`, `today`, `parseInterchange` bound to the system clock | Every type listed below, including `ClockErrorCode` |
| `@nuxt-layers/clock/server` | `useServerClock(overrides?, provider?)`, `useRequiredServerClock(provider, overrides?)`, `serverTimeRuleProvenance`, `resolveServerLocalWithProvenance`, `createClock`, `ClockError`, `isValidTimeZone`, `timeZones` | `ClockSettings`, `ClockPort`, `ClockErrorCode` |
| `@nuxt-layers/clock/errors` | `normaliseClockFailure`, `clockErrorMessageKey` | — |
| `@nuxt-layers/clock/messages` | `clockMessages`, `createClockMessages` | `ClockMessages`, `ClockMessageParams` |
| `@nuxt-layers/clock/diagnostics-server` | `readClockDiagnosticSample` | `ClockDiagnosticPreferences`, `ClockDiagnosticSample` |
| Nuxt auto-import | `useClock(overrides?, provider?)` for Vue/SSR; `<ClockDiagnostics>` | — |

`ClockError` is the same class from both entry points, so `error instanceof ClockError` holds whichever entry point created the clock (as long as the host resolves one copy of the package). Import it rather than matching on `code` prefixes:

```ts
import { ClockError, useServerClock } from '@nuxt-layers/clock/server'
try { useServerClock().toZone(instant, zone) }
catch (error) { if (error instanceof ClockError && error.code === 'CLOCK_INVALID_TIME_ZONE') { /* ... */ } else throw error }
``` `@nuxt-layers/clock` is solely the Nuxt layer configuration entry. Both helpers expose the same `createClock` operation set and read `runtimeConfig.public.clock`, with optional per-call overrides. No public import exposes private implementation paths. The `/server` entry is server-only: call it within a Nitro handler, not during module initialisation.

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
type DisplayOptions = {
  locale?: string
  timeZone?: string
  hourCycle?: 'h11' | 'h12' | 'h23' | 'h24'
  dateStyle?: 'full' | 'long' | 'medium' | 'short'
  timeStyle?: 'full' | 'long' | 'medium' | 'short'
}
type Disambiguation = 'reject' | 'earlier' | 'later' | 'compatible'
type DateUnits = { years?: number; months?: number; weeks?: number; days?: number }
type TimeUnits = { hours?: number; minutes?: number; seconds?: number }
type ArithmeticOptions = { disambiguation?: Disambiguation }
type ClockSettings = { locale?: string; timeZone?: string; hourCycle?: 'h11' | 'h12' | 'h23' | 'h24' }
type ClockPort = { now(): string }
type ElapsedUnit = 'hours' | 'minutes' | 'seconds' | 'milliseconds'
type PatternKind = 'date' | 'time' | 'localDateTime'
type PatternOptions = { century?: number }
type InterchangeFormat =
  | 'rfc3339' | 'numericDate' | 'epochMilliseconds' | 'httpDate'
  | 'rfc5322' | 'iso8601Basic' | 'asn1UtcTime' | 'asn1GeneralizedTime'
type ClockErrorCode =
  | 'CLOCK_INVALID_CONFIG' | 'CLOCK_INVALID_PATTERN' | 'CLOCK_INVALID_INPUT' | 'CLOCK_INVALID_TIME_ZONE'
  | 'CLOCK_AMBIGUOUS_LOCAL_TIME' | 'CLOCK_NONEXISTENT_LOCAL_TIME' | 'CLOCK_INCOMPATIBLE_TYPES' | 'CLOCK_UNSUPPORTED_OPERATION'
  | 'CLOCK_PROVIDER_UNAVAILABLE'
class ClockError extends Error {
  readonly code: ClockErrorCode
  readonly params: Record<string, string | number>
}
```

`useClock`, `useServerClock` and `createClock` take `ClockSettings` overrides and an optional `ClockPort`, and return a frozen object with the operations below.

Public operations, exposed through the same semantic service on client and server:

| Operation | Signature | Behaviour |
|---|---|---|
| Current instant | `now(): Instant` | Reads injected clock or system clock; server is authoritative for security-sensitive uses |
| Calendar date | `today(timeZone?: string): CalendarDate` | Current date in the stated/default zone |
| Strict parsing | `parse(kind: TemporalKind, input: string): Value` | Accepts documented canonical formats only; rejects ambiguity |
| Pattern parsing | `parsePattern(kind: PatternKind, input: string, pattern: string, options?: PatternOptions): Value` | Explicit strict patterns for dates, times and local date-times, including English names and the 12-hour clock |
| Pattern formatting | `formatPattern(value: Value, pattern: string): string` | Deterministic, locale-independent presentation, including intentionally lossy patterns |
| Interchange parsing | `parseInterchange(format: InterchangeFormat, input: string \| number): Value` | Protocol formats to an exact instant |
| Interchange formatting | `formatInterchange(value: Value, format: InterchangeFormat): string \| number` | Instant or zoned value to a protocol format |
| Formatting | `format(value: Value, options?: DisplayOptions): string` | Locale-aware human-readable output, never for persistence; without styles, dates use `medium`, times `medium`, and other kinds a `medium` date with a `short` time |
| Zone conversion | `toZone(instant: Instant, timeZone: string): ZonedDateTime` | Preserves the instant |
| Local resolution | `resolveLocal(local: LocalDateTime, timeZone: string, disambiguation?: Disambiguation): ZonedDateTime` | Default `reject` on DST gaps/overlaps |
| Conversion to instant | `toInstant(zoned: ZonedDateTime): Instant` | Preserves the instant |
| Arithmetic | `add(value: Value, amount: DateUnits \| TimeUnits, options?: ArithmeticOptions): Value` | Kind-specific calendar or elapsed-time arithmetic, described below |
| Comparison | `compare(a: Value, b: Value): -1 \| 0 \| 1` | Requires compatible kinds; no implicit time-zone coercion |
| Elapsed difference | `difference(a: Value, b: Value, unit: ElapsedUnit): number` | Elapsed time from `a` to `b` in whole `hours`, `minutes`, `seconds` or `milliseconds`, truncated towards zero; negative when `b` is earlier |
| Midpoint | `midpoint(a: Value, b: Value): Value` | The instant halfway between two instants, to the nanosecond |
| Validation | `isValid(kind: TemporalKind, input: string): boolean` | Strict validation; no coercion |
| Zone validation | `isValidTimeZone(timeZone: string): boolean` | Whether every zone-taking operation accepts the name; never throws |
| Zone list | `timeZones(): readonly string[]` | Sorted primary IANA zone names plus `UTC`, for pickers; never throws |
| Serialisation | `serialise(value: Value): string` | Returns validated canonical value without localisation |

Functions are pure except `now`, `today` and `parseInterchange`, which read the clock (`parseInterchange` only for RFC 850 two-digit years). `/core` also exports `now`, `today` and `parseInterchange` bound to the system clock; use a clock instance to inject time. A date-only value is never silently interpreted as midnight UTC. Arithmetic crossing DST uses calendar semantics for zoned dates and elapsed-time semantics for instants; conversion between kinds must be explicit. Canonical strings accept 0–9 fractional-second digits; parsing preserves supplied precision, while `now()` emits milliseconds by default. Arithmetic results use at most nanosecond precision and must not silently round supplied values. Formatting is presentation-only and may reduce displayed precision.

### Arithmetic rules

- `date`: integer years, months, weeks or days, using calendar arithmetic; no time units.
- `instant`: integer hours, minutes or seconds (elapsed time); no calendar units.
- `time`: integer hours, minutes or seconds; wraps within 24 hours and retains the time kind.
- `localDateTime`: one category per invocation: calendar units **or** elapsed time units, never both; no zone is inferred.
- `zonedDateTime`: calendar units advance local calendar fields preserving the named zone; time units advance the exact instant. For calendar operations that land in a DST gap or overlap, `options.disambiguation` defaults to `reject`.
- Calendar month/year overflow clamps to the last valid day (31 January + one month → 28 or 29 February). Empty, fractional or mixed-category amounts fail with `CLOCK_UNSUPPORTED_OPERATION`.
- Subtraction uses signed integer amounts. Comparisons require the same kind, except two zoned values may compare by their instants.

### Elapsed differences

- `difference` and `midpoint` measure exact elapsed time, never calendar time: a day across a daylight-saving change is 23 or 25 hours. A difference in calendar days or months is not provided; count calendar units with `add` and `compare` in a stated zone.
- `difference` takes two `instant` values or two `zonedDateTime` values (measured between their instants, as `compare` does). Other kinds, or mixed kinds, fail with `CLOCK_INCOMPATIBLE_TYPES`; an unknown unit fails with `CLOCK_UNSUPPORTED_OPERATION`. The result is an integer, truncated towards zero like `numericDate`, and is exact and safe across the whole year range in every unit. Nanoseconds are not a unit, because they exceed a safe integer after about 104 days.
- `midpoint` takes two `instant` values in either order and returns an `instant` at full nanosecond precision. When the two instants are an odd number of nanoseconds apart, it returns the earlier of the two middle nanoseconds. Other kinds fail with `CLOCK_INCOMPATIBLE_TYPES`.

### Deadlines across daylight saving

A deadline expressed in days, weeks or months is a calendar deadline: add calendar units to a `zonedDateTime` in a zone the caller states, with `disambiguation: 'compatible'`, then convert back to an instant for storage and comparison.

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
- **`compatible`, not the default `reject`.** A deadline must not fail because it lands in a gap or overlap: `compatible` moves a nonexistent local time forward by the gap and picks the earlier of two repeated times.
- **End of a local day:** take `today(zone)` (or the start's local date), `add` calendar days to the `date`, and `resolveLocal` midnight of the following date with `compatible`; the deadline is strictly before that instant.
- **Display:** a stored deadline is an instant. Show it in the zone the rule was computed in, and name that zone when another reader could see a different date (see *Headless surface*).

### Parsing and zones

- ISO calendar dates use the proleptic Gregorian calendar, with four-digit years from `0001` to `9999`. Leap seconds (`:60`) are rejected.
- An instant always has an explicit `Z`; a zoned value must contain both a numeric offset and bracketed IANA identifier, and its offset must be valid for that zone at the represented instant.
- `compatible` follows Temporal-style resolution: choose the earlier offset for an overlap, or advance by the size of the gap for a nonexistent local time. `earlier`/`later` explicitly choose the corresponding possible instant or gap-side adjustment.
- Zone rules come from the runtime's IANA time-zone data, which must be release 2024b or later. Every supported runtime meets this; `tests/runtime-assumptions.test.ts` fails on a runtime that does not, and the browser check requires each browser to agree with the server. A zone name is kept exactly as given, so a link such as `Europe/Kiev` is not rewritten to `Europe/Kyiv`. Rules published after a runtime's data release apply only once that runtime is updated.
- A zone name is valid when the runtime's IANA data knows it **and** it is spelt exactly as given, letter case included: `Europe/London` is valid, `europe/london` is not. `UTC`, `Etc/*` zones such as `Etc/GMT+5`, and links such as `Europe/Kiev` are valid. Offsets such as `+01:00`, `Z`, the empty string and non-strings are never zones. `isValidTimeZone` answers by exactly this rule, and every operation that takes a zone fails with `CLOCK_INVALID_TIME_ZONE` on a name it rejects.
- `timeZones()` lists IANA's primary `Area/Location` zones, sorted, plus `UTC`, from a fixed list Clock ships (`shared/time-zones.ts`, generated from tzdata by `scripts/generate-time-zones.mjs`), not from the engine's own list, because engines spell renamed zones differently (V8 lists `Europe/Kiev`, Firefox and WebKit `Europe/Kyiv`). Links, `Etc/*` and legacy names such as `EST` are not listed, though `isValidTimeZone` accepts them. A listed zone the runtime does not know is left out, so every name returned works with every operation; the browser check requires every supported browser to return exactly the server's list. The array is frozen and the same on every call.
- Validating untrusted input: call `isValidTimeZone`; do not keep your own list or call `Intl` yourself. A schema library that cannot import Clock should check only the shape (a non-empty string) and leave the zone check to `isValidTimeZone` on the server and in the browser.
- Precision: values keep up to nine fractional-second digits through parsing, zone conversion, arithmetic, DST resolution and `numericDate`; two values one nanosecond apart compare as different. The default system clock reads milliseconds.


**Error contract:** failed operations throw `ClockError` with stable `code` and serialisable `params` fields; `isValid()` returns a boolean. Provider exceptions, missing provider values and invalid provider instants map to `CLOCK_PROVIDER_UNAVAILABLE`, distinct from invalid caller input; the error establishes only that no reading was obtained. Invalid settings map to `CLOCK_INVALID_CONFIG`; invalid zones map to `CLOCK_INVALID_TIME_ZONE`. The supported canonical year range also applies to generated conversion and arithmetic results. Raw implementation exceptions do not cross the public API.

**Error codes:** `CLOCK_INVALID_CONFIG`, `CLOCK_INVALID_PATTERN`, `CLOCK_INVALID_INPUT`, `CLOCK_INVALID_TIME_ZONE`, `CLOCK_AMBIGUOUS_LOCAL_TIME`, `CLOCK_NONEXISTENT_LOCAL_TIME`, `CLOCK_INCOMPATIBLE_TYPES`, `CLOCK_UNSUPPORTED_OPERATION`, `CLOCK_PROVIDER_UNAVAILABLE`.

**Upgrading from 1.1:** the only behaviour change is that a failing, missing or invalid provider reading raises `CLOCK_PROVIDER_UNAVAILABLE` instead of `CLOCK_INVALID_INPUT`, from `now`, `today` and the RFC 850 form of `parseInterchange`. Code that caught `CLOCK_INVALID_INPUT` from those calls to detect a provider failure should test for `CLOCK_PROVIDER_UNAVAILABLE`; an exhaustive `switch` on `ClockErrorCode` needs the new case. Every other operation, code and result is unchanged. Public errors expose code and structured parameters, never implementation exceptions or localised wording.

No built-in HTTP endpoints, events, database migrations or persistence schemas.

## Permissions

None. Formatting and arithmetic are available without authentication. The server, not client time, must make access, expiry and deadline enforcement decisions. The clock does not decide permissions.

## Screens

No pages, standalone visual clock or date picker are provided. The optional artefact-owned `ClockDiagnostics` component is documented above; its wording comes from Clock's message catalogue and its help from `help/`. Headless consumers need no theme dependency.

## Headless surface

A consuming screen must provide accessible labels for presented times, identify time zones when omission could mislead, and handle localisation and DST ambiguity. SSR must use an explicit stable locale/time zone; browser preference changes may be applied after hydration or passed through host-controlled SSR context. Do not treat formatted strings as stored values.

## You will hit this

- **Development consumption accepted:** local and independent Git-backed CI acceptance passed. The package is private (not published); consumers follow current accepted `master` and refresh resolution after provider changes.
- **Input is strict:** no guesswork for `05/11/26`, missing offsets or free-text dates. Other formats are read only through an explicit pattern (`parsePattern`) or a named protocol format (`parseInterchange`).
- **Zone identifiers:** IANA names such as `Europe/London`; never infer a zone from a UTC offset.
- **DST:** `resolveLocal` rejects overlaps/gaps by default; callers select a documented policy.
- **Clock trust:** browser/device time is adjustable; authoritative timestamps require a trusted server.
- **Persistence:** consumers store canonical values and preserve zone information when the domain requires it; this layer reads/writes representations but does not write to databases, cookies or local storage.
- **Testing:** inject a fixed `now()` port; no network clock synchronisation or background timers.
