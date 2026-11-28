import { defineConfig } from 'vitest/config'

// Static build only: the output in dist/ is plain HTML, JS and assets.
export default defineConfig({
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  test: { include: ['tests/**/*.test.ts'] },
})
