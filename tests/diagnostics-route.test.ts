import { describe, expect, it, vi } from 'vitest'

// The route runs inside Nitro; outside it, supply the runtime configuration it reads.
vi.mock('nuxt/server', () => ({
  useRuntimeConfig: () => ({ public: { clock: { locale: 'en-GB', timeZone: 'UTC', hourCycle: 'h23' } } }),
  defineEventHandler: <T>(handler: T) => handler,
}))

const { clockDiagnosticsRoute, createClockDiagnosticsHandler, CLOCK_DIAGNOSTICS_PERMISSION, CLOCK_DIAGNOSTICS_RESOURCE } = await import('../server/diagnostics')
const { validateClockPreferences, validateClockSetting, clockPreferenceDefaults } = await import('../shared/settings')

type Ports = Parameters<typeof createClockDiagnosticsHandler>[0]
const operator = { tenantId: 't1', subjectId: 'operator', assurance: 'test' }
const allow: Ports = { resolveCaller: () => operator, decide: () => ({ allowed: true }) }
const call = (ports: Ports, method = 'GET') => createClockDiagnosticsHandler(ports)({ method })
const body = async (response: Response) => JSON.parse(await response.text())

describe('diagnostics route handler (GET /api/clock/diagnostics)', () => {
  it('refuses to exist without both ports', () => {
    for (const ports of [undefined, {}, { resolveCaller: () => operator }, { decide: () => ({ allowed: true }) }, { ...allow, resolvePreferences: 'x' }])
      expect(() => createClockDiagnosticsHandler(ports as unknown as Ports)).toThrowError('CLOCK_INVALID_CONFIG')
  })

  it('returns the sample to an authorised caller, never cached', async () => {
    const response = await call(allow)
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    const sample = await body(response)
    expect(sample).toMatchObject({ source: 'system-clock', assurance: 'not-verified', preferenceSource: 'clock-defaults' })
    expect(sample.preferences).toEqual({ ...clockPreferenceDefaults, locale: 'en-GB', timeZone: 'UTC', hourCycle: 'h23' })
    expect(sample.zones.length).toBeGreaterThan(300)
  })

  it('resolves the caller first and decides the declared permission on its resource second', async () => {
    const calls: string[] = []
    const decide = vi.fn(() => { calls.push('decide'); return { allowed: true } })
    await call({ resolveCaller: () => { calls.push('caller'); return operator }, decide })
    expect(calls).toEqual(['caller', 'decide'])
    expect(decide).toHaveBeenCalledWith(operator, CLOCK_DIAGNOSTICS_PERMISSION, CLOCK_DIAGNOSTICS_RESOURCE)
    expect([CLOCK_DIAGNOSTICS_PERMISSION, CLOCK_DIAGNOSTICS_RESOURCE]).toEqual(['clock.diagnostics.read', 'clock:diagnostics'])
  })

  it('uses host-resolved preferences and provider', async () => {
    const sample = await body(await call({ ...allow, resolvePreferences: () => ({ timeZone: 'Europe/London', firstDayOfWeek: 7 }), provider: { now: () => '2026-11-05T14:30:00Z' } }))
    expect(sample).toMatchObject({ instant: '2026-11-05T14:30:00Z', source: 'host-provider', preferenceSource: 'host-resolved' })
    expect(sample.preferences).toMatchObject({ timeZone: 'Europe/London', firstDayOfWeek: 7 })
  })

  it('fails closed with the mapped status and no sample data', async () => {
    const cases: [Ports, number, string][] = [
      [{ ...allow, resolveCaller: () => ({ ...operator, subjectId: '' }) }, 401, 'CLOCK_UNAUTHENTICATED'],
      [{ ...allow, resolveCaller: () => null }, 401, 'CLOCK_UNAUTHENTICATED'],
      [{ ...allow, resolveCaller: () => ({ ...operator, subjectId: null }) }, 401, 'CLOCK_UNAUTHENTICATED'],
      [{ ...allow, decide: () => ({ allowed: false }) }, 403, 'CLOCK_FORBIDDEN'],
      [{ ...allow, decide: () => ({ allowed: 'yes' as unknown as boolean }) }, 403, 'CLOCK_FORBIDDEN'],
      [{ ...allow, decide: () => null as unknown as { allowed: boolean } }, 403, 'CLOCK_FORBIDDEN'],
      [{ ...allow, resolveCaller: () => { throw new Error('secret identity failure') } }, 503, 'CLOCK_AUTHORISATION_UNAVAILABLE'],
      [{ ...allow, decide: async () => { throw new Error('secret decision failure') } }, 503, 'CLOCK_AUTHORISATION_UNAVAILABLE'],
      [{ ...allow, provider: undefined }, 503, 'CLOCK_PROVIDER_UNAVAILABLE'],
      [{ ...allow, provider: { now: () => { throw new Error('secret provider failure') } } }, 503, 'CLOCK_PROVIDER_UNAVAILABLE'],
      [{ ...allow, resolvePreferences: () => ({ datePattern: 'dd/MMMMM/yyyy' }) }, 500, 'unclassified'],
    ]
    for (const [ports, status, code] of cases) {
      const response = await call(ports)
      expect(response.status, code).toBe(status)
      expect(response.headers.get('cache-control')).toBe('no-store')
      const text = await response.text()
      expect(JSON.parse(text).code, code).toBe('unclassified')
      expect(text).not.toContain('secret')
      expect(text).not.toContain('instant')
    }
  })

  it('does not decide for an unauthenticated caller', async () => {
    const decide = vi.fn(() => ({ allowed: true }))
    await call({ resolveCaller: () => undefined, decide })
    expect(decide).not.toHaveBeenCalled()
  })

  it('answers HEAD without a body and refuses other methods with 405', async () => {
    const head = await call(allow, 'HEAD')
    expect(head.status).toBe(200)
    expect(await head.text()).toBe('')
    for (const method of ['POST', 'PUT', 'DELETE', 'PATCH']) {
      const response = await call(allow, method)
      expect(response.status, method).toBe(405)
      expect(response.headers.get('allow')).toBe('GET, HEAD')
      expect(response.headers.get('cache-control')).toBe('no-store')
      expect((await body(response)).code).toBe('unclassified')
    }
  })
})

