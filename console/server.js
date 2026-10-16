'use strict';

/*
 * QualiZeal AI-DLC Console. Read-mostly view over the harness's own records:
 *   observability/<run>/   handoffs, gates, stages, plan, credits, trace
 *   results/<run>/         deliverables
 *   integrations/          Jira (local adapter) and merge requests (local adapter over real git)
 *
 * Two write actions, both HUMAN decisions taken in the browser: approve a gate, merge a merge request.
 * They call the same harness commands (separation of duties is checked there). The guard blocks agents
 * from calling these endpoints. Listens on localhost only.
 *
 *   node harness/run.js console        start (port 3300)
 */

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const c = require('../harness/lib/common');
const tracker = require('../harness/lib/tracker');
const scm = require('../harness/lib/scm');
const PUBLIC = path.join(__dirname, 'public');
const PORT = Number(process.env.PORT || 3300);

const readJson = (p, d = null) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return d; } };
const readText = (p, max = 6000) => { try { return fs.readFileSync(p, 'utf8').slice(0, max); } catch { return ''; } };

function runs() {
  if (!fs.existsSync(c.OBS)) return [];
  return fs.readdirSync(c.OBS).filter((n) => fs.existsSync(path.join(c.OBS, n, 'run.json'))).sort()
    .map((n) => { const r = readJson(path.join(c.OBS, n, 'run.json'), {}); const ready = readJson(path.join(c.OBS, n, 'readiness.json'), {}); return { runId: n, issue: r.issue || (n.match(/^[A-Z]+-\d+/) || [])[0], startedAt: r.startedAt, ready: ready.ready !== false }; });
}

function state(runId) {
  const active = readJson(c.STATE);
  const id = runId || (active && active.runId);
  if (!id || !fs.existsSync(path.join(c.OBS, id))) return { runs: runs(), active: active && active.runId, run: null };
  const dir = path.join(c.OBS, id);
  const res = path.join(c.RES, id);
  const run = readJson(path.join(dir, 'run.json'), {});
  const hdir = path.join(dir, 'handoffs');
  const handoffs = fs.existsSync(hdir) ? fs.readdirSync(hdir).filter((f) => f.endsWith('.json')).sort().map((f) => readJson(path.join(hdir, f))).filter(Boolean) : [];
  const trace = readText(path.join(dir, 'trace.jsonl'), 2e6).split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
  const issueKey = run.issue || (id.match(/^[A-Z]+-\d+/) || [])[0];
  const mr = scm.forRun(id) || (issueKey ? scm.load().mergeRequests.find((m) => m.issue === issueKey) : null);
  let workingChanges = null;
  if (run.scm && (!mr || mr.status === 'open')) {
    const r = spawnSync('git', ['diff', '--numstat', run.scm.baseSha, '--', run.app || 'apps'], { cwd: ROOT, encoding: 'utf8' });
    const u = spawnSync('git', ['ls-files', '--others', '--exclude-standard', '--', run.app || 'apps'], { cwd: ROOT, encoding: 'utf8' });
    const files = (r.stdout || '').split('\n').filter(Boolean).map((l) => { const [a, d, p] = l.split('\t'); return { path: p, additions: Number(a) || 0, deletions: Number(d) || 0 }; });
    for (const p of (u.stdout || '').split('\n').filter(Boolean)) if (!files.find((f) => f.path === p)) files.push({ path: p, additions: readText(path.join(ROOT, p), 1e6).split('\n').length, deletions: 0, untracked: true });
    workingChanges = files;
  }
  const t0 = trace[0] ? Date.parse(trace[0].ts) : null;
  const t1 = trace.length ? Date.parse(trace[trace.length - 1].ts) : null;
  const stages = readJson(path.join(dir, 'stages.json'), {});
  const gates = readJson(path.join(dir, 'gates.json'), {});
  const plan = readJson(path.join(dir, 'run-plan.json'));
  const modelTurns = Object.values(stages).reduce((a, s) => a + (s.turns || 0), 0);
  const fixLoops = handoffs.filter((h) => h.stage === 'checks' && h.status === 'failed').length;
  return {
    runs: runs(), active: active && active.runId, run, plan, stages, gates, handoffs,
    trace: trace.slice(-40), readiness: readJson(path.join(dir, 'readiness.json')), credits: readJson(path.join(dir, 'credits.json')),
    checks: readJson(path.join(res, 'checks.json')), testRun: readJson(path.join(res, 'reports', 'test-run.json')),
    testDesign: readJson(path.join(res, 'test-design', 'metrics.json')), testCases: (readJson(path.join(res, 'test-design', 'test-cases.json'), { cases: [] }).cases || []).map((x) => ({ id: x.id, title: x.title, type: x.type, level: x.level, priority: x.priority, automated: x.automation && x.automation.candidate })),
    requirements: readText(path.join(res, 'requirements.md'), 4000), releaseNotes: readText(path.join(res, 'release-notes.md'), 3000),
    issue: issueKey ? tracker.get(issueKey) : null, mr, workingChanges,
    metrics: { runSeconds: t0 && t1 ? Math.round((t1 - t0) / 1000) : 0, modelStages: plan ? plan.summary.modelStages : 0, modelTurns, estimatedCredits: plan ? plan.summary.estimatedCredits : 0, allModelPath: plan ? plan.summary.allModelPathEstimate : 0, actualCredits: (readJson(path.join(dir, 'credits.json'), {}) || {}).actualFromKiroStatusBar ?? null, fixLoops, humanDecisions: Object.keys(gates).length + (mr && mr.status === 'merged' && !mr.replayed ? 1 : 0), clientData: 'None' },
    whoAmI: c.whoAmI(),
  };
}

