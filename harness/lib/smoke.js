'use strict';

// Opens the app the way a person would: starts the server on a free port, loads the page in a real browser and lists
// every script error, failed request and console error. Prints one JSON line. Run by runnable.js as its own process.

const path = require('node:path');

const APP = path.resolve(__dirname, '..', '..', require('./common').APP);

(async () => {
  const errors = [];
  let server; let browser;
  try {
    const { chromium } = require('@playwright/test');
    const { use } = require(path.join(APP, 'playwright.config.js'));
    server = require(path.join(APP, 'server.js')).createServer();
    await new Promise((ok, no) => { server.once('error', no); server.listen(0, '127.0.0.1', ok); });
    const url = `http://127.0.0.1:${server.address().port}/`;
    browser = await chromium.launch({ headless: true, channel: use.channel, ...(use.launchOptions || {}) });
    const page = await browser.newPage();
    page.on('pageerror', (e) => errors.push(`script error: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console error: ${m.text()}`); });
    page.on('requestfailed', (r) => errors.push(`failed request: ${new URL(r.url()).pathname}`));
    page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} for ${new URL(r.url()).pathname}`); });
    await page.goto(url, { waitUntil: 'networkidle', timeout: 20000 });
  } catch (e) {
    errors.push(String(e.message || e).split('\n')[0]);
  } finally {
    if (browser) await browser.close().catch(() => {});
    if (server) server.close();
  }
  process.stdout.write(`${JSON.stringify({ errors: [...new Set(errors)] })}\n`);
  process.exit(0);
})();
