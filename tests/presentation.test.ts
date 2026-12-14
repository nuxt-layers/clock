import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const component = readFileSync(new URL('../app/components/clock/Diagnostics.vue', import.meta.url), 'utf8')
const template = component.split('<template>')[1] ?? ''
const messages = JSON.parse(readFileSync(new URL('../i18n/en-GB.json', import.meta.url), 'utf8')) as Record<string, string>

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
    expect(template).toContain("t('clock.diagnostics.assurance.provenance')")
    expect(messages['clock.diagnostics.assurance.provenance']).toBe('Ordinary sample and runtime provenance')
    expect(component).toContain("ref('2026-10-25T03:30:00')")
    expect(component).toContain("'clock.diagnostics.dst.guidance.ambiguous'")
    expect(component).toContain("'clock.diagnostics.dst.guidance.nonexistent'")
    expect(messages['clock.diagnostics.dst.guidance.ambiguous']).toMatch(/^This local time occurs twice\./)
    expect(messages['clock.diagnostics.dst.guidance.nonexistent']).toMatch(/^This local time does not exist/)
    expect(template).toContain("t('clock.diagnostics.dst.overlap')")
    expect(template).toContain("t('clock.diagnostics.dst.gap')")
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
