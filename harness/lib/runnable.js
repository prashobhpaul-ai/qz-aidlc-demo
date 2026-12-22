'use strict';

// Does every script in the change really run? Not only "is the syntax right": server code is loaded, browser code is
// opened in a real browser, tests are the ones that just ran and passed. Other languages use the compiler or parser named
// in governance/languages.json. A script nobody can check fails: it is never passed quietly.

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const c = require('./common');
const authorship = require('./authorship');

const APP = 'apps/qz-assistant';
const TIMEOUT = 60000;
const firstError = (r) => ((`${r.err}\n${r.out}`.split('\n').find((l) => /error|cannot|unexpected/i.test(l)) || `stopped with code ${r.code}`).trim()).slice(0, 200);

function smoke() {
  const r = c.run(`node "${path.join(__dirname, 'smoke.js')}"`, { timeout: TIMEOUT });
  try { return JSON.parse(r.out.split('\n').pop()).errors; } catch { return [firstError(r)]; }
}

function byTool(file, lang) {
  if (!Array.isArray(lang.check)) return { ok: false, how: `no run check for ${lang.name}: add one to governance/languages.json` };
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'qz-run-'));
  try {
    for (const cmd of lang.check) {
      const tool = cmd.split(' ')[0];
      if (!c.run(process.platform === 'win32' ? `where ${tool}` : `command -v ${tool}`).ok) continue;
      const r = c.run(cmd.replace('{file}', c.abs(file)).replace('{tmp}', tmp), { timeout: TIMEOUT });
      return { ok: r.ok, how: r.ok ? `checked with ${tool}` : `${tool}: ${firstError(r)}` };
    }
    return { ok: false, how: `not checked: ${lang.check[0].split(' ')[0]} is not installed here` };
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

// tests: { unit, e2e } results of the last run; without e2e the end-to-end scripts are left for the test run.
function check(files, tests = {}) {
  const rows = [];
  const add = (file, ok, how) => rows.push({ file, ok, how });
  let page = null;
  for (const f of files) {
    if (authorship.isData(f) || !c.exists(f)) continue;
    const lang = authorship.language(f);
    if (!lang) { add(f, false, 'unknown kind of script: describe it in governance/languages.json'); continue; }
    if (lang.name === 'JavaScript') {
      const syntax = c.run(`node --check "${f}"`);
      if (!syntax.ok) { add(f, false, firstError(syntax)); continue; }
    }
    if (f.startsWith(`${APP}/tests/e2e/`)) {
      if (!tests.e2e) continue;
      const mine = tests.e2e.ran ? tests.e2e.specs.filter((s) => path.basename(s.file || '') === path.basename(f)) : [];
      const isSpec = /\.spec\.m?js$/.test(f);
      const good = isSpec ? mine.length > 0 && mine.every((s) => s.status === 'passed') : !!tests.e2e.ok;
      add(f, good, isSpec ? `ran in a real browser: ${mine.filter((s) => s.status === 'passed').length}/${mine.length} tests passed` : good ? 'used by the browser tests, which passed' : 'used by browser tests that did not pass');
    } else if (/\/tests\/(unit|api)\//.test(f)) {
      const r = c.run(`node --test "${f}"`, { timeout: TIMEOUT });
      add(f, r.ok, r.ok ? 'ran on its own: passed' : `ran on its own: ${firstError(r)}`);
    } else if (f.startsWith(`${APP}/public/`)) {
      if (page === null) page = smoke();
      add(f, page.length === 0, page.length ? page.slice(0, 2).join('; ') : 'page opened in a real browser: 0 errors');
    } else if (lang.name === 'JavaScript') {
      const r = c.run(`node -e "require(process.argv[1])" "${c.abs(f)}"`, { timeout: TIMEOUT });
      add(f, r.ok, r.ok ? 'loaded by Node: 0 errors' : firstError(r));
    } else {
      const r = byTool(f, lang);
      add(f, r.ok, r.how);
    }
  }
  return { ok: rows.every((r) => r.ok), rows, failed: rows.filter((r) => !r.ok).map((r) => `${r.file}: ${r.how}`) };
}

module.exports = { check, smoke };
