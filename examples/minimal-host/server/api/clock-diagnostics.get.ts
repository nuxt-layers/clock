import { readClockDiagnosticSample } from '@nuxt-layers/clock/diagnostics-server'
export default defineEventHandler(event => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  return readClockDiagnosticSample()
})
