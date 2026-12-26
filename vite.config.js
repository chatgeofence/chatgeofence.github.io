import { defineConfig } from 'vite'
export default defineConfig({
  root: 'studio',
  base: './',
  build: { outDir: '../dist', emptyOutDir: true, chunkSizeWarningLimit: 1800 },
})
