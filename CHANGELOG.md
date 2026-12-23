# Changelog

> **In short:** material design and contract changes, newest first.

## 2026-12-23

Documentation and declarations only; no runtime change.

- Restructured the contract into the ADR-0012 order and specified the clock instance operation set and presentation zone, port handling, the diagnostics route responses, screen properties and slots, errors by operation, help and messages, compatibility and reference behaviour for substitutes.
- Defined the Configuration keys that correspond to Clock's settings. Clock's own setting keys are unchanged.
- Declared public exports and host ports, and updated the capability and infrastructure declarations, resources, README and agent instructions.
- Added the shared editor, Git attribute and Claude Code instruction files.
- Recorded where the implementation differs from the contract.
- Made the contract the specification for a rebuild: removed the implementation differences and source-code references, and marked the contract and manifest as a target.
- Changed: a factory or composable given an invalid zone setting reports `CLOCK_INVALID_CONFIG`.
- Specified compiled distribution, setting validator refusals, message fallback, the route declaration and workspace state text.

## 2026-12-16

- Published the source-owned protected route declaration, bound private sample execution to verified request authority, supplied governed setting validation callbacks and locale-chain message resolution. Made integration-only peers optional for core consumption.

- Published the immutable error catalogue, applied generic HTTP errors, aligned protocol input bounds and hardened diagnostic authority and provider failure handling.
- Removed viewer scope from Configuration declarations (Profile retains personal preferences), made declarations immutable and cleared restricted diagnostic preferences on access loss.

- Reconciled public documentation and capability declarations with the current approved Clock design; documented outstanding protected-route, settings and catalogue integration differences without changing runtime code.
- Adopted shared contribution and agent instructions and repository exclusions.

## 2026-12-14 (contract 1.3)

