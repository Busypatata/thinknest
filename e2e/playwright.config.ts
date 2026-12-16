import { defineConfig } from '@playwright/test';

// Run `npm run dev` (and `npm run db:seed`) first. Override URLs with E2E_URL / E2E_API if needed.
export default defineConfig({
  testDir: '.',
  timeout: 60_000,
  workers: 1,
  reporter: [['list']],
  use: { launchOptions: process.env.E2E_CHROMIUM ? { executablePath: process.env.E2E_CHROMIUM } : {}, baseURL: process.env.E2E_URL ?? 'http://localhost:5173', trace: 'retain-on-failure', screenshot: 'only-on-failure' },
});
