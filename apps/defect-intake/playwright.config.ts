import { defineConfig } from '@playwright/test';

// End-to-end suite for Defect Intake. Not installed by default (the app has no dependencies);
// to run it: npm i -D @playwright/test, npx playwright install chromium, npm start, npx playwright test.
export default defineConfig({
  testDir: './e2e/tests',
  use: { baseURL: process.env.BASE_URL ?? 'http://localhost:3000' },
  projects: [
    { name: 'api', testMatch: /api\/.*\.spec\.ts/ },
    { name: 'ui', testMatch: /ui\/.*\.spec\.ts/ },
  ],
});
