import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { clockMessages, createClockMessages } from '../shared/messages'
import { displayCalendars } from '../shared/core'
import { clockSettingDeclarations } from '../shared/settings'

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')
const component = read('../app/components/clock/Diagnostics.vue') + read('../app/composables/useClockDiagnostics.ts')
const template = read('../app/components/clock/Diagnostics.vue').split('<template>')[1] ?? ''
const manifest = JSON.parse(read('../package.json'))

describe('Clock interface messages (i18n/)', () => {
  it('uses only namespaced keys with non-empty en-GB text', () => {
    for (const [key, text] of Object.entries(clockMessages)) {
      expect(key).toMatch(/^clock\.(?:error|diagnostics)\.[A-Za-z0-9_.-]+$/)
      // Error keys are `clock.error.` + the code without CLOCK_, in kebab case.
      if (key.startsWith('clock.error.')) expect(key).toMatch(/^clock\.error\.[a-z]+(?:-[a-z]+)*$/)
      expect(text.trim(), key).not.toBe('')
    }
  })

  it('defines every message key the diagnostic workspace uses', () => {
    const used = new Set([...component.matchAll(/'(clock\.(?:error|diagnostics)\.[A-Za-z0-9_.-]+)'/g)].map(match => match[1]!))
    const prefixes = new Set([...component.matchAll(/label\('(clock\.diagnostics\.[A-Za-z]+)'/g)].map(match => match[1]!))
    for (const key of used) if (!prefixes.has(key)) expect(clockMessages[key], key).toBeDefined()
    // Template-literal families: every value the workspace can show has a message.
    for (const state of ['observed', 'stale', 'unavailable', 'checking', 'noAccess']) expect(clockMessages[`clock.diagnostics.state.${state}`]).toBeDefined()
    for (const policy of ['reject', 'earlier', 'later', 'compatible']) expect(clockMessages[`clock.diagnostics.dst.policy.${policy}`]).toBeDefined()
    for (const unit of ['days', 'weeks', 'months', 'years', 'hours', 'minutes', 'seconds', 'milliseconds']) expect(clockMessages[`clock.diagnostics.unit.${unit}`]).toBeDefined()
    for (const source of ['system-clock', 'host-provider']) expect(clockMessages[`clock.diagnostics.source.${source}`]).toBeDefined()
    for (const source of ['host-resolved', 'clock-defaults']) expect(clockMessages[`clock.diagnostics.preferenceSource.${source}`]).toBeDefined()
    for (let day = 1; day <= 7; day++) expect(clockMessages[`clock.diagnostics.weekday.${day}`]).toBeDefined()
    for (const calendar of displayCalendars) expect(clockMessages[`clock.diagnostics.calendar.${calendar}`], calendar).toBeDefined()
    for (const unit of ['day', 'week', 'month', 'quarter', 'year']) expect(clockMessages[`clock.diagnostics.period.${unit}`]).toBeDefined()
    expect(clockMessages['clock.diagnostics.assurance.not-verified']).toBeDefined()
    expect(clockMessages['clock.diagnostics.evidence.runtime-reported']).toBeDefined()
  })

  it('has no hard-coded interface text in the workspace template', () => {
    const withoutBindings = template.replace(/\{\{[\s\S]*?\}\}/g, '')
    const textNodes = [...withoutBindings.matchAll(/>([^<]+)</g)].map(match => match[1]!.trim()).filter(Boolean)
    expect(textNodes).toEqual([])
    expect(template).not.toMatch(/\s(?:aria-label|title|placeholder)="/)
  })

  it('applies host overrides after source defaults and keeps gaps visible', () => {
    const t = createClockMessages({ 'clock.diagnostics.title': 'Vérification de l’horloge', 'other.key': 'ignored', 'clock.diagnostics.intro': 42 })
    expect(t('clock.diagnostics.title')).toBe('Vérification de l’horloge')
    expect(t('clock.diagnostics.intro')).toBe(clockMessages['clock.diagnostics.intro'])
    expect(t('other.key')).toBe('other.key')
    expect(t('clock.diagnostics.missing')).toBe('clock.diagnostics.missing')
    expect(t('clock.diagnostics.value.utcDate', { date: '2026-11-30' })).toBe('2026-11-30 · UTC')
    expect(t('clock.diagnostics.value.utcDate')).toBe('{date} · UTC')
    expect(createClockMessages()('clock.diagnostics.title')).toBe('Clock verification')
  })

  it('is published as a public export and resource contribution', () => {
    expect(manifest.exports['./messages']).toBe('./shared/messages.ts')
    expect(manifest.exports['./i18n/en-GB.json']).toBe('./i18n/en-GB.json')
    expect(manifest.resources).toContainEqual(expect.objectContaining({ type: 'interface-messages', namespace: 'clock', location: './i18n/', locales: ['en-GB'], access: 'public' }))
  })
})

describe('Clock native help (help/)', () => {
  const contexts = ['clock.diagnostics', 'clock.diagnostics.overview', 'clock.diagnostics.preferences', 'clock.diagnostics.assurance', 'clock.diagnostics.facilities']
  const files = readdirSync(new URL('../help/en-GB/', import.meta.url))

  it('supplies one en-GB topic for every help context the workspace marks', () => {
    const marked = [...template.matchAll(/data-help-context="([^"]+)"/g)].map(match => match[1]!).sort()
    expect(marked).toEqual([...contexts].sort())
    expect(files.sort()).toEqual(contexts.map(context => `${context}.md`).sort())
  })

  it('declares topic metadata and protected access for each topic', () => {
    for (const context of contexts) {
      const topic = read(`../help/en-GB/${context}.md`)
      const front = /^---\n([\s\S]*?)\n---\n/.exec(topic)?.[1] ?? ''
      expect(front, context).toContain(`topic: ${context}`)
      expect(front, context).toContain(`contexts: [${context}]`)
      expect(front, context).toContain('access: protected')
      expect(front, context).toContain('locale: en-GB')
      expect(topic, context).toMatch(/\n# \S/)
      expect(topic, context).not.toMatch(/<script|<iframe|javascript:/i)
    }
  })

  it('is published as a protected resource contribution', () => {
    expect(manifest.exports['./help/*']).toBe('./help/*')
    expect(manifest.resources).toContainEqual(expect.objectContaining({ type: 'native-help', namespace: 'clock', location: './help/', access: 'protected' }))
  })
})

describe('Clock setting declarations and permission (contract 1.3)', () => {
  it('publishes the declarations as an export and a resource', () => {
    expect(manifest.exports['./settings']).toBe('./shared/settings.ts')
    expect(manifest.exports['./settings/declarations.json']).toBe('./settings/declarations.json')
    expect(manifest.resources).toContainEqual(expect.objectContaining({ type: 'setting-declarations', namespace: 'clock', location: './settings/declarations.json', access: 'public' }))
    for (const resource of manifest.resources) expect(resource.release).toBe('contract 1.3')
  })

  it('declares the eight presentation settings and the deployment-only route switch, none sensitive', () => {
    const keys = clockSettingDeclarations.settings.map(setting => setting.key)
    expect(keys).toEqual(['clock.locale', 'clock.timeZone', 'clock.hourCycle', 'clock.firstDayOfWeek', 'clock.calendar', 'clock.datePattern', 'clock.timePattern', 'clock.dateTimePattern', 'clock.diagnostics.route'])
    for (const setting of clockSettingDeclarations.settings) {
      expect(setting.sensitive, setting.key).toBe(false)
      expect(setting.scopes).not.toContain('viewer')
      expect(Object.isFrozen(setting)).toBe(true)
      expect(Object.isFrozen(setting.schema)).toBe(true)
    }
    expect(clockSettingDeclarations.settings.at(-1)).toMatchObject({ default: false, scopes: ['deployment'] })
    expect(clockSettingDeclarations.precedence[0]).toBe('call option')
    expect(clockSettingDeclarations.precedence.at(-1)).toBe('Clock default')
  })

  it('declares the one permission on its resource', () => {
    expect(manifest.resources).toContainEqual(expect.objectContaining({
      type: 'permissions', namespace: 'clock',
      permissions: [expect.objectContaining({ id: 'clock.diagnostics.read', resource: 'clock:diagnostics', risk: 'low' })],
    }))
  })
})