function harness(argv) {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'harness', 'run.js'), ...argv], { cwd: ROOT, encoding: 'utf8' });
  return { ok: r.status === 0, out: `${r.stdout || ''}${r.stderr || ''}`.trim() };
}

function body(req) { return new Promise((resolve) => { let b = ''; req.on('data', (d) => { b += d; if (b.length > 1e5) req.destroy(); }); req.on('end', () => { try { resolve(JSON.parse(b || '{}')); } catch { resolve({}); } }); }); }
function send(res, code, data, type = 'application/json') { res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' }); res.end(type === 'application/json' ? JSON.stringify(data) : data); }

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml' };

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname === '/api/health') return send(res, 200, { ok: true });
    if (url.pathname === '/api/state') return send(res, 200, state(url.searchParams.get('run')));
    if (url.pathname === '/api/jira') {
      const e = tracker.cloud.enabled() ? tracker.cloud.env() : null;
      return send(res, 200, { project: e ? { key: e.JIRA_PROJECT, name: e.JIRA_PROJECT } : readJson(tracker.FILE, {}).project, mode: e ? 'cloud' : 'local', site: e ? e.JIRA_BASE_URL.replace(/^https?:\/\//, '') : null, issues: tracker.list() });
    }
    if (url.pathname === '/api/mrs') return send(res, 200, scm.load());
    const dm = url.pathname.match(/^\/api\/mr\/(MR-\d+)\/diff$/);
    if (dm) return send(res, 200, scm.diff(dm[1]), 'text/plain; charset=utf-8');
    if (url.pathname === '/api/workdiff') {
      const run = readJson(path.join(c.OBS, url.searchParams.get('run') || '', 'run.json'), {});
      if (!run.scm) return send(res, 200, '', 'text/plain; charset=utf-8');
      const r = spawnSync('git', ['diff', run.scm.baseSha, '--', run.app || 'apps'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 2e7 });
      const u = spawnSync('git', ['ls-files', '--others', '--exclude-standard', '--', run.app || 'apps'], { cwd: ROOT, encoding: 'utf8' });
      // new files the agent created (not yet committed): show them as added, without touching the git index
      const added = (u.stdout || '').split('\n').filter(Boolean).map((p) => { const lines = readText(path.join(ROOT, p), 2e5).split('\n'); return `diff --git a/${p} b/${p}\nnew file\n--- /dev/null\n+++ b/${p}\n@@ -0,0 +1,${lines.length} @@\n${lines.map((l) => `+${l}`).join('\n')}`; }).join('\n');
      return send(res, 200, `${r.stdout || ''}${added ? `\n${added}` : ''}`.slice(0, 400000), 'text/plain; charset=utf-8');
    }
    if (req.method === 'POST' && url.pathname === '/api/gate') {
      const b = await body(req);
      if (!/^G[12]$/.test(b.gate || '') || !String(b.by || '').trim()) return send(res, 400, { ok: false, out: 'gate and name are required' });
      return send(res, 200, harness(['gate', 'approve', b.gate, '--by', String(b.by).trim()]));
    }
    if (req.method === 'POST' && url.pathname === '/api/merge') {
      const b = await body(req);
      if (!/^MR-\d+$/.test(b.mr || '') || !String(b.by || '').trim()) return send(res, 400, { ok: false, out: 'merge request and name are required' });
      return send(res, 200, harness(['merge', b.mr, '--by', String(b.by).trim()]));
    }
    if (req.method === 'POST' && url.pathname === '/api/release') return send(res, 200, harness(['stage', 'handoff']));
    // static: console UI and the QualiZeal brand assets from the assistant app
    let file = url.pathname === '/' ? path.join(PUBLIC, 'index.html') : path.join(PUBLIC, path.normalize(url.pathname).replace(/^([/\\])+/, ''));
    if (url.pathname.startsWith('/assets/')) file = path.join(ROOT, 'apps', 'qz-assistant', 'public', path.normalize(url.pathname).replace(/^([/\\])+/, ''));
    if (!file.startsWith(PUBLIC) && !file.startsWith(path.join(ROOT, 'apps', 'qz-assistant', 'public'))) return send(res, 403, 'forbidden', 'text/plain');
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) return send(res, 404, 'not found', 'text/plain');
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  } catch (e) { send(res, 500, { ok: false, out: e.message }); }
});

server.listen(PORT, '127.0.0.1', () => process.stdout.write(`QualiZeal AI-DLC console on http://localhost:${PORT}\n`));
