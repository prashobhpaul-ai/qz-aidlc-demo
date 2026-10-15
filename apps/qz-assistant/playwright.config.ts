import { defineConfig } from '@playwright/test';

// End-to-end suite for the QualiZeal Assistant. Not installed by default (the app has no dependencies).
// To run: npm i -D @playwright/test && npx playwright install chromium && npm start && npx playwright test
export default defineConfig({
  testDir: './e2e/tests',
  use: { baseURL: process.env.BASE_URL ?? 'http://localhost:3200', permissions: ['microphone'] },
  projects: [
    { name: 'api', testMatch: /api\/.*\.spec\.ts/ },
    { name: 'ui', testMatch: /ui\/.*\.spec\.ts/ },
  ],
});
