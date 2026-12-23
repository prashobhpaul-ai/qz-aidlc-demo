// Owner: Prashobh using Qz-AIDLC | Timestamp: 2026-12-24 01:31:33 +05:30
'use strict';

// End-to-end tests run in a real browser: Microsoft Edge on Windows (already installed, nothing to download),
// Chromium elsewhere. QZ_E2E_HEADED=1 shows the browser; QZ_E2E_EXECUTABLE points at a specific browser binary.
const { defineConfig } = require('@playwright/test');

const port = Number(process.env.QZ_E2E_PORT) || 3299;
const channel = process.env.QZ_E2E_CHANNEL || (process.platform === 'win32' ? 'msedge' : undefined);

module.exports = defineConfig({
  testDir: './tests/e2e',
  timeout: 30000,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    viewport: { width: 1360, height: 860 },
    headless: process.env.QZ_E2E_HEADED !== '1',
    ...(channel ? { channel } : {}),
    ...(process.env.QZ_E2E_EXECUTABLE ? { launchOptions: { executablePath: process.env.QZ_E2E_EXECUTABLE } } : {}),
  },
  webServer: {
    command: 'node server.js',
    cwd: __dirname,
    env: { PORT: String(port) },
    url: `http://127.0.0.1:${port}/api/health`,
    reuseExistingServer: false,
    timeout: 20000,
  },
});
