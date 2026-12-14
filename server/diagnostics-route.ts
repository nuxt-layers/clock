import { defineEventHandler } from 'nuxt/server'
// Resolved by the Clock module to the host's ports file (`clock.diagnostics.ports`).
import ports from '#clock-diagnostics-ports'
import { createClockDiagnosticsHandler, type ClockDiagnosticsPorts } from './diagnostics'

// Registered by the Clock module only when `clock.diagnostics.route` is true. Imported eagerly,
// so missing ports stop the server from starting rather than leaving the route unprotected.
// The ports receive the request event unchanged; the host types it for its own runtime, so it is
// not narrowed to Nuxt's RequestEvent type here (it carries `method` at runtime).
const handler = createClockDiagnosticsHandler(ports as ClockDiagnosticsPorts<any>)
export default defineEventHandler(event => handler(event))
