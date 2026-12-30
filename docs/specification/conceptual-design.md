# Clock

Give every artefact one explicit, deterministic meaning for instants, civil dates and times, durations, intervals, time zones and daylight saving, so that no consumer invents its own date and time rules.

## 1. Purpose and ownership

Clock is the platform's temporal semantics service. Every artefact that records, compares, calculates, exchanges or presents time uses it. Typical consumers are Booking, Scheduler, Authentication, Billing, Logging, Reporting and Integrations. Its value is consistency: the same input, rules and source give the same result on the server and in the browser, and ambiguous or incomplete time is refused rather than guessed.

It solves recurring defects that otherwise appear independently in each consumer:

- dates silently read as midnight UTC;
- offsets mistaken for zones;
- daylight-saving gaps and overlaps resolved by accident;
- 24-hour blocks used where a calendar day was meant;
- inclusive and exclusive range ends mixed up;
- protocol timestamps written or read loosely;
- day and month buckets cut at UTC midnight instead of the reader's midnight;
- untestable reads of the system clock;
- inconsistent or inaccessible presentation of times.

| Who | Outcome Clock provides |
|---|---|
| Consuming artefacts and their developers | Typed, validated temporal values and operations, testable with an injected clock and a stable error vocabulary |
| Composition host | One composition step, a provider port for trusted time, settings resolved from Configuration and Profile, and an optional protected diagnostics route |
| Developers and operators | A diagnostics workspace showing what the server reads and how Clock interprets it, without changing anything |
| Administrators | Clock's display defaults, declared to Configuration and governed there |
| End users, indirectly | Times that read the same everywhere, name their zone when it matters, and are accessible |

Clock owns:

- the canonical temporal kinds, durations and intervals, with their encodings, ranges and precision;
- strict parsing and validation, explicit patterns and named protocol interchange formats;
- time-zone validity, conversion, zone descriptions, daylight-saving resolution and the supported zone list;
- calendar and elapsed arithmetic, calendar facts, period boundaries and rounding;
- locale-aware formatting of values, ranges, relative times and durations;
- reading the current instant from a supplied provider, and refusing when a required provider is absent or fails;
- runtime-reported rule provenance;
- its setting declarations, permission, error definitions, interface messages, help, diagnostics route and optional diagnostics workspace.

Clock owns no business records, preferences, tenant data, events or durable state. The headless semantic operations are essential. The Nuxt integration, server entry, diagnostics route, diagnostics workspace and setting declarations are optional parts that a host enables.

| Responsibility outside the artefact | Owner |
|---|---|
| Approving, applying and verifying the host UTC source; synchronisation, holdover, failover and assurance evidence (INF-05, CFG-07) | Infrastructure |
| Time-source health history, offset, drift and alerting | Observability |
| Supplying the trusted clock provider and assurance evidence to protected operations | Composition host |
| The minimum assurance a decision needs, and failing closed when it is not met | The protected domain operation (for example Authentication, Authorisation, Billing) |
| Which zone, jurisdiction, calendar rule, working days, holidays and disambiguation policy apply | Domain owner, Legal Compliance or Configuration as applicable |
| Deadline validity, expiry acceptance, reservations, attempts and their reconciliation after clock changes | Booking, Authentication, Message Queue and other domain owners |
| Recurrence rules, schedules and running due work | Scheduler |
| Storing and approving effective settings; personal locale and zone | Configuration; Profile |
| Date, time and zone input and display controls | UI, which uses Clock's operations |
| Translation of content and message catalogues beyond Clock's own | Localisation and the owning artefact |
| Monotonic elapsed timing for timeouts and performance intervals | Host runtime and consumer |
| Retaining original values, zone, policy and rule provenance as evidence | The record owner |
| Error projection, diagnostics delivery and accountable evidence | Error Normalisation, Logging and Audit through the caller |

Trust boundary: Clock interprets what it is given. A successful reading is not proof of synchronised UTC. A valid value is not proof of business truth, authenticity or permission. Browser or device time is never authoritative for access, expiry, legal or financial decisions.

Clock is a framework-independent semantic core with separable Nuxt, Nitro and presentation integrations (ADR-0009, ADR-0019). The core has no package dependency and needs no database, network, identity or provider lifecycle.

## 2. Functional design and lifecycle

### Temporal values

| Kind | Meaning | Canonical text | Invariant |
|---|---|---|---|
| Instant | An exact point on the UTC time line | `2026-11-05T14:30:00Z`, optional 1–9 fraction digits | Always explicitly `Z`; never local time |
| Date | A civil calendar date with no zone | `2026-11-05` | Never silently midnight UTC |
| Time | A civil time of day with no zone | `14:30:00`, optional fraction | Not an instant |
| Local date-time | A civil date and time with no zone | `2026-11-05T14:30:00` | Not an instant until resolved in a named zone |
| Zoned date-time | A civil date-time with its offset and named IANA zone (RFC 9557) | `2026-11-05T14:30:00+00:00[Europe/London]` | The offset must be valid for that zone at that instant |

Rules that apply to every kind:

- **Range.** Dates use the proleptic Gregorian calendar within years 0001–9999. The same range bounds every computed result.
- **Seconds.** Seconds are always present. Leap-second notation (`:60`) is rejected.
- **Precision.** Values keep up to nanosecond precision through every operation, and supplied precision is never rounded silently. Supplied text is preserved exactly. A computed result is written with the fewest fraction digits that represent it exactly.
- **Offsets.** Offsets are written as `±HH:MM`. A historical sub-minute offset is written rounded to the minute and is accepted when it matches after that rounding.
- **Exchange.** A value is exchanged as its kind plus its canonical text. Localised or patterned text is presentation only, never storage or interchange.

A **duration** is a signed amount of one category only:

- **Calendar durations** use years, months, weeks and days, for example `P1Y2M` or `-P3W`.
- **Elapsed durations** use hours, minutes and seconds, with up to nine fraction digits on the seconds, for example `PT36H` or `PT0.5S`.

Durations use ISO 8601 notation, with the leading sign of ISO 8601-2. Mixed durations such as `P1DT2H`, empty durations and fractions on any unit other than seconds are refused, because a mixed amount has no single meaning across a daylight-saving change. Components are not normalised: `PT90M` stays 90 minutes.

