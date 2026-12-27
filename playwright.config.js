import { defineConfig } from '@playwright/test'
const remote = process.env.STUDIO_URL
export default defineConfig({
  testMatch: '**/tests/*.spec.js',
  workers: 1,
  use: {
    baseURL: remote || 'http://127.0.0.1:4199',
    viewport: { width: 1370, height: 830 },
    launchOptions: {
      executablePath: process.env.STUDIO_CHROME,
      args: ['--enable-unsafe-swiftshader'],
    },
  },
  webServer: remote
    ? undefined
    : {
        command: 'npm run preview -- --host 127.0.0.1 --port 4199 --strictPort',
        url: 'http://127.0.0.1:4199',
      },
})
