import { defineConfig } from '@playwright/test'

const local = 'http://127.0.0.1:5273'
const sandbox = 'http://127.0.0.1:5274'
export default defineConfig({
  testDir: './tests',
  timeout: 30_000,
  workers: 2,
  use: { viewport: { width: 1400, height: 940 }, trace: 'retain-on-failure' },
  projects: [
    { name: 'alggtta', use: { baseURL: local } },
    { name: 'sandbox', use: { baseURL: sandbox } },
    { name: 'webkit', use: { baseURL: local, browserName: 'webkit' } },
  ],
  webServer: [
    { command: 'npm run dev -- --port 5273 --host 127.0.0.1 --strictPort', url: local, reuseExistingServer: !process.env.CI },
    { command: 'VITE_SANDBOX=true npm run dev -- --bypass-lock --port 5274 --host 127.0.0.1 --strictPort', url: sandbox, reuseExistingServer: !process.env.CI },
  ],
})
