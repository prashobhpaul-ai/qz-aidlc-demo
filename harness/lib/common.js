'use strict';

// Shared helpers for the QualiZeal harness. Node.js built-ins only, so the harness runs on any laptop with Node 20+.

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const OBS = path.join(ROOT, 'observability');
const RESULTS = path.join(ROOT, 'results');
const GOV = path.join(ROOT, 'governance');
const STATE_FILE = path.join(OBS, 'state.json');
const HARNESS_ID = 'qualizeal-harness';
// The application the stories change. Everything else in this repository is the harness around it.
const APP = 'apps/lending-desk';
const BOT = { name: 'qualizeal-harness', email: 'harness@qualizeal.local' };

const now = () => new Date().toISOString();
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/');
const abs = (p) => (path.isAbsolute(p) ? p : path.join(ROOT, p));

function ensureDir(d) { fs.mkdirSync(d, { recursive: true }); return d; }
function readText(p, d = '') { try { return fs.readFileSync(abs(p), 'utf8'); } catch { return d; } }
function writeText(p, s) { const f = abs(p); ensureDir(path.dirname(f)); const tmp = `${f}.${process.pid}.tmp`; fs.writeFileSync(tmp, s); fs.renameSync(tmp, f); }
function readJson(p, d = null) { try { return JSON.parse(fs.readFileSync(abs(p), 'utf8')); } catch { return d; } }
function writeJson(p, v) { writeText(p, `${JSON.stringify(v, null, 2)}\n`); }
function appendJsonl(p, v) { const f = abs(p); ensureDir(path.dirname(f)); fs.appendFileSync(f, `${JSON.stringify(v)}\n`); }
function readJsonl(p) { return readText(p).split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); }
function exists(p) { return fs.existsSync(abs(p)); }

// A simple cross-process lock: an exclusive lock file, retried, with stale-lock recovery. The audit chain uses it so
// two hooks firing at once cannot both append after the same record (the cause of a broken chain).
function withLock(name, fn) {
  const lockFile = path.join(ensureDir(path.join(OBS, '.locks')), `${name}.lock`);
  const deadline = Date.now() + 15000;
  for (;;) {
    try {
      const fd = fs.openSync(lockFile, 'wx');
      fs.writeSync(fd, String(process.pid));
      fs.closeSync(fd);
      break;
    } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      try { if (Date.now() - fs.statSync(lockFile).mtimeMs > 10000) fs.unlinkSync(lockFile); } catch { /* raced */ }
      if (Date.now() > deadline) throw new Error(`lock ${name} busy`);
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 25);
    }
  }
  try { return fn(); } finally { try { fs.unlinkSync(lockFile); } catch { /* gone */ } }
}

function run(cmd, opts = {}) {
  const r = spawnSync(cmd, { cwd: ROOT, shell: true, encoding: 'utf8', windowsHide: true, maxBuffer: 50 * 1024 * 1024, ...opts });
  return { ok: r.status === 0, code: r.status, out: (r.stdout || '').trim(), err: (r.stderr || r.error?.message || '').trim() };
}

function git(args, opts = {}) {
  const r = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8', windowsHide: true, maxBuffer: 50 * 1024 * 1024, env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' }, ...opts });
  return { ok: r.status === 0, out: (r.stdout || '').trim(), err: (r.stderr || r.error?.message || '').trim() };
}

// The person at the keyboard: git user.name, unless QZ_HUMAN overrides it.
function whoAmI() {
  if (process.env.QZ_HUMAN) return process.env.QZ_HUMAN;
  const g = git(['config', 'user.name']);
  return (g.ok && g.out) || os.userInfo().username;
}

