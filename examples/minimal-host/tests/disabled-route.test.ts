import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { fetch, setup } from '@nuxt/test-utils/e2e'

describe('CLK-049/055 disabled diagnostic contribution',async()=>{
  await setup({rootDir:fileURLToPath(new URL('..',import.meta.url)),nuxtConfig:{clock:{diagnostics:{route:false}}}})
  it('does not register diagnostics but retains the ordinary clock surface',async()=>{
    expect((await fetch('/api/clock/diagnostics')).status).toBe(404)
    expect((await fetch('/api/clock')).status).toBe(200)
  })
})