An **interval** is a half-open span `[start, end)` of two values of the same kind, written `start/end`. The kind is instant, date or local date-time. The start must not be after the end, and an equal start and end is a valid empty interval. Zoned spans are expressed as instant intervals, and times of day cannot form intervals because they wrap at midnight. Half-open intervals let adjacent periods share a boundary without overlapping or leaving a gap.

### Functions

| Function group | Behaviour and invariants | Result |
|---|---|---|
| Current time | `now` reads the current instant from the instance's provider. `today` gives the current date in a stated zone, or the default zone. `read` returns the instant with its source (`host-provider` or `system-clock`) and the fixed assurance `not-verified`, so evidence records can state where a reading came from. Without a provider the runtime system clock is used and reported as `system-clock`. A provider-required instance refuses a missing provider at creation and never substitutes system or browser time when the provider fails or returns an invalid reading. Providers are scoped to an instance, request or test; there is no mutable global or production override. | Instant, date or reading, or a provider failure |
| Strict parsing and validation | Accept only the canonical form of the requested kind, duration or interval. There is no coercion, no trimming, no inferred offset or zone, and no free-text guessing. The boolean validation form never throws. | Typed value or failure |
| Explicit patterns | One locale-independent token grammar for dates, times and local date-times, shared by parsing and formatting. It covers padded and unpadded numbers, English month and weekday names, the 12-hour clock, quoted literals and optional seconds. A weekday must agree with its date. A two-digit year needs an explicit century and never uses a sliding pivot. Lossless patterns round-trip; lossy patterns are presentation only. Instants and zoned values are not pattern kinds. | Value or string, or failure |
| Protocol interchange | Read and write the timestamp forms that platform protocols require: RFC 3339, JWT NumericDate (RFC 7519), epoch milliseconds, HTTP-date including its obsolete forms (RFC 9110), RFC 5322, ISO 8601 basic, and ASN.1 UTCTime and GeneralizedTime (RFC 5280). Every format resolves to an exact instant, and input without an offset is rejected. Output uses the strictest form. RFC 3339 preserves supported fractional precision. NumericDate and epoch milliseconds encode the greatest integral epoch second or millisecond not later than the instant, including before 1970. HTTP-date, RFC 5322, ISO basic and both ASN.1 formats discard sub-second precision towards the past. This representation rule is distinct from elapsed difference and duration totals, which truncate towards zero; it confers no business validity. Two-digit years follow the standard's own rule. Validating a representation does not establish its authenticity. | Instant or protocol value, or failure |
| Durations | Parse, validate and serialise. Negate. Total an elapsed duration in a stated elapsed unit, truncated towards zero. Compare two elapsed durations. Calendar durations have no fixed length, so totalling or comparing them is refused as incompatible. | Duration, integer or ordering, or failure |
| Intervals | Parse, validate and serialise. Test whether an interval contains a value of its kind (start inclusive, end exclusive). Test whether two intervals overlap, meaning they share any point; empty intervals overlap nothing. Intersect two intervals, giving their common span or an explicit none. Measure length: an elapsed duration for instants and local date-times, a whole number of days for dates. | Interval, boolean, length or none, or failure |
| Calendar facts and periods | Give a date's calendar facts: ISO weekday, ISO week-year and week, day of year, days in month and year, and leap year. Give the period containing a value as an interval, for day, week, month, quarter or year. Weeks start on the stated first day of week, which defaults to Monday under ISO 8601. Give a civil day in a zone as an instant interval from its first instant to the next day's first instant, which may start at a time other than midnight and has the actual elapsed length dictated by the zone rules (including fractional-hour changes). A wholly skipped civil date is an empty interval at the first instant of the next existing civil date; adjacent civil-day intervals share boundaries. Round a time, local date-time or instant to a unit from hour down to nanosecond, by floor, ceiling or half-expand. Instants are rounded on the UTC time line. | Facts, interval or value, or failure |
| Formatting and serialisation | Locale-aware output for an explicit or default locale, zone, hour cycle, display calendar and style. Ranges are formatted with shared fields collapsed (`14:00–15:30`). Relative time is formatted against a stated reference value (`3 days ago`, `in 2 hours`). Durations are formatted in long, short, narrow or digital style. Clock also writes the HTML `datetime` attribute value: zoned values without their bracketed zone, other kinds and durations as canonical text. Canonical serialisation returns a validated value's text. No result depends on the runtime's own zone or locale. | String, or failure |
| Time-zone interpretation | Validate an exact, case-sensitive IANA name. `UTC`, `Etc/*` and links are kept as given. Return one versioned, immutable common zone inventory, identical on every supported runtime. The implementation publishes its exact names and source IANA release; inventory updates require evidence that every supported runtime recognises every listed name. A runtime missing a listed name is unsupported and is refused at import, rather than silently shortening the list. Validation of a zone outside that inventory remains runtime-specific and does not guarantee cross-runtime availability. Convert an instant to a zone and back without changing the instant. Resolve a local date-time in a named zone: a daylight-saving gap or overlap is refused by default, and `earlier`, `later` or `compatible` resolves it only when the caller states that policy. Describe a zone at an instant: its offset and its localised long, short and generic names. Give the next or previous offset transition after an instant, or an explicit none. Report the runtime's own zone as a validated hint, or none when it is not an IANA name. A hint is never applied automatically. A zone is never inferred from an offset. | Value, description, list, instant, hint or boolean, or failure |
| Arithmetic and comparison | Calendar amounts apply to dates. Elapsed amounts apply to instants and times. Local date-times take one category per call. On zoned values, calendar amounts move local fields in the named zone and elapsed amounts move the instant. Month-end overflow clamps. Amounts are signed integers, or a duration of the matching category; empty, fractional or mixed amounts are refused. Comparison requires the same kind, and zoned values compare by instant. Elapsed difference and midpoint use exact elapsed time between instants or zoned values, truncated to whole units. Calendar difference between dates counts the largest whole number of years, months, weeks or days that can be added to the earlier date, with clamping, without passing the later date, and is negative when the second date is earlier. A civil-day deadline is calendar arithmetic in the zone the rule is read in, never a multiple of 24 hours. | Value, ordering or integer, or failure |
| Rule provenance (CLK-01) | On the server, report the runtime, engine, ICU and tzdb versions the runtime itself reports. Resolve a local date-time while retaining the original local intent, zone, policy, zoned result, instant and those versions. Unknown versions are explicitly null. | Provenance record, or unsupported-operation failure off the server |
| Diagnostic sample | On the server, return the current reading and its source, the assurance `not-verified`, the effective presentation preferences and whether the host resolved them, the zone list and rule provenance. Host-supplied patterns are validated before they are returned. | Sample, or failure |

