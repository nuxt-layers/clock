// Real independent packed consumer. No source-tree alias or fake dependency.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const root=fileURLToPath(new URL('..',import.meta.url))
const temp=mkdtempSync(join(tmpdir(),'clock-consumer-'))
const pnpm=(args,cwd)=>run(process.platform==='win32'?'pnpm.cmd':'pnpm',args,cwd,process.platform==='win32')
function run(command,args,cwd,shell=false){
  const result=spawnSync(command,args,{cwd,encoding:'utf8',shell,timeout:180000,env:{...process.env,NODE_PATH:''}})
  if(result.stdout)process.stdout.write(result.stdout)
  if(result.stderr)process.stderr.write(result.stderr)
  assert.equal(result.status,0,command+' '+args.join(' ')+': '+(result.error??result.stderr))
  return result.stdout
}
try{
  const packs=join(temp,'packs'), consumer=join(temp,'consumer')
  mkdirSync(packs);mkdirSync(consumer)
  pnpm(['pack','--pack-destination',packs],root)
  const archives=readdirSync(packs).filter(x=>x.endsWith('.tgz'))
  assert.equal(archives.length,1)
  const archive=resolve(packs,archives[0])
  writeFileSync(join(consumer,'package.json'),JSON.stringify({name:'clock-independent-consumer',private:true,type:'module',dependencies:{'@nuxt-layers/clock':'file:'+archive}},null,2))
  // Disable automatic optional-peer installation, not supply-chain checks.
  writeFileSync(join(consumer,'.npmrc'),readFileSync(join(root,'.npmrc'),'utf8')+'\nauto-install-peers=false\n')
  pnpm(['install','--lockfile-only','--ignore-scripts'],consumer)
  pnpm(['install','--frozen-lockfile','--ignore-scripts'],consumer)
  const pkg=JSON.parse(readFileSync(join(consumer,'node_modules/@nuxt-layers/clock/package.json'),'utf8'))
  const entry=pkg.exports['./core']
  assert.equal(typeof entry,'object','CLK-061 compiled public core entry required')
  assert.match(entry.types,/\.d\.(?:ts|mts)$/)
  assert.match(entry.import??entry.default,/\.(?:js|mjs)$/)
  const probe=`import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createClock,createRequiredClock,parse,parseDuration,serialise} from '@nuxt-layers/clock/core';
const require=createRequire(import.meta.url);
for(const name of ['nuxt','vue','nitropack','@nuxt-layers/ui','@nuxt-layers/error-normalisation']){
  assert.throws(()=>require.resolve(name),{code:'MODULE_NOT_FOUND'});
}
const clock=createRequiredClock({now:()=> '2026-11-05T14:30:00.123456789Z'});
assert.equal(clock.now(),'2026-11-05T14:30:00.123456789Z');
assert.equal(serialise(parse('date','2024-02-29')),'2024-02-29');
assert.equal(parseDuration('PT90M').text,'PT90M');
assert.equal(createClock().toInstant('2026-11-05T14:30:00+00:00[Europe/London]'),'2026-11-05T14:30:00Z');
console.log('CLK-061 independent core executed');`
  writeFileSync(join(consumer,'probe.mjs'),probe)
  run(process.execPath,['probe.mjs'],consumer)
  for(const feature of ['Temporal','DurationFormat']){
    const disabled=feature==='Temporal'?"Object.defineProperty(globalThis,'Temporal',{value:undefined,configurable:true})":"Object.defineProperty(Intl,'DurationFormat',{value:undefined,configurable:true})"
    writeFileSync(join(consumer,'unsupported.mjs'),disabled+";try{await import('@nuxt-layers/clock/core');throw Error('Unexpected import success')}catch(e){if(e.message==='Unexpected import success'||!/(Node|browser|runtime)/i.test(e.message))throw e;console.log('CLK-062 unsupported runtime refused: '+e.message)}")
    run(process.execPath,['unsupported.mjs'],consumer)
  }
}finally{rmSync(temp,{recursive:true,force:true})}
