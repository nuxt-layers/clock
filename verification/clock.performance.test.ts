import { performance } from 'node:perf_hooks'
import { spawnSync } from 'node:child_process'
import { cpus, platform, release } from 'node:os'
import { describe, expect, it } from 'vitest'
import * as c from '@nuxt-layers/clock/core'
import { fixedPort, instant, date, value } from '../tests/fixtures/reference'
const clock=c.createClock({locale:'en-GB',timeZone:'UTC'},fixedPort())
const i=instant('2026-11-05T14:30:00.123456789Z'),j=instant('2026-11-06T14:30:00Z'),d=date('2026-11-05')
const z=value('zonedDateTime','2026-11-05T14:30:00+00:00[Europe/London]')
const duration=c.parseDuration('PT90M'), interval=c.parseInterval('instant',i.value+'/'+j.value)
const maxPattern="yyyy-MM-dd'"+'x'.repeat(116)+"'", maxInput='9'.repeat(256)
const expectedFailure=(fn:()=>unknown)=>()=>{try{fn()}catch(error){if(error instanceof c.ClockError)return;throw error}throw Error('Expected rejection')}
const operations:Record<string,()=>unknown>={
 createClock:()=>c.createClock({},fixedPort()),createRequiredClock:()=>c.createRequiredClock(fixedPort()),
 now:()=>clock.now(),read:()=>clock.read(),today:()=>clock.today(),parse:()=>clock.parse('instant',i.value),
 parseInvalid:expectedFailure(()=>clock.parse('instant',maxInput)),isValid:()=>clock.isValid('instant',maxInput),
 serialise:()=>clock.serialise(i),parsePattern:()=>clock.parsePattern('date','2026-11-05'+'x'.repeat(116),maxPattern),
 parsePatternInvalid:expectedFailure(()=>clock.parsePattern('date',maxInput,maxPattern)),
 formatPattern:()=>clock.formatPattern(d,maxPattern),parseInterchange:()=>clock.parseInterchange('rfc3339',i.value),
 parseInterchangeInvalid:expectedFailure(()=>clock.parseInterchange('rfc3339',maxInput)),
 formatInterchange:()=>clock.formatInterchange(i,'numericDate'),format:()=>clock.format(i),
 formatRange:()=>clock.formatRange(i,j),formatRelative:()=>clock.formatRelative(i,j),formatDuration:()=>clock.formatDuration(duration),
 htmlDateTime:()=>clock.htmlDateTime(z),resolveLocale:()=>clock.resolveLocale('en-GB'),toZone:()=>clock.toZone(i.value,'Europe/London'),
 resolveLocal:()=>clock.resolveLocal('2026-10-25T01:30:00','Europe/London','later'),toInstant:()=>clock.toInstant(z.value),
 add:()=>clock.add(i,{seconds:1}),compare:()=>clock.compare(i,j),difference:()=>clock.difference(i,j,'milliseconds'),
 midpoint:()=>clock.midpoint(i,j),parseDuration:()=>clock.parseDuration('PT315537897599.999999999S'),
 parseDurationInvalid:expectedFailure(()=>clock.parseDuration(maxInput)),isValidDuration:()=>clock.isValidDuration(maxInput),
 serialiseDuration:()=>clock.serialiseDuration(duration),negateDuration:()=>clock.negateDuration(duration),
 totalDuration:()=>clock.totalDuration(duration,'milliseconds'),compareDurations:()=>clock.compareDurations(duration,duration),
 parseInterval:()=>clock.parseInterval('instant',i.value+'/'+j.value),isValidInterval:()=>clock.isValidInterval('instant',maxInput),
 serialiseInterval:()=>clock.serialiseInterval(interval),contains:()=>clock.contains(interval,i),overlaps:()=>clock.overlaps(interval,interval),
 intersect:()=>clock.intersect(interval,interval),intervalLength:()=>clock.intervalLength(interval),calendarFacts:()=>clock.calendarFacts(d),
 calendarDifference:()=>clock.calendarDifference(d,date('9999-12-31'),'days'),periodOf:()=>clock.periodOf(d,'year'),
 civilDay:()=>clock.civilDay(d,'Europe/London'),round:()=>clock.round(i,'microsecond'),describeZone:()=>clock.describeZone('Europe/London',i.value),
 transition:()=>clock.transition('Europe/London',i.value,'next'),runtimeZoneHint:()=>clock.runtimeZoneHint(),
 isValidTimeZone:()=>clock.isValidTimeZone('Europe/London'),timeZones:()=>clock.timeZones(),
}
describe('reference-runner performance (not standard unit test)',()=>{
 it('CLK-064 synchronous operation p99 at most 1 ms',()=>{
   console.log(JSON.stringify({node:process.versions.node,icu:process.versions.icu,tzdb:process.versions.tz,platform:platform(),release:release(),cpu:cpus()[0]?.model,runner:process.env.RUNNER_OS??'local',samples:1000,warmup:1000}))
   const failures=[]
   for(const [name,fn] of Object.entries(operations)){
     for(let k=0;k<1000;k++)fn()
     const samples=[]
     for(let k=0;k<1000;k++){const start=performance.now();fn();samples.push(performance.now()-start)}
     samples.sort((a,b)=>a-b)
     const p99=samples[989]!
     console.log(JSON.stringify({operation:name,p99Ms:p99}))
     if(p99>1)failures.push({operation:name,p99Ms:p99})
   }
   expect(failures).toEqual([])
 },120000)
 it('CLK-065 100,000 mixed operations within five seconds on one thread',()=>{
   const inputs=[instant('2026-01-01T00:00:00Z'),instant('2026-07-01T00:00:00Z'),i]
   const mixed=(n:number)=>{const v=inputs[Math.floor(n/3)%inputs.length]!;switch(n%3){case 0:return clock.parse('instant',v.value);case 1:return clock.format(v,{locale:'en-GB',timeZone:'UTC'});default:return clock.toZone(v.value,'Europe/London')}}
   for(let n=0;n<3000;n++)mixed(n)
   const start=performance.now()
   for(let n=0;n<100000;n++)mixed(n)
   const elapsed=performance.now()-start
   console.log(JSON.stringify({operations:100000,elapsedMs:elapsed}))
   expect(elapsed).toBeLessThanOrEqual(5000)
 },30000)
 it('CLK-065 initial zone list in ten fresh processes within 50 ms',()=>{
   const source="const c=await import('@nuxt-layers/clock/core');const start=performance.now();const first=c.timeZones();const elapsed=performance.now()-start;if(first!==c.timeZones())throw Error('zone list not reused');console.log(JSON.stringify({elapsed, count:first.length}))"
   for(let n=0;n<10;n++){
     const result=spawnSync(process.execPath,['--input-type=module','-e',source],{encoding:'utf8',timeout:10000})
     expect(result.status,result.stderr).toBe(0)
     const sample=JSON.parse(result.stdout.trim())
     expect(sample.count).toBeGreaterThan(300)
     expect(sample.elapsed).toBeLessThanOrEqual(50)
   }
 },120000)
})
