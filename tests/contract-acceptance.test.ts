import { readFileSync } from 'node:fs'
import { describe, expect, expectTypeOf, it } from 'vitest'
import * as core from '@nuxt-layers/clock/core'
import * as settings from '@nuxt-layers/clock/settings'
import * as errors from '@nuxt-layers/clock/errors'
import * as messages from '@nuxt-layers/clock/messages'
import type { Catalogue } from '@nuxt-layers/error-normalisation'
import { fixedPort, fixedInstant } from './fixtures/reference'

const read = (file: string) => JSON.parse(readFileSync(new URL('../'+file, import.meta.url), 'utf8'))
const expectedOperations = [
 'now','read','today','parse','isValid','serialise','parsePattern','formatPattern','parseInterchange','formatInterchange',
 'format','formatRange','formatRelative','formatDuration','htmlDateTime','resolveLocale','toZone','resolveLocal','toInstant',
 'add','compare','difference','midpoint','parseDuration','isValidDuration','serialiseDuration','negateDuration','totalDuration',
 'compareDurations','parseInterval','isValidInterval','serialiseInterval','contains','overlaps','intersect','intervalLength',
 'calendarFacts','calendarDifference','periodOf','civilDay','round','describeZone','transition','runtimeZoneHint','isValidTimeZone','timeZones',
].sort()
describe('published contract', () => {
  it('CLK-039 exact public entry points and operation sets', () => {
    expect(Object.keys(read('package.json').exports).sort()).toEqual(['.','./core','./server','./diagnostics-server','./errors','./messages','./settings','./settings/declarations.json','./i18n/en-GB.json','./help/*','./tailwind.css'].sort())
    expect(Object.keys(core.createClock()).sort()).toEqual(expectedOperations)
    expect(Object.keys(core).sort()).toEqual([...expectedOperations.filter(x => x !== 'read'),'createClock','createRequiredClock','ClockError','displayCalendars'].sort())
    expect(Object.keys(settings).sort()).toEqual(['clockSettingDeclarations','clockPreferenceDefaults','validateClockPreferences','validateClockSetting','createClockSettingValidator'].sort())
    expect(Object.keys(errors).sort()).toEqual(['clockErrorCatalogue','normaliseClockFailure','clockErrorMessageKey'].sort())
    expect(Object.keys(messages).sort()).toEqual(['clockMessages','createClockMessages','createLocalisedClockMessages'].sort())
  })
  it('CLK-039 public types do not require framework or Temporal objects', () => {
    expectTypeOf<core.ClockPort['now']>().returns.toEqualTypeOf<string>()
    expectTypeOf<ReturnType<typeof core.createClock>>().toEqualTypeOf<ReturnType<typeof core.createRequiredClock>>()
    expectTypeOf(core.parse).returns.toEqualTypeOf<core.Value>()
    expectTypeOf(core.createClock().read).returns.toEqualTypeOf<core.Reading>()
    expectTypeOf(core.intersect).returns.toEqualTypeOf<core.Interval | null>()
    expectTypeOf(errors.clockErrorCatalogue).toEqualTypeOf<Catalogue>()
    expectTypeOf(settings.createClockSettingValidator).returns.toEqualTypeOf<(context: {value: unknown}) => Promise<boolean>>()
    expectTypeOf(core.createClock({}, fixedPort()).now()).toEqualTypeOf<string>()
  })
  it('CLK-041 identical immutable declared settings and manifest resources', () => {
    const declared = read('settings/declarations.json')
    expect(settings.clockSettingDeclarations).toEqual(declared)
    expect(Object.isFrozen(settings.clockSettingDeclarations.settings)).toBe(true)
    expect(Object.isFrozen(settings.clockPreferenceDefaults)).toBe(true)
    for (const item of settings.clockSettingDeclarations.settings) {
      expect(item.scopes).toEqual(item.key === 'clock.diagnostics.route' ? ['deployment'] : ['deployment','tenant','group'])
      expect(item.sensitive).toBe(false)
      expect(Object.isFrozen(item.scopes)).toBe(true)
      expect(Object.isFrozen(item.schema)).toBe(true)
    }
    expect(settings.clockPreferenceDefaults).toEqual({locale:'en-GB',timeZone:'UTC',hourCycle:'h23',firstDayOfWeek:1,calendar:'gregory',datePattern:'dd/MM/yyyy',timePattern:'HH:mm:ss',dateTimePattern:'dd/MM/yyyy HH:mm:ss'})
    expect(settings.clockSettingDeclarations.precedence).toEqual(['call option','instance setting','viewer (Profile)','group','tenant','deployment','Clock default'])
  })
  it('CLK-042 each declared validator has equivalent default, alternate and refusal behaviour', async () => {
    const cases = [
      ['clock.locale','fr-FR','not a tag'],
      ['clock.timeZone','Asia/Tokyo','+01:00'],
      ['clock.hourCycle','h12','h25'],
      ['clock.firstDayOfWeek',7,0],
      ['clock.calendar','hebrew','unknown'],
      ['clock.datePattern','yyyy-MM-dd','yyyy-yyyy'],
      ['clock.timePattern','h:mm a','hh:mm'],
      ['clock.dateTimePattern','yyyy-MM-dd HH:mm:ss','dd/MM'],
      ['clock.diagnostics.route',true,'true'],
    ] as const
    for (const [key,valid,invalid] of cases) {
      const item = settings.clockSettingDeclarations.settings.find(x => x.key === key)!
      const validate = settings.createClockSettingValidator(key)
      for (const v of [valid,item.default]) {
        expect(() => settings.validateClockSetting(key,v)).not.toThrow()
        expect(await validate({value:v})).toBe(true)
      }
      for (const v of [invalid,null,undefined,{},[]]) {
        expect(() => settings.validateClockSetting(key,v)).toThrowError('CLOCK_INVALID_CONFIG')
        expect(await validate({value:v})).toBe(false)
      }
    }
    expect(() => settings.createClockSettingValidator('clock.unknown')).toThrowError('CLOCK_INVALID_CONFIG')
    const input = Object.freeze({timeZone:'Asia/Tokyo',firstDayOfWeek:8})
    expect(() => settings.validateClockPreferences(input)).toThrowError('CLOCK_INVALID_CONFIG')
    expect(input).toEqual({timeZone:'Asia/Tokyo',firstDayOfWeek:8})
  })
  it('CLK-043 only applies supplied settings and explicit call overrides', () => {
    const resolved = settings.validateClockPreferences({locale:'en-GB',timeZone:'Asia/Tokyo',firstDayOfWeek:7})
    const clock = core.createClock(resolved,fixedPort())
    expect(clock.today()).toBe('2026-11-09')
    expect(clock.today('UTC')).toBe('2026-11-08')
    expect(clock.periodOf({kind:'date',value:'2026-11-08'},'week').start).toBe('2026-11-08')
    expect(clock.periodOf({kind:'date',value:'2026-11-08'},'week',{firstDayOfWeek:1}).start).toBe('2026-11-02')
    expect(clock.now()).toBe(fixedInstant)
  })
  it('CLK-044 locale fallback is per-key, rejects non-string overrides and never evaluates text', () => {
    const a='clock.diagnostics.title', b='clock.diagnostics.refresh', c='clock.diagnostics.label'
    const t=messages.createLocalisedClockMessages('fr-CA',{
      'fr-CA':{[a]:'Québec',[b]:42},
      fr:{[a]:'France',[b]:'Actualiser'},
      'en-GB':{[c]:'Clock label'},
    })
    expect(t(a)).toBe('Québec')
    expect(t(b)).toBe('Actualiser')
    expect(t(c)).toBe('Clock label')
    expect(t('clock.missing')).toBe('clock.missing')
    expect(t('toString')).toBe('toString')
    expect(messages.createLocalisedClockMessages('fr-CA',{fr:{[a]:'France'}},{[a]:'Explicit'})(a)).toBe('Explicit')
    const text='<img src=x onerror=alert(1)>'
    expect(messages.createClockMessages({'clock.test':'{text}'})('clock.test',{text})).toBe(text)
  })
  it('CLK-040/054 default projection does not disclose raw provider or hostile exception data', () => {
    const secret = 'private-test-marker'
    for (const raw of [new Error(secret), {message:secret,code:'CLOCK_PROVIDER_UNAVAILABLE'}, new Proxy({}, {getPrototypeOf(){throw Error(secret)},get(){throw Error(secret)}})]) {
      const result=errors.normaliseClockFailure(raw)
      expect(result.public.code).toBe('unclassified')
      expect(JSON.stringify(result.public)).not.toContain(secret)
    }
  })
})
