import type { ClockDiagnosticsPorts } from '@nuxt-layers/clock/diagnostics-server'
import { mockConfigurationAnswer } from '#shared/mock-configuration'

// DEP-05 test doubles for Identity and Authorisation, for this example only: a request with
// `x-clock-test-subject: operator` holds clock.diagnostics.read; any other subject is denied.
export default {
  resolveCaller: event => ({ tenantId: 'example', subjectId: event.headers.get('x-clock-test-subject'), assurance: 'test' }),
  decide: (caller, action) => ({ allowed: caller.subjectId === 'operator' && action === 'clock.diagnostics.read' }),
  resolvePreferences: () => mockConfigurationAnswer(),
} satisfies ClockDiagnosticsPorts<{ method: string; headers: Headers }>
