import { useRuntimeConfig } from 'nuxt/server'
import { useServerClock, useRequiredServerClock, serverTimeRuleProvenance, type ClockPort } from './index'
import { ClockError } from '../shared/core'
import { normaliseClockFailure } from '../shared/error-normalisation'
import { clockPreferenceDefaults, validateClockPreferences, type ClockPreferences } from '../shared/settings'
import type { ClockDiagnosticPreferences, ClockDiagnosticSample } from '../shared/diagnostics'

export type { ClockDiagnosticPreferences, ClockDiagnosticSample } from '../shared/diagnostics'

/** The one permission Clock declares: reading the diagnostic sample (low risk, read-only). */
export const CLOCK_DIAGNOSTICS_PERMISSION = 'clock.diagnostics.read'
/** The resource the permission is decided on. */
export const CLOCK_DIAGNOSTICS_RESOURCE = 'clock:diagnostics'

/**
 * Called only inside a host-authorised Nitro handler. No tenant lookup, credential
 * exposure or claim of UTC source assurance. Preferences are validated before return.
 */
export function readClockDiagnosticSample(options: {
  preferences?: Partial<ClockDiagnosticPreferences>
  provider?: ClockPort
} = {}): ClockDiagnosticSample {
  const configured = (useRuntimeConfig().public.clock ?? {}) as Partial<ClockPreferences>
  const defaults: Partial<ClockPreferences> = {}
  for (const key of Object.keys(clockPreferenceDefaults) as (keyof ClockPreferences)[])
    if (configured[key] !== undefined) (defaults as Record<string, unknown>)[key] = configured[key]
  const preferences = validateClockPreferences(options.preferences ? { ...defaults, ...options.preferences } : defaults)
  if (Object.hasOwn(options, 'provider') && (!options.provider || typeof options.provider.now !== 'function')) throw new ClockError('CLOCK_PROVIDER_UNAVAILABLE')
  const clock = Object.hasOwn(options, 'provider')
    ? useRequiredServerClock(options.provider, preferences)
    : useServerClock(preferences)
  const reading = clock.read()
  return {
    instant: reading.instant,
    source: reading.source,
    assurance: reading.assurance,
    preferences,
    preferenceSource: options.preferences ? 'host-resolved' : 'clock-defaults',
    zones: clock.timeZones(),
    rules: serverTimeRuleProvenance(),
  }
}

/** The ADR-0012 caller shape. A null `subjectId` is an unauthenticated caller. */
export type ClockCaller = { tenantId: string | null; subjectId: string | null; assurance: string }
/** The minimal request shape the route reads; an h3 event satisfies it. */
export type ClockRequestEvent = { readonly method: string }
type MaybePromise<T> = T | Promise<T>
/** Host-supplied ports for the diagnostics route (ADR-0012 caller and access shapes). */
export type ClockDiagnosticsPorts<E extends ClockRequestEvent = ClockRequestEvent> = {
  resolveCaller(event: E): MaybePromise<ClockCaller | null | undefined>
  decide(caller: ClockCaller, action: string, resource: string): MaybePromise<{ allowed: boolean; reason?: string }>
  resolvePreferences?(event: E, caller: ClockCaller): MaybePromise<Partial<ClockDiagnosticPreferences> | undefined>
  provider?: ClockPort
}

const headers = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
function respond(method: string, status: number, body: unknown, extra: Record<string, string> = {}): Response {
  return new Response(method === 'HEAD' ? null : JSON.stringify(body), { status, headers: { ...headers, ...extra } })
}
const failure = (method: string, status: number, error: unknown, extra?: Record<string, string>) =>
  respond(method, status, normaliseClockFailure(error, { outcome: 'unknown' }).public, extra)

/**
 * The diagnostics route: `GET` (and `HEAD`) only, protected by `clock.diagnostics.read`.
 * Missing ports fail at once with CLOCK_INVALID_CONFIG, so the route never runs unprotected.
 * Every response is `no-store`; an absent, failed or negative decision never yields sample data.
 */
export function createClockDiagnosticsHandler<E extends ClockRequestEvent>(ports: ClockDiagnosticsPorts<E>) {
  if (!ports || typeof ports.resolveCaller !== 'function' || typeof ports.decide !== 'function') throw new ClockError('CLOCK_INVALID_CONFIG')
  if (ports.resolvePreferences !== undefined && typeof ports.resolvePreferences !== 'function') throw new ClockError('CLOCK_INVALID_CONFIG')
  return async (event: E): Promise<Response> => {
    const method = String(event?.method ?? '').toUpperCase()
    if (method !== 'GET' && method !== 'HEAD') return failure(method, 405, new ClockError('CLOCK_UNSUPPORTED_OPERATION'), { allow: 'GET, HEAD' })
    let caller: ClockCaller | null | undefined
    try { caller = await ports.resolveCaller(event) }
    catch { return failure(method, 503, new ClockError('CLOCK_AUTHORISATION_UNAVAILABLE')) }
    if (!caller || typeof caller !== 'object' || typeof caller.subjectId !== 'string' || !caller.subjectId.trim() || typeof caller.assurance !== 'string' || !caller.assurance.trim() || (caller.tenantId !== null && (typeof caller.tenantId !== 'string' || !caller.tenantId.trim()))) return failure(method, 401, new ClockError('CLOCK_UNAUTHENTICATED'))
    let decision: { allowed: boolean } | null | undefined
    try { decision = await ports.decide(caller, CLOCK_DIAGNOSTICS_PERMISSION, CLOCK_DIAGNOSTICS_RESOURCE) }
    catch { return failure(method, 503, new ClockError('CLOCK_AUTHORISATION_UNAVAILABLE')) }
    if (!decision || decision.allowed !== true) return failure(method, 403, new ClockError('CLOCK_FORBIDDEN'))
    try {
      const preferences = ports.resolvePreferences ? await ports.resolvePreferences(event, caller) : undefined
      const sample = readClockDiagnosticSample({ ...(preferences ? { preferences } : {}), ...(Object.hasOwn(ports, 'provider') ? { provider: ports.provider } : {}) })
      return respond(method, 200, sample)
    } catch (error) {
      if (error instanceof ClockError && error.code === 'CLOCK_PROVIDER_UNAVAILABLE') return failure(method, 503, error)
      // Any other fault, including invalid host-resolved preferences, gets the generic fallback.
      return failure(method, 500, new Error('unclassified'))
    }
  }
}
