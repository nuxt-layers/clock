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

  it('keeps host assurance separate from ordinary time and explains deliberate DST rejection', () => {
    expect(template).toContain('name="infrastructure-assurance"')
    expect(template).toContain('Ordinary sample and runtime provenance')
    expect(template).not.toContain('>Not verified</p>')
    expect(component).toContain("ref('2026-10-25T03:30:00')")
    expect(component).toContain('This local time occurs twice.')
    expect(component).toContain('This local time does not exist')
    expect(template).toContain('Autumn overlap')
    expect(template).toContain('Spring gap')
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