**Locale resolution.** A requested locale must be a valid BCP 47 tag. It is matched against the runtime's supported locales by removing subtags from the end until one matches. If nothing matches, the configured default locale is used, and failing that `en-GB`. Formatting operations report the locale they actually used. Explicit hour cycle and display calendar settings take precedence over the `-u-hc` and `-u-ca` extensions of a tag. A numbering-system extension (`-u-nu`) is honoured.

**Display calendars.** Supported for presentation only: `gregory` (the default), `buddhist`, `japanese`, `roc`, `persian`, `hebrew` and `islamic-umalqura`. Parsing, arithmetic, calendar facts and periods always use the ISO calendar.

**Relative time.** By default the unit is chosen automatically.

- **Instants** use seconds below a minute, minutes below an hour, hours below a day, and days otherwise.
- **Dates** use days below a week, weeks below a calendar month, months below a calendar year, and years otherwise. These use the calendar difference.

The magnitude is truncated towards zero. A stated unit overrides the automatic choice. Numeric style `auto` allows phrases such as `yesterday`.

**Determinism.** Every function except current time, today, the runtime zone hint and the diagnostic sample is deterministic for identical inputs, rules and locale data. Canonical values, explicit patterns, protocol encodings, arithmetic and resolution retain exact semantic parity. Native locale display text may differ across supported runtime CLDR versions: spacing, punctuation, translated zone names and calendar field ordering are presentation differences, not changes to the represented value. Verify each localised result against the same runtime's native formatter with the declared inputs and options; do not require byte-identical display strings across different CLDR data. Offsets, selected zones, resolved locales and calendar/instant calculations remain semantic results, and a disagreement in them is an incompatibility. Protocol parsing reads the clock only for HTTP-date's two-digit years, so an injected provider makes it deterministic too. The calendar-difference clamping rule is a calculation rule, not legal effect. For example, it counts 29 February 2000 to 28 February 2001 as one year. A jurisdiction that dates an anniversary differently applies its own rule.

### Trusted time and clock changes

<a id="final-completeness-review--eight-concerns-resolved-17-november-2026"></a>
<a id="owner-approval-and-ntp-governance-clarification-17-november-2026"></a>
<a id="approved-utc-source-classification-and-geographic-selection-17-november-2026"></a>
<a id="approved-invariant--utc-authority-and-local-civil-time-17-november-2026"></a>

- **UTC authority (P-CLK-05, CLK-02, CLK-03).** Authoritative readings come from a verified, approved UTC source that Infrastructure synchronises and assures. The host supplies the reading through the synchronous provider port, and supplies the assurance evidence separately. Clock makes no NTP request, runs no synchroniser and certifies nothing. The protected operation checks the evidence against its own threshold. When the provider or assurance is missing, stale, unverified or insufficient, the operation fails closed or follows a bounded holdover policy its owner permits. Pure operations remain available throughout an outage.
- **Civil time.** The selected IANA zone interprets UTC for local civil time. It never selects, replaces or authenticates the UTC source, and the source's location never determines anyone's zone.
- **Wall clock versus elapsed time (CLK-04).** Instants are wall-clock UTC and may step forwards or backwards after correction, suspend or migration. Elapsed difference measures between supplied instants and is not a monotonic timer. Clock offers no monotonic interval or persistent elapsed deadline; consumers use their runtime's monotonic facility. A backwards step never revalidates an expired credential. A forwards jump never by itself justifies an irreversible action. Owners reconcile missed or late work.
- **Rule changes (CLK-01).** Zone rules come from the runtime's IANA data. That data must be release 2024b or later. Supported runtimes must recognise the common zone inventory and agree on the temporal semantics exercised by the declared compatibility fixtures. Native rule releases need not have the same version label; differing offsets, transitions or resolution results are incompatibilities, never permitted display-text variation. Rules published later apply only once the runtime is updated. Provenance is what the runtime reports, not an independently verified identity. Clock keeps no historical rule archive and does not replay a past resolution after a rule change. Record owners keep the original local intent, zone, policy, rule provenance and instant, and re-evaluate future local-time commitments under their own policy. Browser-side provenance is not offered, because browsers do not report their tzdb release.
- **Calendars.** Clock calculates only the stated temporal operation. It never infers holidays, working days or which deadline is legally effective.

### Lifecycle and operation

Each call validates, transforms and returns, or fails without a partial result. Clock instances are immutable. Settings are validated when an instance or the Nuxt application starts, on both server and client, so invalid settings fail before rendering or hydration. A settings change takes effect for instances created afterwards; existing instances keep the settings they were created with. There is no background activity and nothing to drain or release at shutdown.

| Limit | Value | When exceeded |
|---|---|---|
| Canonical, patterned, protocol, duration and interval text | 256 characters, checked before parsing | `CLOCK_INVALID_INPUT` |
| Pattern | 128 characters | `CLOCK_INVALID_PATTERN` |
| Zone name; locale tag | 64 characters each | `CLOCK_INVALID_TIME_ZONE`; `CLOCK_INVALID_CONFIG` |
| Supplied value or duration component | Values in years 0001–9999; component magnitudes at most 9,999 years, 119,988 months, 521,722 weeks, 3,652,059 days, 87,649,416 hours, 5,258,964,960 minutes or 315,537,897,600 seconds (including fraction) | `CLOCK_INVALID_INPUT` |
| Computed result | Years 0001–9999 | `CLOCK_OUT_OF_RANGE` |
| Locale formatter cache | 256 entries for each runtime, least recently used evicted | Evicted entries are rebuilt; results are unchanged |

