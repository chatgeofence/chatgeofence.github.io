import { defineConfig } from 'vite'
export default defineConfig({
  root: 'studio',
  base: './',
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 1800,
    // Pages already publishes the original media here. Keep the same paths
    // for local previews without staging another copy of every film.
    rolldownOptions: {
      output: {
        assetFileNames(asset) {
          return asset.names.some((name) => /\.(mp4|jpg)$/i.test(name))
            ? 'studio/media/[name][extname]'
            : 'assets/[name]-[hash][extname]'
        },
      },
    },
  },
})
