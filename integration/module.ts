import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { addServerHandler, defineNuxtModule, resolvePath } from 'nuxt/kit'

/** `clock` in the host's Nuxt configuration: deployment-level options only. */
export type ClockModuleOptions = {
  diagnostics?: {
    /** `clock.diagnostics.route`: register `GET /api/clock/diagnostics`. Default false. */
    route?: boolean
    /** Path to a server file whose default export is the route's ports (caller, decide, optional preferences and provider). */
    ports?: string
  }
}

const invalidConfig = (detail: string) => new Error(`CLOCK_INVALID_CONFIG: ${detail}`)

export default defineNuxtModule<ClockModuleOptions>({
  meta: { name: '@nuxt-layers/clock', configKey: 'clock' },
  defaults: { diagnostics: { route: false } },
  async setup(options, nuxt) {
    const route = options.diagnostics?.route ?? false
    if (route === false) return
    if (route !== true) throw invalidConfig('clock.diagnostics.route must be a boolean')
    const ports = options.diagnostics?.ports
    if (typeof ports !== 'string' || !ports) throw invalidConfig('clock.diagnostics.route requires clock.diagnostics.ports')
    const resolved = await resolvePath(ports)
    if (!existsSync(resolved)) throw invalidConfig(`clock.diagnostics.ports not found: ${ports}`)
    nuxt.options.alias['#clock-diagnostics-ports'] = resolved
    nuxt.hook('nitro:config', config => {
      config.alias = { ...config.alias, '#clock-diagnostics-ports': resolved }
    })
    addServerHandler({
      route: '/api/clock/diagnostics',
      handler: fileURLToPath(new URL('../server/diagnostics-route.ts', import.meta.url)),
      lazy: false,
    })
  },
})
