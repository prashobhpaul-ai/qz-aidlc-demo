import { defineConfig } from '@playwright/test';

// End-to-end suite for the QualiZeal Assistant.
// Browser choice, no download needed on Windows:
//   1. PW_CHROMIUM_PATH set  -> that browser executable
//   2. PW_CHANNEL set        -> that channel (msedge, chrome)
//   3. Windows               -> the laptop's Microsoft Edge (channel msedge)
//   4. otherwise             -> Playwright's own Chromium (npx playwright install chromium)
const executablePath = process.env.PW_CHROMIUM_PATH;
const channel = executablePath ? undefined : (process.env.PW_CHANNEL || (process.platform === 'win32' ? 'msedge' : undefined));

export default defineConfig({
  testDir: './e2e/tests',
  use: {
    baseURL: process.env.BASE_URL ?? 'http://localhost:3200',
    permissions: ['microphone'],
    ...(channel ? { channel } : {}),
    launchOptions: executablePath ? { executablePath } : {},
  },
  projects: [
    { name: 'api', testMatch: /api\/.*\.spec\.ts/ },
    { name: 'ui', testMatch: /ui\/.*\.spec\.ts/ },
  ],
});