| Operational concern | Requirement | Failure and recovery |
|---|---|---|
| Performance | All work is synchronous, uses no input-dependent backtracking, and parses in time linear in the input length. On the CI reference runner, after warm-up: <br>• any operation on maximum-length input completes within 1 ms at the 99th percentile; <br>• 100,000 mixed parse, format and convert operations complete within 5 s on one thread; <br>• the zone list returns within 50 ms on first use and is reused afterwards; <br>• the diagnostics route spends at most 100 ms in Clock, excluding host ports. | Inputs over a limit fail before any work is done; there is no retry |
| Caching | The only caching is the formatter cache and the fixed zone list, held in memory. Cache keys contain only settings, never values or viewers, so sharing them across requests and tenants discloses nothing. | No external cache is used, so there is nothing to invalidate or lose |
| Concurrency | No shared mutable state other than the formatter cache, which is safe for concurrent use. Instances and providers are independent per request. | Not applicable beyond isolation |
| Runtime support | Server and browser runtimes with native Temporal (ECMA-262), `Intl` (ECMA-402) including duration formatting, and IANA data, as stated in the public contract | Importing on an unsupported runtime fails immediately with a message naming the supported runtimes. This is the only failure that precedes operations, and it is not a Clock error |
| Server and browser parity | Exact canonical/semantic results and common zone inventory. Native locale text is checked against each runtime's own formatter; text differences alone are permitted. SSR-produced display strings and values are retained during the first client render, then client recalculation may occur after hydration | Semantic disagreement is unsupported. Do not recompute differing native text during hydration or suppress hydration errors |

**Not Applicable — CDC-07, CDC-10:** Clock owns no records or stores. It therefore has no schema, migration, retention, backup, restoration, reconciliation, events, outbox, scheduled or asynchronous work. No storage register is required. **CDC-38:** there is no search, report, read model or derived view; the only caching is the formatter cache and zone list described above.

## 3. Public interfaces

<a id="idealised-public-input-interfaces-conceptual-contract"></a>

The root `CONTRACT.md` of `nuxt-layers/clock` publishes these interfaces with exact exports and signatures, and it must not narrow them. This design and that contract are the canonical records from which the implementation is built; existing source code is not a reference. The `en-GB` message catalogue, help topics and setting declarations are source resources kept with them.

| Model | Fields and constraints |
|---|---|
| Temporal value | `kind`: one of the five kinds; `value`: canonical text of that kind. Both are required. |
| Duration | `category`: calendar or elapsed; `text`: canonical ISO 8601 duration. |
| Interval | `kind`: instant, date or local date-time; `start` and `end`: canonical values of that kind, with start not after end. |
| Reading | `instant`; `source`: `host-provider` or `system-clock`; `assurance`: always `not-verified`. |
| Clock settings | All optional: `locale` (BCP 47), `timeZone` (IANA), `hourCycle` (`h11`, `h12`, `h23` or `h24`), `firstDayOfWeek` (1–7, Monday = 1), `calendar` (a display calendar). |
| Display options | Clock settings, plus optional `dateStyle` and `timeStyle` (`full`, `long`, `medium` or `short`), and for durations `style` (`long`, `short`, `narrow` or `digital`). |
| Disambiguation | `reject` (the default), `earlier`, `later` or `compatible`. |
| Amount | Signed integers in calendar units or in elapsed units, never both; or a duration of one category. |
| Clock provider | The ADR-0012 structural port: a synchronous `now()` returning a canonical instant. |
| Calendar facts | ISO weekday 1–7; ISO week-year and week 1–53; day of year; days in month; days in year; leap year. |
| Zone description | `zone`; `offset` as `±HH:MM`; localised `longName`, `shortName` and `genericName`; `locale` actually used. |
| Rule provenance | `runtime`; engine version; ICU version or null; tzdb version or null; `evidence`: `runtime-reported`. |
| Provenanced resolution | Local date-time, zone, disambiguation, zoned result, instant and rule provenance. |
| Presentation preferences | `locale`, `timeZone`, `hourCycle`, `firstDayOfWeek`, `calendar`, and `datePattern`, `timePattern` and `dateTimePattern`. These are the resolved effective values, all required. |
| Diagnostic sample | Reading; presentation preferences; `preferenceSource`: `host-resolved` or `clock-defaults`; zone list; rule provenance. |

| Interface | Typed operations | Input → Output |
|---|---|---|
| `current-time` | create clock, create provider-required clock, now, today, read | Settings and provider → clock; clock → instant, date in a zone, or reading |
| `temporal-validation` | parse, is valid, parse with pattern, is valid time zone | Kind and text, or pattern and text → value or boolean |
| `temporal-formatting` | format, format with pattern, format range, format relative, format duration, HTML `datetime` value, serialise | Value, range, duration or reference and options → string |
| `temporal-interchange` | parse interchange, format interchange | Named format and text or number ↔ instant |
| `time-zone-interpretation` | to zone, to instant, resolve local, list time zones, describe zone, transition, runtime zone hint | Instant, local date-time, zone, policy or direction → value, description, list, instant, hint or none |
| `temporal-arithmetic` | add, compare, difference, calendar difference, midpoint | Values, amount and unit → value, ordering or integer |
| `durations-and-intervals` | parse, validate and serialise duration and interval; negate, total and compare durations; contains, overlaps, intersect, length | Durations, intervals and values → duration, interval, integer, boolean, ordering or none |
| `calendar-periods` | calendar facts, period of, civil day in zone, round | Value, unit, zone, first day of week and rounding mode → facts, interval or value |
| `rule-provenance` | runtime rule provenance and provenanced local resolution (Node server, including independent workers; existing request-bound interface retained) | Local date-time, zone and policy → provenanced resolution |
| `diagnostic-sample` | read diagnostic sample (server only) | Optional host-resolved preferences and provider → diagnostic sample |
| `diagnostics-api` | `GET /api/clock/diagnostics` | See below |
| `settings-declaration` | Clock's setting declarations for Configuration | Declaration resource |
| `error-definitions` | error catalogue, failure normalisation | Clock failure, context and disclosure → normalised error view |

The framework-independent entry, Nuxt composable bound to effective settings and existing server entry retain their existing operations and results. Request-dependent server clock factories, existing server provenance functions, diagnostic sample and diagnostics route execution remain restricted to server request handling; calling them elsewhere fails with `CLOCK_UNSUPPORTED_OPERATION`. Portable operations re-exported from a server entry remain portable in server runtimes. In addition, publish an independent Node-only provenance entry that reports the same actual runtime rule metadata and resolves local intent with that provenance, without Nuxt, Nitro, an HTTP request, caller identity or persistent state. It accepts the same local date-time, zone and explicit disambiguation and returns the same provenanced resolution, using the same strict semantics and error vocabulary. It must not report browser provenance, UTC assurance or historical rule replay. Consumers such as Scheduler can bind this operation directly in trusted background workers; absent or indeterminate required rule provenance holds affected planning. Retain existing server signatures and context restrictions unchanged; no compatibility break. Importing declarations or constructing a route binding does not require an active request. All operations except the diagnostics route need no permission. Every operation returns new values and changes no state, so calls are idempotent and safe to repeat.

