#!/usr/bin/env node
'use strict';

/*
 * Puts the demo back to its starting point after a live increment (run from the chat: "Reset the demo").
 *
 *  - restores apps/qz-assistant to the last commit (the live WI-202 change is undone)
 *  - removes WI-202 / WI-999 runs from observability/ and results/
 *  - makes the WI-201 reference run active again
 *
 * Uses git for the restore. This script is a person's tool for resetting a demo; agents never run
 * destructive git directly (the guard blocks it).
 */

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const git = (args) => spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' });

const restore = git(['checkout', 'HEAD', '--', 'apps/qz-assistant']);
const clean = git(['clean', '-fdq', '--', 'apps/qz-assistant/src', 'apps/qz-assistant/public', 'apps/qz-assistant/test', 'apps/qz-assistant/e2e']);
console.log(restore.status === 0 && clean.status === 0 ? 'apps/qz-assistant restored to the last commit' : `git restore failed: ${restore.stderr || clean.stderr}`);

for (const base of ['observability', 'results']) {
  const dir = path.join(ROOT, base);
  if (!fs.existsSync(dir)) continue;
  for (const name of fs.readdirSync(dir)) {
    if (/^WI-(202|999)-/.test(name)) { fs.rmSync(path.join(dir, name), { recursive: true, force: true }); console.log(`removed ${base}/${name}`); }
  }
}

const ref = fs.existsSync(path.join(ROOT, 'observability')) && fs.readdirSync(path.join(ROOT, 'observability')).filter((n) => n.startsWith('WI-201-')).sort().pop();
if (ref) {
  fs.copyFileSync(path.join(ROOT, 'observability', ref, 'run.json'), path.join(ROOT, 'observability', 'active-run.json'));
  console.log(`active run: ${ref}`);
} else {
  console.log('no WI-201 run found; run: node demo/prep.js');
}
spawnSync('bun', ['.kiro/tools/qz-platform-integrity.ts', 'write'], { cwd: ROOT, stdio: 'ignore', shell: true });
