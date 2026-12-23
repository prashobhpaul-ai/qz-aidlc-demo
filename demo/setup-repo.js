'use strict';

// Sets up git and GitHub for the demo, so nobody has to click through Source Control or github.com. Safe to run every
// time (PREP DEMO runs it); each step only acts when something is missing. A person runs it: the guard refuses it to agents.
//   1. a git repository on branch main, with the person's name for commits made by people (agents commit as qualizeal-harness)
//   2. one first commit of the whole folder (secrets, run records and node_modules are git-ignored)
//   3. the private GitHub repository named in .env.github, created if it does not exist
//   4. main published to GitHub, fast-forward only, never forced

const c = require('../harness/lib/common');
const scm = require('../harness/lib/scm');

(async () => {
  const say = (s) => console.log(s);
  const cfg = scm.gh();
  if (!cfg) { say(`STOP: .env.github needs QZ_GITHUB_TOKEN and QZ_GITHUB_REPO. ${scm.TOKEN_HELP}`); process.exitCode = 1; return; }
  const env = c.loadEnvFile('.env.github');
  const g = (args) => scm.git(args);

  if (!g(['rev-parse', '--is-inside-work-tree']).ok) {
    if (!g(['init', '-q', '-b', 'main']).ok) { g(['init', '-q']); g(['symbolic-ref', 'HEAD', 'refs/heads/main']); }
    say('git repository created on branch main.');
  }
  if (!g(['check-ignore', '-q', '.env.github']).ok) { say('STOP: .env.github is not git-ignored. Add it to .gitignore first; nothing was committed.'); process.exitCode = 1; return; }

  if (!g(['config', 'user.name']).out) {
    const name = env.QZ_HUMAN_NAME || 'Prashobh Paul';
    g(['config', 'user.name', name]);
    say(`Commits made by people in this folder are signed as ${name} (agents sign as ${c.BOT.name}).`);
  }
  if (!g(['config', 'user.email']).out) g(['config', 'user.email', env.QZ_HUMAN_EMAIL || `${cfg.owner}@users.noreply.github.com`]);

  const hasCommit = g(['rev-parse', '--verify', '--quiet', 'HEAD']).ok;
  if (hasCommit && !g(['rev-parse', '--verify', '--quiet', 'refs/heads/main']).ok) {
    const cur = scm.currentBranch();
    g(['branch', '-m', cur, 'main']);
    say(`Branch ${cur} renamed to main.`);
  }
  if (!hasCommit) {
    g(['add', '-A']);
    const r = g(['commit', '-q', '-m', 'QualiZeal AI-DLC on Claude Code']);
    if (!r.ok) { say(`STOP: the first commit failed: ${r.err}`); process.exitCode = 1; return; }
    say(`First commit made: ${scm.sha('HEAD', true)} (${g(['ls-files']).out.split('\n').filter(Boolean).length} files).`);
  }
  // Files changed since the last commit on main (for example after unpacking a newer package over the folder):
  // committed by the person before publishing, but never while a story is running.
  const run = c.activeRun();
  if (hasCommit && !(run && run.status === 'running') && scm.currentBranch() === 'main' && scm.dirty().length) {
    g(['add', '-A']);
    const r = g(['commit', '-q', '-m', 'QualiZeal AI-DLC on Claude Code: update']);
    if (r.ok) say(`Changed files committed on main: ${scm.sha('HEAD', true)}.`);
  }
  if (scm.currentBranch() !== 'main') {
    const co = g(['checkout', 'main']);
    if (!co.ok) { say(`STOP: could not switch to main: ${co.err}`); process.exitCode = 1; return; }
  }

  try {
    say(await scm.ensureRepo(cfg));
    say(await scm.publishMain(cfg));
  } catch (e) { say(`STOP: ${e.message}`); process.exitCode = 1; return; }
  say(`Pull requests: https://github.com/${cfg.repo}/pulls`);
})();
