'use strict';

// Everything before a take, run by typing PREP DEMO in Kiro chat: demo hook mode, integrity check, git and the GitHub
// repository (created and published if missing), the Jira stories put back to their starting state, then the preflight.

const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const step = (title, args) => {
  console.log(`\n== ${title}`);
  const r = spawnSync(process.execPath, args, { cwd: ROOT, stdio: 'inherit', windowsHide: true });
  return r.status === 0;
};

step('demo hook mode (AWS ritual hooks off, AWS steering on demand, QZ hooks on)', ['demo/hooks.js', 'quiet']);
step('framework integrity', ['harness/run.js', 'integrity']);
step('git and GitHub (repository created and main published if missing)', ['demo/setup-repo.js']);
step('Jira stories (text rewritten, old harness comments removed, starting statuses)', ['demo/jira-ready.js']);
step('preflight', ['harness/run.js', 'preflight']);
console.log('\nIf demo hook mode changed anything above, restart Kiro before the demo.');
