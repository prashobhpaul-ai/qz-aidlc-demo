import { defineConfig } from '@playwright/test';
export default defineConfig({
  retries: 1,
  projects: [
    { name: 'ApiTests', testDir: './src/tests/api' },
    { name: 'UiTests', testDir: './src/tests/ui' },
  ],
});
