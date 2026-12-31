import { defineConfig } from '@playwright/test';

const remote = process.env.BASE_URL;

export default defineConfig({
  testDir: 'e2e',
  timeout: 30000,
  use: {
    baseURL: remote ?? 'http://localhost:4173',
    channel: 'msedge',
  },
  webServer: remote
    ? undefined
    : {
        command: 'npm run preview -- --port 4173 --strictPort',
        url: 'http://localhost:4173',
        reuseExistingServer: !process.env.CI,
      },
});
