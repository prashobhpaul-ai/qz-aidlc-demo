'use strict';

// The checks ladder (deck slide 6) for the app under change. Wraps ordinary tools, returns
// machine-readable results so an agent can fix the exact file, line and rule. No model involved.

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { ROOT } = require('./common');

function walk(dir, filter, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'node_modules') walk(p, filter, out); } else if (filter(p)) out.push(p);
  }
  return out;
}

const RULES = [
  { id: 'no-eval', severity: 'critical', re: /\beval\s*\(|new\s+Function\s*\(/, msg: 'dynamic code execution' },
  { id: 'no-child-process', severity: 'major', re: /require\(['"](node:)?child_process['"]\)/, msg: 'shell execution from application code' },
  { id: 'no-secret', severity: 'critical', re: /(AKIA[0-9A-Z]{16}|sk-[A-Za-z0-9]{20,}|(password|secret|api[_-]?key|token)\s*[:=]\s*['"][^'"]{8,}['"])/i, msg: 'possible hard-coded secret' },
  { id: 'no-console-log', severity: 'minor', re: /console\.log\(/, msg: 'console.log in application code' },
  { id: 'no-todo', severity: 'minor', re: /\b(TODO|FIXME|HACK)\b/, msg: 'unresolved TODO/FIXME' },
  { id: 'no-external-call', severity: 'major', re: /\bfetch\(\s*['"]https?:\/\//, msg: 'call to an external host from application code (this demo is local-only)' },
];

function format(appDir) {
  // Formatting floor without a formatter dependency: tabs, trailing whitespace, CRLF, final newline.
  const findings = [];
  for (const f of walk(path.join(appDir, 'src'), (p) => p.endsWith('.js')).concat(walk(path.join(appDir, 'public'), (p) => /\.(js|css|html)$/.test(p)))) {
    const text = fs.readFileSync(f, 'utf8');
    text.split('\n').forEach((line, i) => {
      if (/\t/.test(line)) findings.push({ file: f, line: i + 1, rule: 'no-tabs', msg: 'tab indentation' });
      if (/[ \t]+\r?$/.test(line) && line.trim()) findings.push({ file: f, line: i + 1, rule: 'trailing-space', msg: 'trailing whitespace' });
    });
    if (!text.endsWith('\n')) findings.push({ file: f, line: text.split('\n').length, rule: 'final-newline', msg: 'no newline at end of file' });
  }
  return findings.map((x) => ({ ...x, file: path.relative(ROOT, x.file).split(path.sep).join('/') }));
}

function lint(appDir) {
  const findings = [];
  for (const f of walk(path.join(appDir, 'src'), (p) => p.endsWith('.js')).concat(walk(path.join(appDir, 'public'), (p) => p.endsWith('.js')))) {
    fs.readFileSync(f, 'utf8').split(/\r?\n/).forEach((line, i) => {
      for (const r of RULES) if (r.re.test(line)) findings.push({ file: path.relative(ROOT, f).split(path.sep).join('/'), line: i + 1, rule: r.id, severity: r.severity, msg: r.msg });
    });
  }
  return findings;
}

function secrets(appDir) {
  const re = /(AKIA[0-9A-Z]{16}|sk-[A-Za-z0-9]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|ghp_[A-Za-z0-9]{30,}|xox[baprs]-[A-Za-z0-9-]{10,})/;
  const findings = [];
  for (const f of walk(appDir, (p) => /\.(js|json|md|html|css|ts|env|txt|yml|yaml)$/.test(p))) {
    fs.readFileSync(f, 'utf8').split(/\r?\n/).forEach((line, i) => { if (re.test(line)) findings.push({ file: path.relative(ROOT, f).split(path.sep).join('/'), line: i + 1, rule: 'secret-pattern' }); });
  }
  return findings;
}

function unitTests(appDir) {
  const r = spawnSync(process.execPath, ['--test', '--experimental-test-coverage', '--test-coverage-include=src/**', '--test-reporter=tap', 'test/**/*.test.js'], { cwd: appDir, encoding: 'utf8' });
  const out = `${r.stdout}\n${r.stderr}`;
  const num = (l) => Number((out.match(new RegExp(`^# ${l} (\\d+)`, 'm')) || [])[1] || 0);
  const cov = out.match(/^# all files\s*\|\s*([\d.]+)/m);
  return { total: num('tests'), passed: num('pass'), failed: num('fail'), coverage: cov ? Number(cov[1]) : null, failures: [...out.matchAll(/^not ok \d+ - (.+)$/gm)].map((m) => m[1]).slice(0, 10), tap: out };
}

function traceability(reqFile, appDir) {
  if (!reqFile || !fs.existsSync(reqFile)) return { criteria: [], covered: [], percent: null };
  const criteria = [...new Set(fs.readFileSync(reqFile, 'utf8').match(/\bAC\d+\b/g) || [])];
  const tests = walk(path.join(appDir, 'test'), (p) => p.endsWith('.js')).map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  const covered = criteria.filter((id) => new RegExp(`\\b${id}\\b`).test(tests));
  return { criteria, covered, missing: criteria.filter((c) => !covered.includes(c)), percent: criteria.length ? Math.round((covered.length / criteria.length) * 100) : null };
}

module.exports = { format, lint, secrets, unitTests, traceability, walk };
