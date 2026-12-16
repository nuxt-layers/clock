import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { fetch, setup } from '@nuxt/test-utils/e2e'

const endpoint='/api/clock-test-contract'
describe('Clock independent Nitro request acceptance',async()=>{
  await setup({
    rootDir:fileURLToPath(new URL('..',import.meta.url)),
    nuxtConfig:{nitro:{handlers:[{route:endpoint,handler:fileURLToPath(new URL('./fixtures/request-handler.ts',import.meta.url))}]}},
  })
  const call=(scenario:string,method='GET')=>fetch(endpoint+'?timeZone=UTC&subjectId=forged',{
    method,headers:{'x-clock-scenario':scenario,'x-clock-test-subject':'forged'},
    ...(method==='POST'?{body:JSON.stringify({timeZone:'UTC',allowed:true}),headers:{'content-type':'application/json','x-clock-scenario':scenario}}:{}),
  })
  it('CLK-046/048 provenance and diagnostic samples in real request context',async()=>{
    const response=await call('provenance')
    expect(response.status).toBe(200)
    const x=await response.json()
    const reading={instant:'2026-11-05T14:30:00.123456789Z',source:'host-provider',assurance:'not-verified'}
    expect(x.reading).toEqual(reading)
    expect(x.required).toEqual(reading)
    expect(x.absent).toEqual({code:'CLOCK_INVALID_CONFIG'})
    expect(x.rules).toEqual({runtime:'node',nodeVersion:process.versions.node,v8Version:process.versions.v8,icuVersion:process.versions.icu??null,tzdbVersion:process.versions.tz??null,evidence:'runtime-reported'})
    expect(x.earlier).toMatchObject({localDateTime:'2026-10-25T01:30:00',timeZone:'Europe/London',disambiguation:'earlier',instant:'2026-10-25T00:30:00Z',zonedDateTime:'2026-10-25T01:30:00+01:00[Europe/London]',rules:x.rules})
    expect(x.later.instant).toBe('2026-10-25T01:30:00Z')
    expect(x.gap).toEqual({code:'CLOCK_NONEXISTENT_LOCAL_TIME'})
    expect(x.overlap).toEqual({code:'CLOCK_AMBIGUOUS_LOCAL_TIME'})
    expect(x.sample).toMatchObject({...reading,preferences:{timeZone:'Asia/Tokyo',firstDayOfWeek:7},preferenceSource:'host-resolved',rules:x.rules})
    expect(x.sample.zones).toContain('UTC')
    expect(x.invalidPreferences).toEqual({code:'CLOCK_INVALID_CONFIG'})
    expect(x.missingProvider).toEqual({code:'CLOCK_PROVIDER_UNAVAILABLE'})
    expect(x.defaults).toMatchObject({source:'system-clock',assurance:'not-verified',preferenceSource:'clock-defaults'})
  })
  it('CLK-053 concurrent structural invocations do not exchange resolved preferences',async()=>{
    const response=await call('concurrent')
    expect(response.status).toBe(200)
    const result=await response.json()
    expect(result.a.preferences.timeZone).toBe('Asia/Tokyo')
    expect(result.b.preferences.timeZone).toBe('Europe/London')
    expect(result.a.instant).toBe('2026-11-05T14:30:00.123456789Z')
    expect(result.b.instant).toBe(result.a.instant)
  })
  it('CLK-053 separate overlapping HTTP requests retain distinct authority, settings and providers',async()=>{
    expect((await call('isolation-start')).status).toBe(200)
    const first=call('isolation-a')
    try{
      expect((await call('isolation-entered')).status).toBe(200)
      const second=await call('isolation-b')
      expect(second.status).toBe(200)
      expect(await second.json()).toMatchObject({instant:'2026-02-01T00:00:00Z',preferences:{timeZone:'Europe/London'},source:'host-provider'})
    }finally{await call('isolation-release')}
    const response=await first
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({instant:'2026-01-01T00:00:00Z',preferences:{timeZone:'Asia/Tokyo'},source:'host-provider'})
  },15000)
  it('CLK-050/051/052/054 each real HTTP status, ordering, scope and safe projection',async()=>{
    const cases=[
      ['allow','GET',200,'caller,decision,preferences,provider'],
      ['allow','HEAD',200,'caller,decision,preferences,provider'],
      ['anonymous','GET',401,'caller'],
      ['denied','GET',403,'caller,decision'],
      ['caller-failure','GET',503,'caller'],
      ['decision-failure','GET',503,'caller,decision'],
      ['provider-failure','GET',503,'caller,decision,preferences,provider'],
      ['preferences-failure','GET',500,'caller,decision,preferences'],
      ['invalid-preferences','GET',500,'caller,decision,preferences'],
      ['allow','POST',405,''],
      ['allow','OPTIONS',405,''],
      ['denied','HEAD',403,'caller,decision'],
    ] as const
    for(const [scenario,method,status,calls] of cases){
      const res=await call(scenario,method)
      const text=await res.text()
      expect(res.status,scenario+'/'+method).toBe(status)
      expect(res.headers.get('cache-control')).toBe('no-store')
      expect(res.headers.get('x-fixture-calls')).toBe(calls)
      expect(res.headers.get('content-type')).toContain('application/json')
      if(method==='HEAD')expect(text).toBe('')
      else if(status===200)expect(JSON.parse(text)).toMatchObject({instant:'2026-11-05T14:30:00.123456789Z',preferences:{timeZone:'Asia/Tokyo'},source:'host-provider'})
      else{
        expect(JSON.parse(text).code).toBe('unclassified')
        expect(text).not.toMatch(/private-.*-marker|"preferences"|"instant"/)
      }
      if(status===405)expect(res.headers.get('allow')).toBe('GET, HEAD')
      if(process.env.CLOCK_REFERENCE_BENCHMARK==='1'){
        const elapsed=Number(res.headers.get('x-fixture-clock-ms'))
        expect(Number.isFinite(elapsed)).toBe(true)
        console.log(JSON.stringify({scenario,method,clockMs:elapsed}))
        expect(elapsed).toBeLessThanOrEqual(100)
      }
    }
  })
})
