import { defineEventHandler } from 'nuxt/server'
// Resolved by the Clock module to the host's ports file (`clock.diagnostics.ports`).
import ports from '#clock-diagnostics-ports'
import { createClockDiagnosticsHandler } from './diagnostics'

// Registered by the Clock module only when `clock.diagnostics.route` is true. Imported eagerly,
// so missing ports stop the server from starting rather than leaving the route unprotected.
const handler = createClockDiagnosticsHandler(ports)
export default defineEventHandler(event => handler(event))
