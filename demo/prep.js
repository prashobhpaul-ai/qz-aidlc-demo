'use strict';

// Everything before a take, run when a person types PREP DEMO (or /qz-prep): the test runner installed if missing, the
// framework check, git and the GitHub repository (created and published if missing), the Jira stories created or put back
// to their starting state, then the full self-check.

const fs = require('node:fs');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const run = (cmd, args, opts = {}) => spawnSync(cmd, args, { cwd: ROOT, stdio: 'inherit', windowsHide: true, ...opts }).status === 0;
const step = (title, args) => { console.log(`\n== ${title}`); return run(process.execPath, args); };

if (!fs.existsSync(path.join(ROOT, 'node_modules', '@playwright', 'test'))) {
  console.log('\n== test runner (first time only)');
  run('npm ci --ignore-scripts --no-audit --no-fund', [], { shell: true });
}
step('framework integrity', ['harness/run.js', 'integrity']);
step('git and GitHub (repository created and main published if missing)', ['demo/setup-repo.js']);
step('Jira stories (created if missing)', ['harness/run.js', 'jira', 'new']);
step('Jira stories (text rewritten, old harness comments removed, starting statuses)', ['demo/jira-ready.js']);
step('self-check', ['harness/run.js', 'preflight']);
