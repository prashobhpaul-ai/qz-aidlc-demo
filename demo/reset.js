#!/usr/bin/env node
'use strict';

/*
 * Puts the demo back to its starting point after a live increment (run from the chat: "Reset the demo").
 *
 *  - stops the app and the console if they are running
 *  - git: back to the base branch, main moved back to where it was before the live run,
 *    the feature branch and release tag of the live run deleted, apps/qz-assistant restored
 *  - Jira (local): WI-202 and WI-999 back to To Do with no comments; their merge requests removed
 *  - removes WI-202 / WI-999 runs from observability/ and results/ and makes the WI-201 run active again
 *
 * A person's tool for resetting a demo; agents never run destructive git directly (the guard blocks it).
 */

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const tracker = require('../harness/lib/tracker');
const scm = require('../harness/lib/scm');
const git = (args) => scm.git(args);
const LIVE_DEMO = ['WI-202', 'WI-999'];
const cloudMap = tracker.cloud.loadState().map;
const LIVE_KEYS = [...LIVE_DEMO, ...LIVE_DEMO.map((k) => cloudMap[k]).filter(Boolean)];
const LIVE = new RegExp(`^(${LIVE_KEYS.map((k) => k.replace(/-/g, '\\-')).join('|')})-\\d{8,}`);

// 0. stop the app and the console (they would keep serving the old build)
spawnSync(process.execPath, ['harness/run.js', 'serve', '--stop'], { cwd: ROOT, stdio: 'inherit' });

// 1. git: undo the live runs (oldest base first, so main goes back to before the first live run)
const db = scm.load();
const runs = fs.existsSync(path.join(ROOT, 'observability')) ? fs.readdirSync(path.join(ROOT, 'observability')).filter((n) => LIVE.test(n)).sort() : [];
const scmStates = runs.map((r) => (JSON.parse(fs.existsSync(path.join(ROOT, 'observability', r, 'run.json')) ? fs.readFileSync(path.join(ROOT, 'observability', r, 'run.json'), 'utf8') : '{}').scm)).filter(Boolean);
if (scmStates.length) {
  const first = scmStates[0];
  if (scm.currentBranch() !== first.base) {
    git(['checkout', '--', 'apps/qz-assistant']);
    const co = git(['checkout', first.base]);
    console.log(co.ok ? `on ${first.base}` : `could not switch to ${first.base}: ${co.err}`);
  }
  const head = git(['rev-parse', 'HEAD']).out;
  if (head !== first.baseSha) { const r = git(['reset', '--mixed', '-q', first.baseSha]); console.log(r.ok ? `${first.base} moved back to ${first.baseSha.slice(0, 7)} (before the live run)` : `reset failed: ${r.err}`); }
  for (const st of scmStates) { const d = git(['branch', '-D', st.branch]); if (d.ok) console.log(`deleted branch ${st.branch}`); }
}
for (const m of db.mergeRequests.filter((x) => x.release && LIVE_KEYS.includes(x.issue) && !x.replayed)) { if (git(['tag', '-d', m.release.version]).ok) console.log(`deleted tag ${m.release.version}`); }

const restore = git(['checkout', 'HEAD', '--', 'apps/qz-assistant']);
const clean = git(['clean', '-fdq', '--', 'apps/qz-assistant/src', 'apps/qz-assistant/public', 'apps/qz-assistant/test', 'apps/qz-assistant/e2e']);
console.log(restore.ok && clean.ok ? 'apps/qz-assistant restored to the last commit' : `git restore failed: ${restore.err || clean.err}`);

// 2. Jira (local) and merge requests
for (const key of LIVE_DEMO) { tracker.reset(key); if (cloudMap[key]) { fs.rmSync(path.join(ROOT, 'work-items', `${cloudMap[key]}.md`), { force: true }); } }
db.mergeRequests = db.mergeRequests.filter((m) => !LIVE_KEYS.includes(m.issue));
db.releases = db.releases.filter((r) => !LIVE_KEYS.includes(r.issue));
fs.writeFileSync(scm.FILE, JSON.stringify(db, null, 2) + '\n');
console.log(`Jira ${LIVE_DEMO.map((k) => cloudMap[k] || k).join(' and ')} back to To Do (${tracker.mode()}); their merge requests removed`);

// 3. observability / results
for (const base of ['observability', 'results']) {
  const dir = path.join(ROOT, base);
  if (!fs.existsSync(dir)) continue;
  for (const name of fs.readdirSync(dir)) {
    if (LIVE.test(name)) { fs.rmSync(path.join(dir, name), { recursive: true, force: true }); console.log(`removed ${base}/${name}`); }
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
console.log('Reset done.');
