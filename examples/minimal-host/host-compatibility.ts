import { defineNuxtConfig } from 'nuxt/config'

// Generic host tooling: translate the legacy CSS option before Vite resolves it.
export default defineNuxtConfig({
  css: ['~/assets/css/clock-presentation.css'],
  nitro: { esbuild: { options: { target: 'es2022' } } },
  vite: {
    plugins: [{
      name: 'test-host-css-sourcemap-compatibility',
      enforce: 'pre',
      config(config) {
        const legacy = config.css?.devSourcemap
        if (legacy === undefined || !config.css) return
        delete config.css.devSourcemap
        const dev = config.dev ??= {}
        const previous = dev.sourcemap
        dev.sourcemap = typeof previous === 'boolean'
          ? { js: previous, css: previous }
          : { ...previous, css: previous?.css ?? legacy }
      },
    }],
  },
})
