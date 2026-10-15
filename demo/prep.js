#!/usr/bin/env node
'use strict';

/*
 * One-time demo preparation (run it from the Kiro chat: "Prepare the demo").
 *
 *  1. Installs the end-to-end test runner the assistant app already declares (@playwright/test, dev only).
 *     No browser is downloaded on Windows: the suite uses the laptop's Microsoft Edge.
 *  2. Replays the WI-201 reference run (zero credits) so observability/ and results/ are populated.
 *  3. Runs the preflight checks.
 */

const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const step = (title, cmd, cwd = ROOT) => {
  process.stdout.write(`\n== ${title}\n`);
  const r = spawnSync(cmd, { cwd, shell: true, encoding: 'utf8' });
  const out = `${r.stdout || ''}${r.stderr || ''}`.trim().split('\n');
  process.stdout.write(out.slice(-8).join('\n') + '\n');
  return r.status === 0;
};

step('install the e2e test runner (dev dependency already in package.json)', 'npm install --no-audit --no-fund', path.join(ROOT, 'apps', 'qz-assistant'));
if (process.platform !== 'win32') step('browser for e2e (non-Windows only)', 'npx playwright install chromium', path.join(ROOT, 'apps', 'qz-assistant'));
step('replay the WI-201 reference run (zero credits)', 'node demo/reference-run.js --clean');
step('preflight', 'node harness/run.js preflight');
