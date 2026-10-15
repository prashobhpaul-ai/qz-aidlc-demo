'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execSync, spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const HARNESS = path.join(ROOT, 'harness');
const cfg = JSON.parse(fs.readFileSync(path.join(HARNESS, 'harness.json'), 'utf8'));
const models = JSON.parse(fs.readFileSync(path.join(HARNESS, 'models.json'), 'utf8'));
const OBS = path.join(ROOT, cfg.folders.observability);
const RES = path.join(ROOT, cfg.folders.results);
const STATE = path.join(OBS, 'active-run.json');

const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/');
const readJson = (f, fallback = null) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return fallback; } };
function writeJson(f, data) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(data, null, 2) + '\n'); }
function writeText(f, text) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text.endsWith('\n') ? text : text + '\n'); }
const sha = (text) => crypto.createHash('sha256').update(text).digest('hex');
const now = () => new Date().toISOString();

function whoAmI() {
  if (process.env.QZ_USER) return process.env.QZ_USER;
  try { const n = execSync('git config user.name', { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); if (n) return n; } catch { /* no git */ }
  return process.env.USERNAME || process.env.USER || 'unknown';
}

function run(cmd, { cwd = ROOT, quiet = false, env = {} } = {}) {
  const r = spawnSync(cmd, { cwd, shell: true, encoding: 'utf8', env: { ...process.env, FORCE_COLOR: '0', ...env } });
  const out = `${r.stdout || ''}${r.stderr || ''}`;
  if (!quiet) process.stdout.write(out);
  return { ok: r.status === 0, status: r.status, out };
}

// ---- runs ----
function activeRun() {
  const s = readJson(STATE);
  if (!s) throw new Error('No active run. Start one with: node harness/run.js start <work-item.md>');
  return s;
}
function runDir(runId) { return path.join(OBS, runId); }
function resultsDir(runId) { return path.join(RES, runId); }

// ---- trace: one JSONL per run, every record carries the trace id (deck slide 7) ----
function trace(runId, event, detail = {}) {
  const s = readJson(STATE) || {};
  const line = { ts: now(), traceId: s.traceId || runId, run: runId, event, ...detail };
  const f = path.join(runDir(runId), 'trace.jsonl');
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.appendFileSync(f, JSON.stringify(line) + '\n');
  return line;
}

// ---- handoffs: numbered, one per stage, machine (json) + human (md) ----
function handoff(runId, stage, data) {
  const s = readJson(STATE) || {};
  const dir = path.join(runDir(runId), 'handoffs');
  fs.mkdirSync(dir, { recursive: true });
  const n = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).length + 1;
  const base = `${String(n).padStart(2, '0')}-${stage}`;
  const record = {
    traceId: s.traceId || runId, run: runId, workItem: s.workItem, stage, seq: n, at: now(),
    mode: data.mode, model: data.model || null, tier: data.tier || null, status: data.status,
    summary: data.summary, inputs: data.inputs || [], outputs: data.outputs || [], checks: data.checks || [],
    next: data.next || null, openPoints: data.openPoints || [], by: data.by || 'harness',
  };
  writeJson(path.join(dir, `${base}.json`), record);
  const md = [
    `# ${n}. ${stage} — ${record.status}`, '',
    `Trace ${record.traceId} · ${record.at} · ${record.mode}${record.model ? ` · ${record.model} (tier ${record.tier})` : ''} · by ${record.by}`, '',
    record.summary, '',
    record.inputs.length ? `**Inputs:** ${record.inputs.join(', ')}` : '',
    record.outputs.length ? `**Outputs:** ${record.outputs.join(', ')}` : '',
    record.checks.length ? ['**Checks:**', ...record.checks.map((c) => `- ${c.ok ? 'PASS' : 'FAIL'} ${c.name}${c.detail ? ` — ${c.detail}` : ''}`)].join('\n') : '',
    record.openPoints.length ? ['**Open points:**', ...record.openPoints.map((p) => `- ${p}`)].join('\n') : '',
    record.next ? `**Next:** ${record.next}` : '',
  ].filter(Boolean).join('\n');
  writeText(path.join(dir, `${base}.md`), md);
  trace(runId, 'handoff', { stage, seq: n, status: record.status, model: record.model });
  return record;
}

module.exports = { ROOT, HARNESS, OBS, RES, STATE, cfg, models, rel, readJson, writeJson, writeText, sha, now, whoAmI, run, activeRun, runDir, resultsDir, trace, handoff };