### Diagnostics route

The route is opt-in. The host enables it through `clock.diagnostics.route` and composes Clock's source-owned protected route declaration (method/path, permission, resource, response/error contract and sample handler) using the reusable application composition boundary. That boundary independently resolves the verified caller and Authorisation decision before invoking the handler with the bound current authority and effective presentation preferences. Clock supplies the complete reusable declaration and handler; no per-host diagnostic security implementation or reverse IAM provider call within Clock. If the enabled route lacks a conforming protected binding, startup fails with `CLOCK_INVALID_CONFIG`; no unprotected route is registered. The host supplies a clock provider and optional verified preferences.

| Method and path | Typed operation | Permission | Request | Responses |
|---|---|---|---|---|
| `GET /api/clock/diagnostics` (and `HEAD`) | read diagnostic sample | `clock.diagnostics.read` on resource `clock:diagnostics` | No query or body; any supplied query or body is ignored. Preferences come only from the host resolver. | `200`: the diagnostic sample. <br>`401` `CLOCK_UNAUTHENTICATED`: no caller. <br>`403` `CLOCK_FORBIDDEN`: access denied. <br>`503` `CLOCK_AUTHORISATION_UNAVAILABLE`: the decision could not be obtained. <br>`503` `CLOCK_PROVIDER_UNAVAILABLE`: the provider failed. <br>`405` `CLOCK_UNSUPPORTED_OPERATION` with `Allow: GET, HEAD`: any other method. <br>`500`: an unclassified fault, with the generic fallback. |

Every response carries `Cache-Control: no-store`. The protected composition boundary resolves caller first and decision second and fails closed on absent, failed, expired or negative authority. The Clock handler verifies the bound invocation for the current request, permission, resource and positive decision; no callback into Authentication, Authorisation or IAM Integration. The reusable composition boundary owns current authority resolution and expiry checks. Clock refuses an absent or invalid binding and a non-positive decision; it does not interpret credential lifetimes. It never returns a partial sample. Error bodies use the default safe projection from Error Normalisation. Safe/idempotent requests may retry `503` after a pause. Host request limits apply. The sample is a server-only internal-service operation; any user-facing exposure, including a typed endpoint, must use the same protected permission and current authority. Pure temporal operations remain independent of IAM.

### Errors