function loadEnvFile(name) {
  const env = {};
  // Tolerant of Windows editors: a byte-order mark, CRLF line ends, `export ` prefixes and lower-case names.
  for (const line of readText(name).replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const m = line.match(/^\s*(?:export\s+)?([A-Za-z0-9_]+)\s*[=:]\s*(.*?)\s*$/);
    if (m) m[1] = m[1].toUpperCase();
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  return env;
}

function config(name) { return readJson(path.join(GOV, name), {}); }

// ---------- runs ----------
const runDir = (runId) => path.join(OBS, 'runs', runId);
const resultsDir = (runId) => ensureDir(path.join(RESULTS, runId));
function state() { return readJson(STATE_FILE, { activeRun: null }); }
function setState(s) { writeJson(STATE_FILE, s); }
function loadRun(runId) { return readJson(path.join(runDir(runId), 'run.json')); }
function saveRun(r) { r.updatedAt = now(); writeJson(path.join(runDir(r.runId), 'run.json'), r); return r; }
function activeRun() { const s = state(); return s.activeRun ? loadRun(s.activeRun) : null; }

// The run's timeline: every hook that fired, every agent dispatched or finished, every gate and stage.
function event(runId, type, data = {}) {
  if (!runId) return;
  appendJsonl(path.join(runDir(runId), 'events.jsonl'), { at: now(), type, ...data });
}

function handoff(runId, stage, data) {
  const dir = ensureDir(path.join(runDir(runId), 'handoffs'));
  const seq = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).length + 1;
  const rec = { seq, stage, at: now(), ...data };
  writeJson(path.join(dir, `${String(seq).padStart(2, '0')}-${stage}.json`), rec);
  return rec;
}
function handoffs(runId) {
  const dir = path.join(runDir(runId), 'handoffs');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => readJson(path.join(dir, f)));
}

// Output piped into a pager or `head` that closes early must not crash the harness.
process.stdout.on('error', (e) => { if (e.code === 'EPIPE') process.exit(0); throw e; });
function say(s = '') { process.stdout.write(`${s}\n`); }
class HarnessError extends Error {}
function fail(msg) { throw new HarnessError(msg); }

// Display width in a monospace chat: emoji count as two columns, joiners and variation selectors as none.
function dw(s) {
  let w = 0;
  for (const ch of String(s)) {
    const cp = ch.codePointAt(0);
    if (cp === 0xFE0F || cp === 0x200D) continue;
    w += cp >= 0x1F000 || (cp >= 0x2600 && cp <= 0x27BF) || (cp >= 0x2B00 && cp <= 0x2BFF) ? 2 : 1;
  }
  return w;
}
const padEnd = (s, n) => s + ' '.repeat(Math.max(0, n - dw(s)));
const padStart = (s, n) => ' '.repeat(Math.max(0, n - dw(s))) + s;

function table(rows, headers) {
  const all = [headers, ...rows].map((r) => r.map((c) => String(c ?? '')));
  const w = headers.map((_, i) => Math.max(...all.map((r) => dw(r[i]))));
  const numeric = headers.map((_, i) => all.slice(1).length > 0 && all.slice(1).every((r) => /^[~\d.,%+\-]*$/.test(r[i]) && r[i] !== ''));
  const line = (r) => r.map((c, i) => (numeric[i] ? padStart(c, w[i]) : padEnd(c, w[i]))).join('  ').trimEnd();
  return [line(all[0]), w.map((n) => '-'.repeat(n)).join('  '), ...all.slice(1).map(line)].join('\n');
}

const fmtInt = (n) => Math.round(n || 0).toLocaleString('en-US');

module.exports = {
  APP, ROOT, OBS, RESULTS, GOV, STATE_FILE, HARNESS_ID, BOT,
  now, sha256, rel, abs, ensureDir, readText, writeText, readJson, writeJson, appendJsonl, readJsonl, exists, withLock,
  run, git, whoAmI, loadEnvFile, config,
  runDir, resultsDir, state, setState, loadRun, saveRun, activeRun, event, handoff, handoffs,
  say, fail, HarnessError, table, fmtInt, dw,
};