- Contract 1.3 implements the accepted, enhanced Clock design (nuxt-layers/architecture#77).
- Durations: `parseDuration`, `isValidDuration`, `serialiseDuration`, `negateDuration`, `totalDuration`, `compareDurations`; `add` accepts a duration as its amount.
- Intervals: `parseInterval`, `isValidInterval`, `serialiseInterval`, `contains`, `overlaps`, `intersect`, `intervalLength`.
- Calendar: `calendarFacts`, `periodOf` (with `firstDayOfWeek`), `civilDay`, `round`, `calendarDifference`.
- Presentation: `formatRange`, `formatRelative`, `formatDuration`, `htmlDateTime`, display calendars (`calendar` setting and option) and `resolveLocale`; formatters are cached (256 entries, least recently used evicted).
- Zones: `describeZone`, `transition`, `runtimeZoneHint`. Clock instances gain `read()`, reporting `host-provider` or `system-clock` and `not-verified`.
- Settings: `settings/declarations.json` and `@nuxt-layers/clock/settings` (`ClockPreferences`, defaults, validation, precedence), published as a resource.
- Permission `clock.diagnostics.read` on `clock:diagnostics`, and the opt-in `GET /api/clock/diagnostics` route (`clock.diagnostics.route` plus host ports), always `no-store`, failing closed with 401, 403, 503 and 405. The workspace defaults to this route and shows a no-access state.
- Breaking for exhaustive handling: `CLOCK_OUT_OF_RANGE` for computed results outside 0001–9999 (previously `CLOCK_INVALID_INPUT`); `CLOCK_UNAUTHENTICATED`, `CLOCK_FORBIDDEN`, `CLOCK_AUTHORISATION_UNAVAILABLE`; message keys in kebab case; the sample source `system-clock`; Error Normalisation catalogue revision 2. Clock now also requires `Intl.DurationFormat`.
- Minimal host: uses the route with test ports instead of its own diagnostics route, and imports `ClockPreferences`; composition is 48 of 50 lines.

## 2026-12-14 (contract 1.2)

- Contract 1.2 implements the accepted Clock conceptual design (`nuxt-layers/architecture` `docs/services/clock/services-record.md`). No existing operation, export or result is removed.
- A failing, missing or invalid provider reading now raises `CLOCK_PROVIDER_UNAVAILABLE` (previously `CLOCK_INVALID_INPUT`) from `now`, `today` and RFC 850 `parseInterchange`; `ClockErrorCode` gains that code. `normaliseClockFailure` recognises it directly; its `'provider-unavailable'` argument still works. Added `clockErrorMessageKey`.
- Interface messages: `i18n/en-GB.json` holds every `clock.error.*` and `clock.diagnostics.*` message; `@nuxt-layers/clock/messages` resolves them with host overrides. The diagnostic workspace has no hard-coded text, takes an optional `messages` prop, and shows errors as localised messages with their public code.
- Native help: `help/en-GB/` topics for the workspace and its four sections, marked in the workspace with `data-help-context`. Both resource sets are exported and declared under `resources` in `package.json`.

## 2026-11-09

- Added `difference(a, b, unit)` (signed whole hours, minutes, seconds or milliseconds between two instants or two zoned values) and `midpoint(a, b)` (the instant halfway between two instants, to the nanosecond), on `/core` and every clock instance (nuxt-layers/clock#29).
- `ClockError` and `ClockErrorCode` are exported from `@nuxt-layers/clock/server` as well as `/core`, as the same class; the contract lists exactly what each entry point exports (nuxt-layers/clock#25).
- Added `isValidTimeZone` and `timeZones` on `/core`, `/server` and every clock instance. Zone names must now match letter case exactly (`europe/london` is rejected with `CLOCK_INVALID_TIME_ZONE`, where it was previously accepted); `UTC`, `Etc/*` and links remain valid. `timeZones()` comes from a fixed list of IANA primary zones (tzdata 2026e) rather than the engine's, because V8 and Firefox/WebKit spell renamed zones differently; the browser check compares the list with the server's (nuxt-layers/clock#27).
- Contract: recommended deadline arithmetic across daylight saving (calendar units on a zoned value in a caller-stated zone with `compatible` disambiguation), with tests across the Europe/London changes (nuxt-layers/clock#26).

## 2026-11-08

- Audit fixes: architecture rules re-pinned to the revision with ADR-0012 §2a and the ADR-0013 TypeScript baseline; supported Node.js stated as 26.13 or later, matching `engines`; minimal host README describes the browser check and drops a stale status line; `pnpm test` runs every file in `tests/`.
- README: protocol date formats added to what Clock owns, matching the architecture-rules catalogue.
- Runtime assumptions are tested: IANA time-zone data 2024b or later, zone names kept as given, nanosecond precision, millisecond system-clock reads and the year range (`tests/runtime-assumptions.test.ts`); the browser check covers the newest zone rules. All planned work is complete, so `PLAN.md` is removed.
- Clock uses native Temporal on every supported runtime and no longer depends on `@js-temporal/polyfill`; types come from TypeScript 6.0.3's `esnext.temporal` library. TypeScript is 6.0.3 and `vue-tsc` 3.3.14 in Clock and the minimal host; TypeScript 7 is not used because `vue-tsc` and `nuxt typecheck` need its JavaScript API, which 7 does not have yet. The minimal host's server output shrank from 3.77 MB to 3.4 MB. Results are unchanged: all tests and the browser check pass as before.
- CI: `actions/checkout` v7.0.1 and `actions/setup-node` v7.1.0, pinned by commit, replacing versions that ran on the deprecated Node.js 20 Actions runtime.
- Runtime compatibility: supported runtimes are Node.js 26.13+ (26.x) and current Chromium, Firefox and WebKit. CI tests both Node versions and checks that each browser hydrates the minimal host with exactly the server's Clock results. The polyfill is reached through `shared/temporal.ts`, and the design records when and how to move to native Temporal.
- Contract checked against the code: purity of `parseInterchange`, system-clock exports from `/core`, `format` defaults, pattern and interchange input limits, and fixed table formatting.
- Pattern grammar: unpadded `d`, `M` and `H`; English month (`MMM`, `MMMM`) and weekday (`EEE`, `EEEE`) names read in any letter case, with weekdays checked against the date; 12-hour `hh` and `h` with `am`/`pm`. `dd/MMM/yyyy`, previously invalid, is now valid. Seconds are optional in time patterns: `h:mm a` reads `5:30 pm` as `17:30:00`.
- Added `parseInterchange` and `formatInterchange` for RFC 3339, JWT NumericDate, epoch milliseconds, HTTP-date (including the obsolete forms), RFC 5322, ISO 8601 basic, and X.509 UTCTime and GeneralizedTime, with tests from each standard.
- Design brought up to date with the accepted pattern and preference work; open runtime and time-zone questions moved to a restored `PLAN.md`.
- Contract: proposed interchange formats for protocol dates (RFC 3339, JWT NumericDate, epoch milliseconds, HTTP-date, RFC 5322, ISO 8601 basic, X.509 UTCTime and GeneralizedTime) and proposed pattern additions for common human formats.
- README: responsibility and exclusions, provided and required capabilities, development commands, security and privacy, and links to every repository document.
- Resources: architecture rules re-pinned to the revision with Layer Standard §5.
- All planned work is complete, so `PLAN.md` is removed.
- Contract: pattern operations and the host-side preference pattern are described as accepted, not proposed; the public `ClockSettings`, `PatternKind`, `PatternOptions`, `ClockErrorCode` and `ClockError` types are listed; configuration validation is stated to run at app initialisation on server and client.

## 2026-11-06

- Added strict, explicit pattern formatting and parsing (`yyyy`, `yy` with an explicit century, `MM`, `dd`, `HH`, `mm`, `ss`, fractional seconds and quoted literals), with no pattern detection, rollover or inferred zones.
- Specified optional host-supplied presentation preferences from Configuration: Clock interprets and validates them but never queries Configuration; consumer tests use mocked resolved settings.

## 2026-11-05

- Accepted the development consumer integration after successful local and Git-backed CI tests, frozen installs, production builds, typechecks and composition-budget verification.
- Hardened public error handling and temporal edge cases, including injected providers, DST policies, year limits and nanosecond precision.

- Added Nuxt 4 layer configuration, a `useClock()` composable, explicit Nitro `useServerClock()` export and minimal consumer/acceptance tests.
- Began implementing the pure TypeScript clock core with strict parsing, time zones, DST resolution, arithmetic and contract tests; subsequent Nuxt/Nitro integration completed.
- Refined the proposed public contract: precision, strict parsing, arithmetic, DST policy, error shape and export paths. Implementation followed in subsequent changes.
- Drafted the proposed Clock Foundation design and standalone consumer contract. No implementation or release exists.
