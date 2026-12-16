// Registered only by the e2e harness. Not a production endpoint or authority provider.
import { defineEventHandler } from 'nuxt/server'
import { ClockError, useServerClock, useRequiredServerClock, serverTimeRuleProvenance, resolveServerLocalWithProvenance, readClockDiagnosticSample, createClockDiagnosticsHandler, type ClockDiagnosticsPorts, type ClockRequestEvent } from '@nuxt-layers/clock/server'

const fixed = '2026-11-05T14:30:00.123456789Z'
function outcome(fn:()=>unknown){
  try{return {value:fn()}}
  catch(error){return {code:error instanceof ClockError?error.code:'unclassified'}}
}
// Bounded, single-use coordination for separate synthetic HTTP requests.
let gate: { entered: Promise<void>; enter: () => void; released: Promise<void>; release: () => void } | undefined
function barrier(){
  let enter!:()=>void, release!:()=>void
  const entered=new Promise<void>(done=>{enter=done}),released=new Promise<void>(done=>{release=done})
  return {entered,enter,released,release}
}
export default defineEventHandler(async event=>{
  const calls:string[]=[]
  const scenario=event.headers.get('x-clock-scenario')??'allow'
  const start=performance.now()
  const preferences={timeZone:'Asia/Tokyo',firstDayOfWeek:7}
  if(scenario==='isolation-start'){gate?.release();gate=barrier();return {ready:true}}
  if(scenario==='isolation-entered'){if(!gate)throw Error('No test barrier');await gate.entered;return {entered:true}}
  if(scenario==='isolation-release'){gate?.release();gate=undefined;return {released:true}}
  if(scenario==='isolation-a'||scenario==='isolation-b'){
    const current=gate
    if(!current)throw Error('No test barrier')
    const a=scenario==='isolation-a'
    const handler=createClockDiagnosticsHandler({
      resolveCaller:()=>({tenantId:a?'tenant-a':'tenant-b',subjectId:a?'a':'b',assurance:'fixture'}),
      decide:async()=>{if(a){current.enter();await current.released}return {allowed:true}},
      resolvePreferences:()=>({timeZone:a?'Asia/Tokyo':'Europe/London'}),
      provider:{now:()=>a?'2026-01-01T00:00:00Z':'2026-02-01T00:00:00Z'},
    })
    return handler(event)
  }
  if(scenario==='provenance'){
    return {
      reading:useServerClock(preferences,{now:()=>fixed}).read(),
      required:useRequiredServerClock({now:()=>fixed}).read(),
      absent:outcome(()=>useRequiredServerClock(undefined)),
      rules:serverTimeRuleProvenance(),
      earlier:resolveServerLocalWithProvenance('2026-10-25T01:30:00','Europe/London','earlier'),
      later:resolveServerLocalWithProvenance('2026-10-25T01:30:00','Europe/London','later'),
      gap:outcome(()=>resolveServerLocalWithProvenance('2026-03-29T01:30:00','Europe/London')),
      overlap:outcome(()=>resolveServerLocalWithProvenance('2026-10-25T01:30:00','Europe/London')),
      sample:readClockDiagnosticSample({preferences,provider:{now:()=>fixed}}),
      invalidPreferences:outcome(()=>readClockDiagnosticSample({preferences:{datePattern:'yyyy-yyyy'}})),
      missingProvider:outcome(()=>readClockDiagnosticSample({provider:undefined})),
      defaults:readClockDiagnosticSample(),
    }
  }
  if(scenario==='concurrent'){
    let enter!:()=>void,release!:()=>void
    const entered=new Promise<void>(done=>{enter=done}), gate=new Promise<void>(done=>{release=done})
    type TestEvent={method:string;subject:string}
    // Exercise the structural binding with interleaving inside a real request, not an IAM emulator.
    const shared=createClockDiagnosticsHandler<TestEvent>({
      resolveCaller:request=>({tenantId:request.subject,subjectId:request.subject,assurance:'fixture'}),
      decide:async caller=>{if(caller.subjectId==='a'){enter();await gate}return {allowed:true}},
      resolvePreferences:(_request,caller)=>({timeZone:caller.subjectId==='a'?'Asia/Tokyo':'Europe/London'}),
      provider:{now:()=>fixed},
    })
    const first=shared({method:'GET',subject:'a'})
    await entered
    let second:Response
    try{second=await shared({method:'GET',subject:'b'})}finally{release()}
    return {a:await (await first).json(),b:await second.json()}
  }
  let portTime=0
  function timed<T>(label:string,fn:()=>T):T{
    calls.push(label)
    const before=performance.now()
    try{return fn()}finally{portTime+=performance.now()-before}
  }
  const ports:ClockDiagnosticsPorts<ClockRequestEvent>={
    resolveCaller:()=>timed('caller',()=>{
      if(scenario==='caller-failure')throw Error('private-caller-marker')
      if(scenario==='anonymous')return null
      return {tenantId:'synthetic',subjectId:'synthetic',assurance:'fixture'}
    }),
    decide:()=>timed('decision',()=>{
      if(scenario==='decision-failure')throw Error('private-decision-marker')
      return {allowed:scenario!=='denied'}
    }),
    resolvePreferences:()=>timed('preferences',()=>{
      if(scenario==='preferences-failure')throw Error('private-preferences-marker')
      return scenario==='invalid-preferences'?{firstDayOfWeek:8}:preferences
    }),
    provider:{now:()=>timed('provider',()=>{
      if(scenario==='provider-failure')throw Error('private-provider-marker')
      return fixed
    })},
  }
  const handler=createClockDiagnosticsHandler(ports)
  const result=await handler(event)
  // Instrumentation is confined to this test-only endpoint and never changes Clock's response body.
  const headers=new Headers(result.headers)
  headers.set('x-fixture-calls',calls.join(','))
  headers.set('x-fixture-clock-ms',String(performance.now()-start-portTime))
  return new Response(result.body,{status:result.status,headers})
})
