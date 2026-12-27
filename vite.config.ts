import { defineConfig } from 'vite'

const isStandalone =
  (globalThis as { process?: { env?: Record<string, string> } }).process?.env?.STANDALONE === '1'

export default defineConfig({
  build: {
    // standalone.mjs stages the active public assets for both production builds.
    copyPublicDir: false,
    chunkSizeWarningLimit: 900,
    rollupOptions: isStandalone
      ? {}
      : {
          output: {
            manualChunks(id) {
              if (id.includes('node_modules/three')) return 'three-vendor'
              if (id.includes('node_modules/@dimforge/rapier3d-compat')) return 'rapier-vendor'
              if (id.includes('node_modules/@supabase')) return 'supabase-vendor'
              return undefined
            },
          },
        },
  },
})
