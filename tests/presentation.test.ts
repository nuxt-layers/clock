import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const component = readFileSync(new URL('../app/components/clock/Diagnostics.vue', import.meta.url), 'utf8')
const template = component.split('<template>')[1] ?? ''

describe('Clock presentation ownership', () => {
  it('uses semantic utilities rather than private CSS, theme variables or mode-specific colours', () => {
    expect(template).not.toMatch(/<style\b|\sstyle=|\s:style=|--(?:ui|api|tm)-|\bdark:|\b(?:bg|text|border|outline)-(?:white|black|gray|slate|red|blue|green|yellow)\b/)
    expect(template).not.toMatch(/\b(?:outline|outline-offset|border|ring)-\d+\b/)
    expect(template).toContain('focus-visible:outline-focus')
    expect(template).toContain('focus-visible:outline-offset-focus')
    expect(template).toContain('bg-fill-input-default')
    expect(template).toContain('bg-fill-error-default')
    expect(template).toContain('bg-fill-warning-default')
  })

  it('publishes its own presentation source registration without defining another theme', () => {
    const css = readFileSync(new URL('../tailwind.css', import.meta.url), 'utf8')
    expect(css).toContain('@source "./app/components"')
    expect(css).not.toMatch(/@theme|--(?:ui|api|tm)-/)
    const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
    expect(manifest.exports['./tailwind.css']).toBe('./tailwind.css')
    expect(manifest.dependencies?.['@nuxt-layers/theme-manager']).toBeUndefined()
  })
})
