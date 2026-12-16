import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { describe, expect, it } from 'vitest'
const host=fileURLToPath(new URL('..',import.meta.url))
describe('CLK-049/055 startup refuses invalid Clock composition',()=>{
 for(const [label,clock] of [
   ['missing binding',{diagnostics:{route:true,ports:undefined}}],
   ['wrong route flag',{diagnostics:{route:'yes'}}],
   ['missing binding module',{diagnostics:{route:true,ports:'~~/nonexistent-clock-binding'}}],
 ] as const){
   it(label,()=>{
     // Temporary host config lives within the installed fixture so Nuxt resolves its own dependencies.
     const dir=mkdtempSync(join(host,'.clock-startup-'))
     try{
       const config=join(dir,'nuxt.config.ts')
       writeFileSync(config,'export default '+JSON.stringify({extends:['@nuxt-layers/clock'],clock}))
       const result=spawnSync(process.execPath,[join(host,'node_modules/nuxt/bin/nuxt.mjs'),'prepare',dir],{cwd:host,encoding:'utf8',timeout:90000})
       expect(result.error).toBeUndefined()
       expect(result.status).not.toBe(0)
       expect(result.stdout+result.stderr).toContain('CLOCK_INVALID_CONFIG')
     }finally{rmSync(dir,{recursive:true,force:true})}
   },100000)
 }
})
