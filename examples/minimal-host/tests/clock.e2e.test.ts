import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { $fetch, fetch, setup } from '@nuxt/test-utils/e2e'
import { ClockError, createClock } from '@nuxt-layers/clock/core'
import { ClockError as ServerClockError, createClock as createServerClock } from '@nuxt-layers/clock/server'
import { mockConfigurationAnswer } from '../shared/mock-configuration'

describe('Clock minimal host', async () => {
  await setup({ rootDir: fileURLToPath(new URL('..', import.meta.url)) })

  it('renders the composable during SSR', async () => {
    const html = await $fetch<string>('/')
    expect(html).toContain('Clock consumer')
    expect(html).toContain('2026-11-05')
    expect(html).toContain('05/11/2026')
  })

  it('exposes a host-owned Nitro route using the server entry', async () => {
    const response = await $fetch<{ now: string; today: string; timeZone: string; formattedDate: string }>('/api/clock')
    expect(response.now).toMatch(/^\d{4}-\d{2}-\d{2}T.*Z$/)
    expect(response.today).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(response.timeZone).toBe('Europe/London')
    expect(response.formattedDate).toBe('05/11/2026')
  })
  // Contract 1.3 diagnostics route, registered by `clock.diagnostics.route` with this host's test ports.
  describe('GET /api/clock/diagnostics', () => {
    const route = '/api/clock/diagnostics'
    const as = (subject?: string, method = 'GET') => fetch(route, { method, headers: subject ? { 'x-clock-test-subject': subject } : {} })

    it('returns the sample to a caller holding clock.diagnostics.read, never cached', async () => {
      const response = await as('operator')
      expect(response.status).toBe(200)
      expect(response.headers.get('cache-control')).toBe('no-store')
      const sample = await response.json()
      expect(sample).toMatchObject({ source: 'system-clock', assurance: 'not-verified', preferenceSource: 'host-resolved' })
      expect(sample.preferences).toEqual(mockConfigurationAnswer())
      expect(sample.instant).toMatch(/^\d{4}-\d{2}-\d{2}T.*Z$/)
    })

    it('answers HEAD like GET without a body', async () => {
      const response = await as('operator', 'HEAD')
      expect(response.status).toBe(200)
      expect(response.headers.get('cache-control')).toBe('no-store')
      expect(await response.text()).toBe('')
    })

    it('refuses an unauthenticated caller with 401 and a denied one with 403, without sample data', async () => {
      for (const [subject, status, code] of [[undefined, 401, 'CLOCK_UNAUTHENTICATED'], ['viewer', 403, 'CLOCK_FORBIDDEN']] as const) {
        const response = await as(subject)
        expect(response.status, String(subject)).toBe(status)
        expect(response.headers.get('cache-control')).toBe('no-store')
        const body = await response.json()
        expect(body.code).toBe(code)
        expect(body).not.toHaveProperty('instant')
        expect(body).not.toHaveProperty('preferences')
      }
    })

    it('refuses other methods with 405 and Allow: GET, HEAD', async () => {
      const response = await as('operator', 'POST')
      expect(response.status).toBe(405)
      expect(response.headers.get('allow')).toBe('GET, HEAD')
      expect(response.headers.get('cache-control')).toBe('no-store')
      expect((await response.json()).code).toBe('CLOCK_UNSUPPORTED_OPERATION')
    })
  })

  it('uses independent mocked scoped Configuration responses', () => {
    const initial = mockConfigurationAnswer()
    const tenantOverride = mockConfigurationAnswer({ datePattern: 'yyyy/MM/dd', timeZone: 'UTC' })
    const date = createClock().parse('date', '2026-11-05')
    expect(createClock(initial).formatPattern(date, initial.datePattern)).toBe('05/11/2026')
    expect(createClock(tenantOverride).formatPattern(date, tenantOverride.datePattern)).toBe('2026/11/05')
    expect(createClock(initial).parsePattern('date', '05/11/2026', initial.datePattern)).toEqual(date)
  })

  it('rejects an invalid mock preference before accepting its output', () => {
    const broken = mockConfigurationAnswer({ datePattern: 'dd/MMMMM/yyyy' })
    const clock = createClock(broken)
    expect(() => clock.formatPattern(clock.parse('date', '2026-11-05'), broken.datePattern))
      .toThrowError('CLOCK_INVALID_PATTERN')
    expect(() => createClock(mockConfigurationAnswer({ timeZone: 'Invalid/Zone' })))
      .toThrowError('CLOCK_INVALID_TIME_ZONE')
  })

  it('catches a faulty now() provider through the public ClockError import', () => {
    const clock = createServerClock({}, { now: () => 'not an instant' })
    let caught: unknown
    try { clock.now() } catch (error) { caught = error }
    expect(caught).toBeInstanceOf(ClockError)
    expect(caught).toBeInstanceOf(ServerClockError)
    if (caught instanceof ServerClockError) expect(caught.code).toBe('CLOCK_PROVIDER_UNAVAILABLE')
  })
})