describe('settings validation', () => {
  it('applies Clock defaults to missing values and refuses unknown or invalid values', () => {
    expect(validateClockPreferences({})).toEqual(clockPreferenceDefaults)
    expect(validateClockPreferences({ calendar: 'japanese', firstDayOfWeek: 7 })).toMatchObject({ calendar: 'japanese', firstDayOfWeek: 7 })
    for (const values of [{ colour: 'blue' }, { firstDayOfWeek: 8 }, { datePattern: 'dd/MMMMM/yyyy' }, { timePattern: 'H'.repeat(129) }, { timeZone: 'Mars/Olympus' }, { calendar: 'chinese' }, { locale: 'not a tag' }])
      expect(() => validateClockPreferences(values as never), JSON.stringify(values)).toThrowError('CLOCK_INVALID_CONFIG')
  })

  it('validates one declared setting as Configuration does', () => {
    expect(() => validateClockSetting('clock.timeZone', 'Europe/London')).not.toThrow()
    expect(() => validateClockSetting('clock.timeZone', undefined)).toThrowError('CLOCK_INVALID_CONFIG')
    expect(() => validateClockSetting('clock.diagnostics.route', true)).not.toThrow()
    expect(() => validateClockSetting('clock.diagnostics.route', 'yes')).toThrowError('CLOCK_INVALID_CONFIG')
    expect(() => validateClockSetting('clock.colour', 'blue')).toThrowError('CLOCK_INVALID_CONFIG')
    expect(() => validateClockSetting('clock.hourCycle', 'h25')).toThrowError('CLOCK_INVALID_CONFIG')
  })
})

describe('CLK-049–054 isolated structural binding (not real IAM acceptance)', () => {
  it('publishes immutable exact route declaration', () => {
    expect(clockDiagnosticsRoute).toEqual({path:'/api/clock/diagnostics',methods:['GET','HEAD'],permission:'clock.diagnostics.read',resource:'clock:diagnostics',response:'ClockDiagnosticSample',errorProjection:'default-safe',cacheControl:'no-store',statuses:[200,401,403,405,500,503]})
    expect(Object.isFrozen(clockDiagnosticsRoute)).toBe(true)
    expect(Object.isFrozen(clockDiagnosticsRoute.methods)).toBe(true)
    expect(Object.isFrozen(clockDiagnosticsRoute.statuses)).toBe(true)
  })
  it('never samples or resolves preferences for denied and malformed requests', async () => {
    const now=vi.fn(()=> '2026-11-05T00:00:00Z')
    const resolvePreferences=vi.fn(()=>({timeZone:'UTC'}))
    for (const decision of [undefined,null,{allowed:false},{allowed:1}]) {
      const response=await call({...allow,decide:()=>decision as never,provider:{now},resolvePreferences})
      expect(response.status).toBe(403)
      expect(response.headers.get('cache-control')).toBe('no-store')
      expect(await response.json()).not.toHaveProperty('preferences')
    }
    expect(now).not.toHaveBeenCalled()
    expect(resolvePreferences).not.toHaveBeenCalled()
  })
  it('isolates overlapping requests released in reverse order and checks authority anew', async () => {
    const { deferred }=await import('./fixtures/reference')
    const gate=deferred<void>(), entered=deferred<void>()
    type Event={method:string;subject:string}
    let revoked=false
    const handler=createClockDiagnosticsHandler<Event>({
      resolveCaller:event=>({tenantId:event.subject,subjectId:event.subject,assurance:'test'}),
      decide:async caller=>{
        if(caller.subjectId==='a'&&!revoked){entered.resolve();await gate.promise}
        return {allowed:!revoked}
      },
      resolvePreferences:(_event,caller)=>({timeZone:caller.subjectId==='a'?'Asia/Tokyo':'Europe/London'}),
      provider:{now:()=> '2026-11-05T00:00:00Z'},
    })
    const first=handler({method:'GET',subject:'a'})
    await entered.promise
    const second=await handler({method:'GET',subject:'b'})
    gate.resolve()
    expect((await second.json()).preferences.timeZone).toBe('Europe/London')
    expect((await (await first).json()).preferences.timeZone).toBe('Asia/Tokyo')
    revoked=true
    const denied=await handler({method:'GET',subject:'a'})
    expect(denied.status).toBe(403)
    expect(await denied.json()).not.toHaveProperty('preferences')
  })
})