Failures raise a typed Clock error carrying a stable code and safe structured parameters; raw runtime exceptions never cross the interface. Clock publishes one immutable source catalogue (source `clock`, with a revision token) conforming to the [Error Normalisation](../../libraries/error-normalisation/stateless-library-record.md#3-public-interfaces) schema. It also publishes a helper that passes a Clock failure, caller context and caller-authorised disclosure to Error Normalisation.

Parameters and raw messages are never projected. An exception that is not a Clock error stays unclassified and uses the shared fallback. Retry advice is advisory and never authorises fallback time. Message keys take the form `clock.error.<code without the CLOCK_ prefix, in kebab case>`, and `clock.error.unknown` covers unclassified faults.

| Code | Condition / category | Outcome and retry | Disclosure |
|---|---|---|---|
| `CLOCK_INVALID_CONFIG` | Invalid settings or options, a missing required provider, or a route enabled without its ports / invalid | Rejected; no | Generic by default |
| `CLOCK_INVALID_PATTERN` | Malformed, contradictory or oversized pattern / invalid | Rejected; no | As above |
| `CLOCK_INVALID_INPUT` | Text or value that does not match the requested kind, duration, interval or format, is oversized, or has supplied values outside the year range / invalid | Rejected; no | Input never disclosed |
| `CLOCK_INVALID_TIME_ZONE` | Zone name passed to an operation and not accepted as an IANA zone / invalid | Rejected; no | As above |
| `CLOCK_AMBIGUOUS_LOCAL_TIME` | Local time occurs twice and the policy is `reject` / conflict | Rejected; no, unless the caller chooses a policy | As above |
| `CLOCK_NONEXISTENT_LOCAL_TIME` | Local time falls in a gap and the policy is `reject` / invalid | Rejected; no, unless the caller chooses a policy | As above |
| `CLOCK_INCOMPATIBLE_TYPES` | Operands the operation does not combine, including totalling or comparing calendar durations / invalid | Rejected; no | As above |
| `CLOCK_UNSUPPORTED_OPERATION` | Unsupported unit, amount, format, calendar or method, or a server-only operation outside the server / invalid | Rejected; no | As above |
| `CLOCK_OUT_OF_RANGE` | A computed result would fall outside years 0001–9999 / invalid | Rejected; no | As above |
| `CLOCK_PROVIDER_UNAVAILABLE` | The supplied provider failed or returned no valid instant / unavailable | Failed, no reading; retry when the provider recovers | As above |
| `CLOCK_UNAUTHENTICATED` | The diagnostics route has no caller / unauthenticated | Rejected; retry after signing in | As above |
| `CLOCK_FORBIDDEN` | The access decision denies `clock.diagnostics.read` / forbidden | Rejected; no | As above |
| `CLOCK_AUTHORISATION_UNAVAILABLE` | The caller or decision port failed / unavailable | Failed closed; retry when the port recovers | As above |

An unrecognised disambiguation option fails with `CLOCK_INVALID_CONFIG`; a kind outside the explicit pattern API fails with `CLOCK_INVALID_PATTERN`. An explicitly supplied but absent or non-callable diagnostic provider fails with `CLOCK_PROVIDER_UNAVAILABLE` (HTTP 503); an omitted optional diagnostic provider permits an ordinary system-clock reading. A required clock factory without a callable provider fails with `CLOCK_INVALID_CONFIG`. An invalid setting, including a zone, fails with `CLOCK_INVALID_CONFIG`, whether given to an instance factory, a composable, the Nuxt application or a settings validator; `CLOCK_INVALID_TIME_ZONE` is only for a zone name passed to an operation. A provider failure is distinct from invalid caller input. Clock reports it as `CLOCK_PROVIDER_UNAVAILABLE` itself rather than relying on the caller to classify it. The code establishes only that no reading was obtained; it never qualifies assurance.

## 4. Roles, permissions and data protection

Clock owns no principals, roles or tenant scope and makes no access decision of its own. It declares one permission:

| Permission | Resource | Grants | Risk and effect |
|---|---|---|---|
| `clock.diagnostics.read` | `clock:diagnostics` | Reading the diagnostic sample through the route, and therefore using the diagnostics workspace | Low. Read-only; discloses server time, runtime and rule versions and the viewer's own effective preferences. It is suitable for operators and developers. |

Authorisation decides the permission for the caller's active tenant and assignments; Clock does not restrict which roles may hold it. No step-up or recent authentication is required, because the route changes nothing. When identity or the decision cannot be established, the route fails closed (§3). All other operations are pure. Callers authenticate and authorise their own use of them, choose and protect the provider, and treat temporal input as untrusted.

Tenancy: Clock holds no tenant data. The host resolves tenant, group and viewer settings and passes them per request. Instances are per request, so one tenant's settings or provider never reach another. Cache keys contain settings only, and no operation operates across tenants.

Integrity controls:

- strict validation without coercion;
- bounded input with linear-time parsing;
- refusal instead of guessing zones, offsets or daylight-saving resolution;
- no substitution of system or browser time for a required provider;
- per-instance providers;
- values returned as data, never executed or rendered as markup;
- message overrides limited to `clock.*` string entries, with parameters inserted as text;
- `no-store` diagnostics responses, with simulations kept in the browser.

There are no secrets or cryptography. If the route's ports are missing, the route is not registered (§3).

Privacy: Clock retains no input or output and emits no telemetry. Times, zones and locales linked to people may be personal data, and consumers own lawful processing, disclosure and retention. The runtime zone hint is used only to suggest a preference to the viewer it describes. Effective preferences are passed only for the authorised viewer, never into shared or public configuration. Logged failures use codes, not values.

**Not Applicable — CDC-16 (legal), CDC-18:** Clock reaches no legal conclusions and holds no policy, commercial or procedural authority; it calculates only what the caller specifies. **CDC-17:** Clock writes no logs, metrics or audit records and has no logger port. Every failure is returned to the caller, which logs the stable code through Logging using Clock's catalogue. Diagnostics reads are low-risk reads that need no audit, and the host may audit them under its own policy. Health and drift of the time source are recorded by Infrastructure and Observability.

## 5. Dependencies and composition

| Dependency or contribution | Public contract / resource | Required or optional | Behaviour when unavailable or failing |
|---|---|---|---|
| Runtime | Native Temporal, `Intl` including duration formatting, and IANA data release 2024b or later | Required | Import refused on unsupported runtimes |
| Error Normalisation | Canonical catalogue type and normalisation contract | Required for the catalogue (design and type); at runtime only for the helper and route errors | Core operations unaffected |
| Host clock provider | ADR-0012 clock port | Optional in general use; required for authoritative current time | The system clock is used and reported as `system-clock`; a provider-required instance refuses |
| Authentication and Authorisation | Verified caller and resource decision inputs at the protected application composition boundary, under the [directed IAM authority model](../../compositions/iam-integration/compositions-record.md#directed-authority-model) | Required for enabled route, not Clock service dependencies | Startup refuses unprotected route; invalid or unavailable authority fails closed |
| Infrastructure UTC assurance | `utc-assurance` resource (requirement kind `utc-synchronisation`), consumed by the host and the protected operation, not by Clock | Required only for authoritative mode | Protected operations fail closed; Clock unaffected. Infrastructure currently publishes it for the Desktop development environment only |
| Configuration | `setting-declaration`, to which Clock contributes its declarations; effective values reach Clock from the host | Optional | Clock defaults or host values apply |
| Profile and host | Viewer locale and zone, resolved by the host into presentation preferences | Optional | Tenant or Clock defaults apply |
| UI and Theme Manager | `component-library`, `effective-theme` | Optional; diagnostics workspace only | Headless Clock unaffected; the workspace is not rendered without them |
| Help and message resources | Native resources contributed under ADR-0011 | Contribution only | No Help or message runtime is required |

Clock imports none of its consumers. It never queries Configuration, Profile, Identity, Observability or Infrastructure; the host composes them, keeping dependencies acyclic (ADR-0016).

### Settings

Clock declares these settings in namespace `clock` to Configuration's setting declaration. The same declaration is published as a resource, so that Configuration and Clock validate identically.

| Setting | Type / default | Scopes | Validation |
|---|---|---|---|
| `clock.locale` | BCP 47 tag / `en-GB` | Deployment, tenant, group; viewer through Profile | Valid tag of at most 64 characters |
| `clock.timeZone` | IANA zone / `UTC` | As above | Valid zone. This is a presentation and date default only, never a rule's jurisdiction |
| `clock.hourCycle` | `h11`, `h12`, `h23` or `h24` / `h23` | As above | Enumerated |
| `clock.firstDayOfWeek` | 1–7 / `1` (Monday) | As above | Integer |
| `clock.calendar` | Display calendar / `gregory` | As above | One of the supported display calendars |
| `clock.datePattern`, `clock.timePattern`, `clock.dateTimePattern` | Pattern / `dd/MM/yyyy`, `HH:mm:ss`, `dd/MM/yyyy HH:mm:ss` | As above | Valid lossless or presentation pattern of its kind |
| `clock.diagnostics.route` | Boolean / `false` | Deployment only | Requires independently composed protected route binding; no Clock-to-IAM provider calls |

Configuration accepts only lower-case hyphenated keys of one namespace segment and one name segment, so the host registers and resolves each setting under its Configuration key. Clock's setting keys and API are unchanged, and the host passes each value to Clock's validator under the Clock key.

| Clock key | Configuration key |
|---|---|
| `clock.locale` | `clock.locale` |
| `clock.timeZone` | `clock.time-zone` |
| `clock.hourCycle` | `clock.hour-cycle` |
| `clock.firstDayOfWeek` | `clock.first-day-of-week` |
| `clock.calendar` | `clock.calendar` |
| `clock.datePattern` | `clock.date-pattern` |
| `clock.timePattern` | `clock.time-pattern` |
| `clock.dateTimePattern` | `clock.date-time-pattern` |
| `clock.diagnostics.route` | `clock.diagnostics-route`, a locked deployment value |

Precedence, highest first:

1. an option passed to a call;
2. the instance's settings;
3. the viewer's Profile value;
4. group, then tenant, then deployment values from Configuration;
5. Clock's default.

The host resolves this order and passes the effective values; Clock does not query any of these sources. All settings are non-sensitive, and none is a secret or needs network access.

- **Changing settings.** Configuration governs who may change tenant and group values. The deployment value for `clock.diagnostics.route` is set by whoever controls the deployment.
- **Applying changes.** Changes apply to instances created after the change takes effect, which in practice means the next request or page load.
- **Invalid or missing values.** An invalid value fails with `CLOCK_INVALID_CONFIG` on server and client and is never partly applied. A missing value falls through to the next level of precedence. If Configuration is unavailable, the host passes the values it already has or Clock's defaults.

### Composition

A host composes Clock with one documented operation. That operation extends the host with the Clock layer and sets the default settings, within the ADR-0012 50-line ceiling. Enabling diagnostics adds:

- the route setting;
- the two ports;
- an optional preference resolver;
- mounting the workspace where the host chooses;
- composing UI and Theme Manager.

The framework-independent entry is usable directly without Nuxt. Clock declares its optional host UTC requirement in `infrastructure-requirements.json` without provisioning anything.

**Not Applicable — CDC-23:** there are no migrations, readiness service, shutdown or recovery lifecycle beyond startup validation.

## 6. Presentation, help and internationalisation

Clock is headless by default (ADR-0009, P-CLK-03). It supplies no business pages, navigation, date picker or preference editor:

- input and display controls belong to UI;
- preference editing belongs to Configuration and Profile presentation;
- the time-synchronisation operator page belongs to Infrastructure.

Consumer screens using Clock must:

- mark machine-readable times with the HTML `datetime` value;
- name the zone wherever another reader could see a different date;
- handle daylight-saving ambiguity explicitly;
- use the server's resolved settings and retain its rendered temporal values/text for the first client render; native client recalculation happens only after hydration.

### Clock diagnostics

One optional, embeddable diagnostics workspace for developers and operators. The host chooses its placement and navigation entry, and shows the entry only to holders of `clock.diagnostics.read`. It follows the Presentation Standard operational workspace reference, of which it forms part.

| Aspect | Requirement |
|---|---|
| Purpose | Inspect the server's current reading and its provenance, preview presentation settings, and verify Clock semantics without changing anything. |
| Overview | Server UTC, the time in the selected zone, and a separately labelled browser time with its difference from the server. |
| Preferences | Locale, zone search and selection, hour cycle, first day of week, display calendar and the three patterns, with formatted and parsed previews. Also the selected zone's description and next transition. |
| Assurance | Source, the `not-verified` label with where assurance lives, and the runtime rule provenance. |
| Verification facilities | Daylight-saving gap and overlap resolution under each policy; calendar and elapsed arithmetic; durations, intervals, periods and relative formatting; protocol interchange round trip; provider failure and recovery. |
| Sample states | `checking` (no sample yet), `observed` (the latest refresh succeeded), `stale` (the latest refresh failed after an earlier success; the old values stay visible but are marked stale and never shown as current) and `unavailable` (no sample has been obtained). A `401` or `403` response shows a no-access state with no values. |
| Interaction | The sample refreshes after hydration and then every 5 seconds while the workspace is visible, plus on demand. Edits, previews and simulated failures stay in the browser and are discarded on reset or removal. Nothing is saved and no source is changed. Invalid entries show inline localised guidance beside the field, and the previous valid preview remains. |
| Quality | Container-responsive layout; keyboard and assistive-technology operation with announced state changes; light and dark modes; WCAG 2.2 AA. |
| Extension | Two host slots: `toolbar`, shown in every state including no access, so it must carry no restricted content; and `infrastructure-assurance`, for a host-authorised Infrastructure panel, not shown without access. |
| Public operations | `diagnostics-api` (or a host route the `endpoint` property names) and the client-side operations of §3. |
| Help and messages | Contexts `clock.diagnostics`, `.overview`, `.preferences`, `.assurance` and `.facilities`; messages `clock.diagnostics.*` and `clock.error.*`, with optional host overrides of `clock.*` keys. |

### Help

| Context / topic | Audience and access | Required coverage | Locale / contribution constraints |
|---|---|---|---|
| `clock.diagnostics` and its section contexts | Holders of `clock.diagnostics.read` | <br>• what each section shows <br>• why a reading is not verified, and where assurance lives <br>• daylight-saving policies <br>• calendar versus elapsed time <br>• half-open intervals and periods <br>• protocol formats <br>• stale, unavailable and no-access states | `en-GB` initially. Source-owned `help/` resources contributed under ADR-0011, with no Help dependency |

Developer documentation is the root `CONTRACT.md`, which the Clock repository owns and maintains with each contract revision. Following ADR-0012 sections, it contains:

- the composition example;
- settings and precedence;
- every export with its inputs, outputs and error codes;
- limits and supported runtimes;
- the permission and route;
- the deadline, interval and display rules a consumer would otherwise discover by failing.

Headless use needs no native help.

### Interface messages

| Message key / key family | Usage and coverage | Approved parameters | Locale / formatting constraints |
|---|---|---|---|
| `clock.error.*` | One key per error code in §3, plus `clock.error.unknown` | None from failure parameters | `en-GB` initially. Falls back from the requested locale to its language, then to `en-GB`, then to the key itself |
| `clock.diagnostics.*` | Every heading, label, state, badge, guidance and result text in the workspace | Named, typed values only (for example zone, format, unit) | No hard-coded interface text; accessible wording. Dates and times are formatted by Clock in the effective locale; text direction follows the locale |

Clock's catalogue holds interface messages only. Formatted temporal output, including relative-time and duration phrases, comes from the runtime's CLDR data for the resolved locale, not from the catalogue. English month and weekday names in patterns and protocol formats are fixed by design and are not interface text. Content translation is out of scope (Localisation).

## 7. Acceptance criteria

Apply the [Architecture](../../standards/architecture-standard.md), [Capability](../../standards/capability-standard.md), [Engineering](../../standards/engineering-standard.md), [Nuxt Layer](../../standards/nuxt-layer-standard.md), [Composition](../../standards/composition-standard.md), [Identity and Access](../../standards/identity-and-access-standard.md), [Security](../../standards/security-standard.md), [Privacy](../../standards/privacy-standard.md) and [Presentation](../../standards/presentation-standard.md) standards.

The governing external standards are:

- [RFC 3339](../../../RESOURCES.md#rfc-3339), [RFC 9557](../../../RESOURCES.md#rfc-9557), [RFC 9110](../../../RESOURCES.md#rfc-9110) and [RFC 5322](../../../RESOURCES.md#rfc-5322);
- RFC 7519 and RFC 5280;
- [ISO 8601-1](../../../RESOURCES.md#iso-8601-12019) and [ISO 8601-2](../../../RESOURCES.md#iso-8601-2-2019);
- [ECMA-262](../../../RESOURCES.md#ecma-262) Temporal and [ECMA-402](../../../RESOURCES.md#ecma-402);
- the [IANA Time Zone Database](../../../RESOURCES.md#iana-time-zone-database);
- [BCP 47](../../../RESOURCES.md#bcp-47) and [Unicode CLDR](../../../RESOURCES.md#unicode-cldr);
- the [HTML](../../../RESOURCES.md#whatwg-html) `time` element;
- [WCAG 2.2](../../../RESOURCES.md#wcag-22).

| Gate | Outcome / requirement reference | Acceptance condition |
|---|---|---|
| G2 | Complete contract (§§2–5) | Every interface, model, limit, setting, permission, route response and error code in this record is implemented and documented in root `CONTRACT.md`. There is no undocumented export or private import, and the canonical catalogue type is consumed, not copied. |
| G2 | Messages and help (§6) | The `en-GB` catalogue covers every key the workspace and errors use, with kebab-case error keys. Native help exists for every listed context. There is no hard-coded interface text. |
| G3 | Semantics (§2) | Round trips for every kind and precision. Leap years, month-end clamping, invalid dates, year bounds and `CLOCK_OUT_OF_RANGE` results. Leap-second rejection. Daylight-saving gaps and overlaps under each policy. Zone validity, including case, links and `Etc/*`. Calendar versus elapsed arithmetic across daylight saving. Elapsed difference and midpoint to the nanosecond. Calendar difference, including month-end and 29 February cases. |
| G3 | Durations, intervals and periods (§2) | Duration grammar, sign, category refusal and totals. Interval containment at both boundaries, overlap, intersection and empty intervals. Calendar facts against ISO 8601 week rules for years with 52 and 53 weeks. Periods for each unit and first day of week. Civil days of 23, 24 and 25 hours, fractional-hour changes, a day that starts at 01:00 and an entirely skipped date (empty interval). Rounding in each mode. |
| G3 | Formatting and zones (§2) | Locale resolution and fallback are reported. Explicit settings override locale extensions. Each display calendar renders, while parsing stays ISO. Ranges, relative time under both numeric styles and automatic units, durations in each style, and HTML `datetime` values that a conforming HTML validator accepts. Zone descriptions and transitions for a zone with daylight saving, one without it, and `UTC`. The runtime hint is never applied. |
| G3 | Patterns and interchange (§2) | Every token and rule, including refusals and lossless round trips. Every interchange format against its standard's examples, with range, truncation, weekday and two-digit-year rules. |
| G3 | Trusted time (§§2, 4) | Injected providers are isolated per instance and request, and `read` reports the correct source. Provider-required instances refuse absent or failing providers without substitution. Pure operations continue after provider failure. There is no network or synchroniser activity. |
| G3 | Diagnostics route (§§3, 4) | Enabling the route without its ports fails startup. Each response in the route table is produced by its condition, with `no-store`. A query or body cannot change preferences. A denied, absent or failing decision never yields sample data. |
| G3 | Errors (§3) | Every reachable failure maps to its code, and the catalogue resolves all codes with the stated categories, retry and message keys. Default projection discloses no input or parameters, and unknown faults stay unclassified. |
| G3 | Performance and limits (§2) | The performance targets are met on the CI reference runner. Every oversized input is refused before work starts. Pathological inputs at the limits complete within the 1 ms target. The formatter cache never exceeds 256 entries. |
| G3 | Independent consumption and parity (§§2, 5) | A minimal host built from root `CONTRACT.md` alone composes Clock within 50 lines, with and without diagnostics, and a framework-independent consumer uses the core and Node-only provenance without Nuxt or an HTTP request. Verify identical provenanced resolution to the existing server interface at the same runtime revision, null unknown versions, gap/repeat disambiguation and unchanged rejection of request-bound functions outside a request. The server and every supported browser produce identical canonical/semantic results and the exact published common zone inventory, with the browser set to another zone and locale. Validate native formatted output against an independent same-runtime Intl reference using the declared locale, zone, calendar, hour cycle and style; compare zone identifier, numeric offset and resolved locale exactly while permitting native name wording. Cover all advertised display calendars, ranges, durations and relative output. Verify that the first client render retains server-produced output without hydration warnings, while separately evaluating native browser operations after hydration. Invalid settings fail on both sides. The setting declaration validates the same values as Clock. |
| G3 | Diagnostics workspace (§6) | The workspace renders only when mounted. It meets WCAG 2.2 AA with keyboard and screen-reader operation, and reflows by container. Each sample state, including no-access, is distinct and announced. Simulations stay in the browser. The owner gives visual approval against the reference composition. Headless use pulls in no presentation dependency. |
| G4 | Authoritative time (§2) | In an integrated host with the Infrastructure UTC provider, a protected operation accepts fresh trusted evidence and fails closed on missing, expired, stale or untrusted evidence, while Clock operations continue. Clock itself makes no assurance claim. |
| G4 | Consumer integration (§§1, 5) | Representative consumers do the following: <br>• store canonical values; <br>• state the rule's zone and policy for deadlines; <br>• use half-open intervals and zone-aware civil days for ranges and reports; <br>• use server time for protected decisions; <br>• record `read` sources as evidence where needed; <br>• pass only viewer-authorised preferences. <br>Settings declared to Configuration reach Clock in the stated precedence, and SSR and hydration agree. |

No material conceptual decision remains open. Authoritative-time acceptance outside the Desktop development environment depends on Infrastructure publishing a `utc-assurance` contract for that environment.
