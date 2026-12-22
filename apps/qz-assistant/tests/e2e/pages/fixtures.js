// Owner: Prashobh using Qz-AIDLC | Timestamp: 2026-12-22 15:21:35 +05:30
'use strict';

// The test object every spec uses. A script error anywhere in the page fails the test, even when each step passed.
const base = require('@playwright/test');

const test = base.test.extend({
  noScriptErrors: [async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await use();
    base.expect(errors, 'script errors in the page').toEqual([]);
  }, { auto: true }],
});

module.exports = { test, expect: base.expect };
