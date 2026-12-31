import { defineConfig } from '@playwright/test';

const remote = process.env.BASE_URL;

export default defineConfig({
  testDir: 'e2e',
  timeout: 40000,
  use: {
    baseURL: remote ?? 'http://localhost:4173',
    channel: 'msedge',
    launchOptions: {
      args: [
        '--enable-webgl',
        '--ignore-gpu-blocklist',
        '--use-gl=angle',
      ],
    },
  },
  webServer: remote
    ? undefined
    : {
        command: 'npm run preview -- --port 4173 --strictPort',
        url: 'http://localhost:4173',
        reuseExistingServer: !process.env.CI,
      },
});
