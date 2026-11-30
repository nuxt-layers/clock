import { ClockError, resolveLocal, toInstant, type Disambiguation, type LocalDateTime } from '../shared/core'

/**
 * Runtime-reported metadata, not an attestation of the exact rules used by
 * every runtime implementation, nor an archive of historical rule data.
 */
export function serverTimeRuleProvenance() {
  // The portable core's TypeScript project intentionally does not load Node
  // ambient types. Read the supported server runtime's actual public metadata
  // through its minimal structural shape instead of adding a dependency.
  const versions = (globalThis as typeof globalThis & {
    process?: { versions?: { node?: string; v8?: string; icu?: string; tz?: string } }
  }).process?.versions
  if (!versions?.node || !versions.v8) throw new ClockError('CLOCK_UNSUPPORTED_OPERATION')
  return Object.freeze({
    runtime: 'node' as const,
    nodeVersion: versions.node,
    v8Version: versions.v8,
    icuVersion: versions.icu ?? null,
    tzdbVersion: versions.tz ?? null,
    evidence: 'runtime-reported' as const,
  })
}

/** Retain the original local intent, explicit policy and actual resolved result. */
export function resolveServerLocalWithProvenance(local: LocalDateTime, timeZone: string, disambiguation: Disambiguation = 'reject') {
  const zonedDateTime = resolveLocal(local, timeZone, disambiguation)
  return Object.freeze({
    localDateTime: local,
    timeZone,
    disambiguation,
    zonedDateTime,
    instant: toInstant(zonedDateTime),
    rules: serverTimeRuleProvenance(),
  })
}
