// Inventory only. No status is inferred from a test name or file being present.
import {readFileSync,existsSync,writeFileSync,mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const root=fileURLToPath(new URL('..',import.meta.url))
const spec=readFileSync(join(root,'docs/test-specification.md'),'utf8')
const matrix=spec.slice(spec.indexOf('## 2. Phase 1'),spec.indexOf('## 3. Phase 2'))
const rows=[...matrix.matchAll(/^\| (CLK-\d{3}) .*? \| .*? \| .*? \| (.*?) \|$/gm)]
assert.equal(rows.length,68)
const semantic='tests/semantic-acceptance.test.ts'
const contract='tests/contract-acceptance.test.ts'
const host='examples/minimal-host/tests/request-acceptance.test.ts'
const browser='examples/minimal-host/tests/presentation.mjs'
const bench='verification/clock.performance.test.ts'
const map=n=>{
 if(n<=38)return [semantic,'tests/core.test.ts','tests/calendar-zones-formatting.test.ts','tests/durations-intervals.test.ts','tests/interchange.test.ts','tests/pattern-additions.test.ts','tests/public-surface.test.ts','tests/trusted-time.test.ts','tests/runtime-assumptions.test.ts']
 if(n===39)return [contract,'tests/public-contract.types.ts']
 if(n<=44)return [contract,'tests/resources.test.ts','tests/error-normalisation.test.ts']
 if(n===45)return ['tests/resources.test.ts',browser,'docs/test-acceptance-evidence.md']
 if(n===46||n===48)return [host]
 if(n===47)return ['tests/trusted-time.test.ts',host]
 if(n===49)return ['tests/diagnostics-route.test.ts','examples/minimal-host/tests/disabled-route.test.ts']
 if(n<=54)return [host,'tests/diagnostics-route.test.ts',contract]
 if(n===55)return ['examples/minimal-host/tests/clock.e2e.test.ts','examples/minimal-host/tests/browsers.mjs']
 if(n<=60)return [browser,'tests/presentation.test.ts','docs/test-acceptance-evidence.md']
 if(n===61)return ['verification/consumer.mjs','tests/architecture-acceptance.test.ts','scripts/check-composition.mjs']
 if(n===62)return ['verification/consumer.mjs','tests/runtime-assumptions.test.ts','examples/minimal-host/tests/browsers.mjs']
 if(n===63)return [semantic,bench]
 if(n<=65)return [bench,'docs/test-acceptance-evidence.md']
 if(n===66)return ['tests/calendar-zones-formatting.test.ts','docs/test-acceptance-evidence.md']
 if(n===67)return ['tests/architecture-acceptance.test.ts','docs/test-acceptance-evidence.md']
 return ['docs/test-acceptance-evidence.md']
}
const report=rows.map(([,id,environment])=>{const paths=map(Number(id.slice(4)));for(const path of paths)assert.ok(existsSync(join(root,path)),id+' missing '+path);return {id,environment,plannedEvidence:paths,status:'not-assessed'}})
mkdirSync(join(root,'coverage'),{recursive:true})
writeFileSync(join(root,'coverage/requirement-inventory.json'),JSON.stringify(report,null,2)+'\n')
console.log('68 requirement groups inventoried; no coverage or acceptance result inferred.')
