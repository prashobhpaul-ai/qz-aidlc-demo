#!/usr/bin/env node
'use strict';

/*
 * QualiZeal harness CLI. Everything here is deterministic (no model, no credits).
 *
 *   node harness/run.js start <work-item.md> [--app apps/<name>]   new run: trace id, folders, readiness, route
 *   node harness/run.js status                                     where the active run is
 *   node harness/run.js next                                       what to do next (command to run, or agent + model to use)
 *   node harness/run.js stage <id>                                 run a command stage, or print the brief for a model stage
 *   node harness/run.js done <id> "<summary>" [--model x --turns n] record a model stage's handoff (the agent calls this)
 *   node harness/run.js gate approve <G> [--by name]               HUMAN ONLY; separation of duties is checked
 *   node harness/run.js credits                                    credit ledger (estimate vs measured turns)
 *   node harness/run.js report                                     run summary to observability/ and results/
 *   node harness/run.js knowledge <index|find <id>|tag <t>|scope <s>|propose ...>
 *   node harness/run.js hook <session|tool|stop>                   Kiro hook entry points
 */

const fs = require('node:fs');
const path = require('node:path');
const c = require('./lib/common');
const { checkReadiness } = require('./lib/readiness');
const { plan } = require('./lib/router');
const checks = require('./lib/checks');
const kb = require('./lib/knowledge');
const { spawn, spawnSync } = require('node:child_process');

function waitForHealth(port, tries = 40) {
  const probe = `fetch('http://localhost:${port}/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))`;
  for (let i = 0; i < tries; i++) {
    if (spawnSync(process.execPath, ['-e', probe]).status === 0) return true;
    spawnSync(process.execPath, ['-e', 'setTimeout(()=>{},250)']);
  }
  return false;
}

const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const fail = (msg, code = 1) => { process.stderr.write(`${msg}\n`); process.exit(code); };
const say = (s) => process.stdout.write(`${s}\n`);

function runPlanFile(s) { return path.join(c.runDir(s.runId), 'run-plan.json'); }
function stagePlan(s, id) { const p = c.readJson(runPlanFile(s)); return p && p.stages.find((x) => x.id === id); }
function stageStatusFile(s) { return path.join(c.runDir(s.runId), 'stages.json'); }
function stageStatus(s) { return c.readJson(stageStatusFile(s), {}); }
function setStage(s, id, status, extra = {}) { const st = stageStatus(s); st[id] = { status, at: c.now(), ...extra }; c.writeJson(stageStatusFile(s), st); }
function gatesFile(s) { return path.join(c.runDir(s.runId), 'gates.json'); }

// ---------- start ----------
function start() {
  const file = args[1];
  if (!file || !fs.existsSync(file)) fail('Usage: start <work-item.md> [--app apps/<name>]');
  const text = fs.readFileSync(file, 'utf8');
  const key = (text.match(/^#\s+([A-Z][A-Z0-9]+-\d+)/m) || [])[1] || 'WI-0';
  const runId = `${key}-${new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')}`;
  const traceId = `${key}:${c.sha(runId).slice(0, 8)}`;
  const app = flag('--app') || (text.match(/^- app:\s*(\S+)/m) || [])[1] || null;
  // The requester is whoever raised the work item ("- requester: ..."); falls back to the person starting the run.
  const requester = (text.match(/^- requester:\s*(.+)$/m) || [])[1] || c.whoAmI();
  const previous = c.readJson(c.STATE);
  const state = { runId, traceId, workItem: c.rel(path.resolve(file)), app, requester: requester.trim(), startedAt: c.now(), agentIdentity: 'qz-agent' };
  c.writeJson(c.STATE, state);
  fs.mkdirSync(c.resultsDir(runId), { recursive: true });
  c.writeJson(path.join(c.runDir(runId), 'run.json'), state);
  c.trace(runId, 'run.started', { workItem: state.workItem, requester: state.requester });
  say(`Run ${runId} started. Trace ${traceId}. Observability: ${c.rel(c.runDir(runId))}/  Results: ${c.rel(c.resultsDir(runId))}/`);
  stageReadiness(state);
  const ready = c.readJson(path.join(c.runDir(runId), 'readiness.json'));
  if (!ready.ready) {
    // A ticket that is not ready never becomes the active run; its readiness evidence stays in observability/.
    if (previous) c.writeJson(c.STATE, previous); else fs.rmSync(c.STATE, { force: true });
    say(`Evidence kept in ${c.rel(c.runDir(runId))}/. Active run unchanged${previous ? ` (${previous.runId})` : ''}.`);
    return;
  }
  stageRoute(state);
  next();
}

// ---------- command stages ----------
function stageReadiness(s) {
  const r = checkReadiness(path.join(c.ROOT, s.workItem));
  c.writeJson(path.join(c.runDir(s.runId), 'readiness.json'), r);
  c.handoff(s.runId, 'readiness', {
    mode: 'command', status: r.ready ? 'done' : 'blocked', summary: r.ready ? `Work item "${r.title}" is ready: ${r.criteriaCount} acceptance criteria, scope named.` : `Work item sent back: ${r.blockers.join('; ')}`,
    inputs: [s.workItem], outputs: ['readiness.json'], checks: r.checks.map((x) => ({ name: x.id, ok: x.ok, detail: x.detail })),
    next: r.ready ? 'route' : 'fix the work item, then start again',
  });
  setStage(s, 'readiness', r.ready ? 'done' : 'blocked');
  for (const x of r.checks) say(`  ${x.ok ? 'ok  ' : 'FAIL'} ${x.id}: ${x.detail}`);
  if (!r.ready) say('Not ready. No agent time spent. Fix the work item and run start again.');
}

function stageRoute(s) {
  const p = plan(path.join(c.ROOT, s.workItem), s.workItem);
  c.writeJson(runPlanFile(s), p);
  generateAgents(p);
  // The routed agent files are a deliberate change to .kiro/: refresh the framework integrity manifest so the
  // compliance gate can tell these from tampering. Recorded in the handoff and the trace.
  const integ = c.run('bun .kiro/tools/qz-platform-integrity.ts write', { quiet: true });
  c.trace(s.runId, 'integrity.manifest.refreshed', { reason: 'routed agents generated', ok: integ.ok });
  c.handoff(s.runId, 'route', {
    mode: 'command', status: 'done',
    summary: `Complexity ${p.complexity.points} points -> tier ${p.complexity.tier} (${p.scope}). ${p.summary.commandStages} command stages, ${p.summary.modelStages} model stages, ${p.summary.skipped} skipped. Estimated ${p.summary.estimatedCredits} credits (all-model path about ${p.summary.allModelPathEstimate}).`,
    inputs: [s.workItem, 'harness/models.json'], outputs: ['run-plan.json', '.kiro/agents/qz-*.md', '.kiro/qz-platform/integrity.json (refreshed)'], next: 'requirements',
  });
  setStage(s, 'route', 'done');
  say(`Tier ${p.complexity.tier} (${p.complexity.points} pts): ${p.complexity.signals.map((x) => `${x.id}=${x.points}`).join(', ')}`);
  for (const st of p.stages) say(`  ${st.mode === 'model' ? `model  ${st.model.padEnd(18)}` : st.mode === 'skipped' ? 'skip   -                 ' : 'command -                 '} ${st.id}`);
  say(`Estimated credits: ${p.summary.estimatedCredits} (all-model path ~${p.summary.allModelPathEstimate})`);
}

// Routed agents: one file per role, model set by the plan. Generated from harness/agents/<role>.md.
function generateAgents(p) {
  const dir = path.join(c.ROOT, '.kiro', 'agents');
  for (const st of p.stages.filter((x) => x.mode === 'model')) {
    const tpl = path.join(c.HARNESS, 'agents', `${st.role}.md`);
    if (!fs.existsSync(tpl)) continue;
    const text = fs.readFileSync(tpl, 'utf8').replace('{{MODEL}}', st.model).replace('{{TIER}}', st.tier).replace('{{STAGE}}', st.id);
    fs.writeFileSync(path.join(dir, `qz-${st.role}.md`), text);
  }
}

function appDir(s) { if (!s.app) fail('No app set for this run (start ... --app apps/<name>)'); return path.join(c.ROOT, s.app); }

// Each app can carry its own test-automation profile (key format, folders, imports, tags).
function profileArg(s) { const p = s.app && path.join(c.ROOT, s.app, 'qz-ta-profile.json'); return p && fs.existsSync(p) ? ` --profile "${c.rel(p)}"` : ''; }

function stageTestDesign(s) {
  const out = path.join(c.resultsDir(s.runId), 'test-design');
  const r = c.run(`bun .kiro/tools/qz-ta.ts pipeline "${s.workItem}" --repo "${s.app}" --allow-open-questions --out-dir "${c.rel(out)}"${profileArg(s)}`, { quiet: true });
  const cases = c.readJson(path.join(out, 'test-cases.json'), { cases: [] }).cases.length;
  const cov = (r.out.match(/coverage: (\d+)% of acceptance criteria/) || [])[1];
  const quality = (r.out.match(/quality: average (\d+)\/100/) || [])[1];
  const questions = fs.existsSync(path.join(out, 'test-basis-questions.md')) ? (fs.readFileSync(path.join(out, 'test-basis-questions.md'), 'utf8').match(/^## Question/gm) || []).length : 0;
  c.handoff(s.runId, 'test-design', {
    mode: 'command', status: r.ok ? 'done' : 'failed',
    summary: `${cases} test cases designed from the work item (criteria, boundaries, decision tables, states, accessibility); quality ${quality}/100; ${cov}% of acceptance criteria covered; ${questions} clarifying question(s) for the product owner.`,
    inputs: [s.workItem, s.app], outputs: [`${c.rel(out)}/test-cases.md`, 'test-cases.xlsx', 'coverage.md', 'test-suites.md', 'dashboard.html'],
    checks: [{ name: 'contracts valid', ok: !/INVALID/.test(r.out) }, { name: 'coverage', ok: Number(cov) === 100, detail: `${cov}%` }], next: 'build',
    openPoints: questions ? [`${questions} question(s) in test-basis-questions.md, defaults applied`] : [],
  });
  setStage(s, 'test-design', r.ok ? 'done' : 'failed');
  say(`${cases} cases, quality ${quality}/100, coverage ${cov}% -> ${c.rel(out)}/`);
}

function stageChecks(s) {
  const app = appDir(s);
  const fmt = checks.format(app), lint = checks.lint(app), sec = checks.secrets(app), unit = checks.unitTests(app);
  const tr = checks.traceability(path.join(c.ROOT, s.workItem), app);
  const policy = c.run('bun .kiro/tools/qz-platform-guard.ts --scan-diff HEAD', { quiet: true });
  const critical = lint.filter((f) => f.severity === 'critical');
  const result = {
    format: fmt, lint, secrets: sec, unit: { ...unit, tap: undefined }, traceability: tr,
    policyDiff: { ok: policy.ok, detail: policy.out.trim().split('\n').slice(-1)[0] },
    ok: fmt.length === 0 && critical.length === 0 && sec.length === 0 && unit.failed === 0 && unit.total > 0,
  };
  c.writeJson(path.join(c.resultsDir(s.runId), 'checks.json'), result);
  const list = [
    { name: 'format', ok: fmt.length === 0, detail: `${fmt.length} finding(s)` },
    { name: 'lint', ok: critical.length === 0, detail: `${lint.length} finding(s), ${critical.length} critical` },
    { name: 'secrets', ok: sec.length === 0, detail: `${sec.length} hit(s)` },
    { name: 'unit tests', ok: unit.failed === 0 && unit.total > 0, detail: `${unit.passed}/${unit.total} passed` },
    { name: 'coverage', ok: (unit.coverage || 0) >= 80, detail: `${unit.coverage}% lines (floor 80)` },
    { name: 'criteria traced to tests', ok: tr.percent === 100, detail: tr.percent === null ? 'n/a' : `${tr.covered.length}/${tr.criteria.length}` },
    { name: 'policy scan of diff', ok: policy.ok, detail: result.policyDiff.detail },
  ];
  const fixes = [...fmt.map((f) => `${f.file}:${f.line} ${f.msg}`), ...lint.map((f) => `${f.file}:${f.line} [${f.severity}] ${f.msg}`), ...unit.failures.map((f) => `failing test: ${f}`), ...(tr.missing || []).map((m) => `no test names ${m}`)];
  c.handoff(s.runId, 'checks', {
    mode: 'command', status: result.ok ? 'done' : 'failed', summary: result.ok ? 'All checks passed on the current code.' : `Checks failed; ${fixes.length} item(s) go back to the build stage with file and line.`,
    inputs: [s.app], outputs: ['checks.json'], checks: list, openPoints: fixes.slice(0, 20), next: result.ok ? 'test-scripts' : 'build (fix the items above)',
  });
  setStage(s, 'checks', result.ok ? 'done' : 'failed');
  for (const x of list) say(`  ${x.ok ? 'ok  ' : 'FAIL'} ${x.name}: ${x.detail}`);
  if (!result.ok) { for (const f of fixes.slice(0, 20)) say(`  -> ${f}`); process.exitCode = 1; }
}

function stageTestScripts(s) {
  const design = path.join(c.resultsDir(s.runId), 'test-design');
  const out = path.join(c.resultsDir(s.runId), 'test-scripts');
  if (!fs.existsSync(path.join(design, 'test-cases.json'))) fail('Run the test-design stage first.');
  const prof = profileArg(s);
  const mark = c.run(`bun .kiro/tools/qz-ta.ts mark all approved --by "${c.whoAmI()}" --out-dir "${c.rel(design)}"${prof}`, { quiet: true });
  const suite = c.run(`bun .kiro/tools/qz-ta.ts suite "${c.rel(design)}/test-cases.json" --out-dir "${c.rel(design)}"${prof}`, { quiet: true });
  const r = c.run(`bun .kiro/tools/qz-ta.ts scaffold "${c.rel(design)}/test-cases.json" --out-dir "${c.rel(out)}"${prof}`, { quiet: true });
  const specs = checks.walk(out, (p) => p.endsWith('.spec.ts'));
  const lintR = specs.length ? c.run(`bun .kiro/tools/qz-ta.ts spec-lint ${specs.map((p) => `"${c.rel(p)}"`).join(' ')}`, { quiet: true }) : { ok: true, out: 'no specs' };
  c.handoff(s.runId, 'test-scripts', {
    mode: 'command', status: r.ok ? 'done' : 'failed',
    summary: `${specs.length} Playwright spec skeleton(s) written in the suite's own style (fixtures, page objects, services bound where the step library had a match). Spec lint: ${lintR.ok ? 'clean' : 'errors'}.`,
    inputs: [`${c.rel(design)}/test-cases.json`, `${s.app}/e2e`], outputs: specs.map((p) => c.rel(p)),
    checks: [{ name: 'cases approved', ok: mark.ok }, { name: 'suites built', ok: suite.ok }, { name: 'spec-lint', ok: lintR.ok }], next: 'test-finish (an agent fills the TODOs)',
  });
  setStage(s, 'test-scripts', r.ok ? 'done' : 'failed');
  say(`${specs.length} spec skeleton(s) -> ${c.rel(out)}/`);
}

function stageTestRun(s) {
  const app = appDir(s);
  const unit = checks.unitTests(app);
  const reports = path.join(c.resultsDir(s.runId), 'reports');
  fs.mkdirSync(reports, { recursive: true });
  fs.writeFileSync(path.join(reports, 'unit-tests.tap'), unit.tap);
  const hasPw = fs.existsSync(path.join(app, 'node_modules', '@playwright', 'test'));
  let e2e = { ran: false, note: 'Playwright not installed in the app (npm i -D @playwright/test; npx playwright install chromium). Unit and API tests ran.' };
  if (hasPw) {
    // Start the app on its own port for the run so nobody has to start it by hand, then stop it.
    const port = 3299;
    const server = spawn(process.execPath, ['src/server.js'], { cwd: app, env: { ...process.env, PORT: String(port) }, stdio: 'ignore' });
    waitForHealth(port);
    const reportFile = path.join(reports, 'playwright-report.json');
    const r = c.run(`npx playwright test --reporter=json`, { cwd: app, quiet: true, env: { BASE_URL: `http://localhost:${port}` } });
    server.kill();
    fs.writeFileSync(reportFile, r.out.slice(r.out.indexOf('{')));
    const summary = c.readJson(reportFile, {});
    const stats = summary.stats || {};
    e2e = { ran: true, ok: r.ok, expected: stats.expected, unexpected: stats.unexpected, skipped: stats.skipped };
    const ins = c.run(`bun .kiro/tools/qz-ta.ts results "${c.rel(path.join(reports, 'playwright-report.json'))}" --out-dir "${c.rel(reports)}"${profileArg(s)}`, { quiet: true });
    e2e.insights = ins.ok;
  }
  const md = [
    `# Test run — ${s.runId}`, '', `Trace ${s.traceId} · ${c.now()}`, '',
    '| Suite | Result |', '|---|---|',
    `| Unit and API (node:test) | ${unit.passed}/${unit.total} passed, ${unit.coverage}% line coverage |`,
    `| End to end (Playwright) | ${e2e.ran ? `${e2e.expected} passed, ${e2e.unexpected} failed (playwright-report.json)` : 'not run: ' + e2e.note} |`,
    '', unit.failures.length ? ['Failures:', ...unit.failures.map((f) => `- ${f}`)].join('\n') : 'No failures.',
  ].join('\n');
  c.writeText(path.join(reports, 'test-run.md'), md);
  c.writeJson(path.join(reports, 'test-run.json'), { unit: { ...unit, tap: undefined }, e2e });
  c.handoff(s.runId, 'test-run', {
    mode: 'command', status: unit.failed === 0 ? 'done' : 'failed', summary: `Unit and API: ${unit.passed}/${unit.total} passed, ${unit.coverage}% coverage. End to end: ${e2e.ran ? `${e2e.expected} passed, ${e2e.unexpected} failed in a real browser` : 'not run (Playwright not installed)'}.`,
    inputs: [s.app], outputs: ['reports/test-run.md', 'reports/unit-tests.tap'], checks: [{ name: 'unit', ok: unit.failed === 0, detail: `${unit.passed}/${unit.total}` }, { name: 'e2e', ok: e2e.ran ? e2e.ok : true, detail: e2e.ran ? `${e2e.expected} passed` : 'skipped' }], next: 'review',
  });
  setStage(s, 'test-run', unit.failed === 0 && (!e2e.ran || e2e.ok) ? 'done' : 'failed');
  say(md);
}

function separationOfDuties(s, approver) {
  // Deck slide 7: requester, agent and approver must be three different identities.
  const problems = [];
  if (approver === s.requester) problems.push(`approver "${approver}" is the requester`);
  if (approver === s.agentIdentity) problems.push('an agent identity cannot approve');
  return problems;
}

function stageCompliance(s) {
  const comp = c.run('bun .kiro/tools/qz-platform-compliance.ts', { quiet: true });
  const audit = c.run('bun .kiro/tools/qz-platform-audit.ts verify', { quiet: true });
  const gates = c.readJson(gatesFile(s), {});
  const g1 = gates['G1'];
  const sod = g1 ? separationOfDuties(s, g1.approvedBy) : ['G1 not approved yet'];
  const st = stageStatus(s);
  const required = ['checks', 'test-run'];
  const missing = required.filter((id) => !st[id] || st[id].status !== 'done');
  const ok = comp.ok && audit.ok && sod.length === 0 && missing.length === 0;
  const list = [
    { name: 'qz-platform compliance', ok: comp.ok, detail: comp.out.trim().split('\n').slice(-1)[0] },
    { name: 'audit chain', ok: audit.ok, detail: audit.out.trim() },
    { name: 'separation of duties at G1', ok: sod.length === 0, detail: sod.join('; ') || `requester ${s.requester}, approver ${g1 && g1.approvedBy}, agent ${s.agentIdentity}` },
    { name: 'required stages done', ok: missing.length === 0, detail: missing.length ? `missing: ${missing.join(', ')}` : required.join(', ') },
  ];
  c.writeText(path.join(c.resultsDir(s.runId), 'reports', 'compliance.md'), `# Compliance — ${s.runId}\n\n${list.map((x) => `- ${x.ok ? 'PASS' : 'FAIL'} ${x.name}: ${x.detail}`).join('\n')}\n\n\`\`\`\n${comp.out.trim()}\n\`\`\`\n`);
  c.handoff(s.runId, 'compliance', {
    mode: 'command', status: ok ? 'done' : 'failed', summary: ok ? 'Compliance proven by code: guardrails held, audit chain intact, duties separated, all required stages done. Ready for G2.' : 'Compliance failed; see checks.',
    outputs: ['reports/compliance.md'], checks: list, next: ok ? 'gate approve G2 (a person who is not the requester)' : 'fix and rerun',
  });
  setStage(s, 'compliance', ok ? 'done' : 'failed');
  for (const x of list) say(`  ${x.ok ? 'ok  ' : 'FAIL'} ${x.name}: ${x.detail}`);
  if (!ok) process.exitCode = 1;
}

function stageHandoff(s) {
  report();
  const gates = c.readJson(gatesFile(s), {});
  const ok = gates.G2 && gates.G2.approvedBy;
  c.handoff(s.runId, 'handoff', {
    mode: 'command', status: ok ? 'done' : 'blocked', summary: ok ? `Run complete. Evidence bundle in observability/${s.runId}, deliverables in results/${s.runId}. A person pushes and opens the merge request (tier 3).` : 'G2 is not approved; the run stays open.',
    outputs: ['summary.md', 'credits.json', 'results index'], next: ok ? 'push and open the merge request (human)' : 'gate approve G2',
  });
  setStage(s, 'handoff', ok ? 'done' : 'blocked');
}

// ---------- model stages ----------
function brief(s, st) {
  const sp = stagePlan(s, st.id);
  const lines = [
    `Stage ${st.id} runs on a model. In Kiro, pick the agent "${sp.agent}" (model ${sp.model}, tier ${sp.tier}) and send:`, '',
    `  Run stage ${st.id} for run ${s.runId}. Work item: ${s.workItem}. App: ${s.app || '-'}. Trace: ${s.traceId}.`, '',
    `The agent writes its outputs to results/${s.runId}/ and ends with:`,
    `  node harness/run.js done ${st.id} "<one-line summary>" --turns <n>`,
  ];
  say(lines.join('\n'));
}

function done() {
  const s = c.activeRun();
  const id = args[1];
  const st = c.cfg.stages.find((x) => x.id === id);
  if (!st || st.mode !== 'model') fail('done <model-stage-id> "<summary>" [--turns n] [--outputs a,b]');
  const sp = stagePlan(s, id);
  const turns = Number(flag('--turns') || 0);
  const outputs = (flag('--outputs') || '').split(',').filter(Boolean);
  c.handoff(s.runId, id, { mode: 'model', model: sp.model, tier: sp.tier, status: 'done', by: `${sp.agent} (${s.agentIdentity})`, summary: args[2] || `${id} done`, outputs, next: nextStageId(s, id) });
  setStage(s, id, 'done', { turns, model: sp.model });
  c.trace(s.runId, 'model.stage.done', { stage: id, model: sp.model, turns });
  say(`${id} recorded (${sp.model}, ${turns} turn(s)).`);
}

// ---------- flow ----------
function nextStageId(s, afterId) {
  const p = c.readJson(runPlanFile(s));
  const idx = p.stages.findIndex((x) => x.id === afterId);
  const st = stageStatus(s);
  return (p.stages.slice(idx + 1).find((x) => x.mode !== 'skipped' && !(st[x.id] && st[x.id].status === 'done')) || {}).id || null;
}

function next() {
  const s = c.activeRun();
  const p = c.readJson(runPlanFile(s));
  if (!p) return say('No plan yet (readiness failed?). Fix the work item and start again.');
  const st = stageStatus(s);
  const gates = c.readJson(gatesFile(s), {});
  for (const stage of p.stages) {
    if (stage.mode === 'skipped') continue;
    const done = st[stage.id] && st[stage.id].status === 'done';
    if (done) {
      if (stage.gate && !gates[stage.gate.split(' ')[0]]) return say(`Waiting at gate ${stage.gate}. A person runs: node harness/run.js gate approve ${stage.gate.split(' ')[0]} --by <name>`);
      continue;
    }
    if (stage.mode === 'command') return say(`Next: ${stage.id} (command, no credits)\n  ${stage.run}`);
    return brief(s, stage);
  }
  say('Run complete.');
}

function stage() {
  const s = c.activeRun();
  const id = args[1];
  const st = c.cfg.stages.find((x) => x.id === id);
  if (!st) fail(`Unknown stage ${id}. Stages: ${c.cfg.stages.map((x) => x.id).join(', ')}`);
  const fns = { readiness: stageReadiness, route: stageRoute, 'test-design': stageTestDesign, checks: stageChecks, 'test-scripts': stageTestScripts, 'test-run': stageTestRun, compliance: stageCompliance, handoff: stageHandoff };
  if (st.mode === 'model') return brief(s, st);
  c.trace(s.runId, 'stage.start', { stage: id, mode: 'command' });
  fns[id](s);
}

function gate() {
  const s = c.activeRun();
  if (args[1] !== 'approve') fail('gate approve <G1|G2> [--by name]');
  const id = args[2];
  const by = flag('--by') || c.whoAmI();
  const problems = separationOfDuties(s, by);
  if (problems.length) fail(`Separation of duties: ${problems.join('; ')}. Use --by <a different person>.`);
  const p = c.readJson(runPlanFile(s));
  const gateStage = p.stages.find((x) => x.gate && x.gate.startsWith(id));
  const st = stageStatus(s);
  if (!gateStage || !st[gateStage.id] || st[gateStage.id].status !== 'done') fail(`${id} cannot be approved: stage "${gateStage && gateStage.id}" is not done.`);
  const gates = c.readJson(gatesFile(s), {});
  gates[id] = { name: gateStage.gate, approvedBy: by, approvedAt: c.now(), afterStage: gateStage.id, requester: s.requester };
  c.writeJson(gatesFile(s), gates);
  c.trace(s.runId, 'gate.approved', { gate: id, by });
  c.handoff(s.runId, `gate-${id}`, { mode: 'human', status: 'approved', by, summary: `${gateStage.gate} approved by ${by} (requester ${s.requester}, agent ${s.agentIdentity}: three identities).`, next: nextStageId(s, gateStage.id) });
  say(`${id} approved by ${by}.`);
}

function credits() {
  const s = c.activeRun();
  const p = c.readJson(runPlanFile(s));
  const st = stageStatus(s);
  const rows = p.stages.map((x) => {
    if (x.mode !== 'model') return { stage: x.id, mode: x.mode, model: '-', estimatedCredits: 0, measuredTurns: null };
    const measured = st[x.id] && st[x.id].turns;
    const turns = measured || x.estimatedTurns;
    return { stage: x.id, mode: 'model', model: x.model, tier: x.tier, estimatedCredits: Math.round(turns * x.creditWeight * 10) / 10, measuredTurns: measured || null };
  });
  const ledger = { run: s.runId, traceId: s.traceId, tier: p.complexity.tier, rows, total: Math.round(rows.reduce((a, r) => a + r.estimatedCredits, 0) * 10) / 10, allModelPathEstimate: p.summary.allModelPathEstimate, actualFromKiroStatusBar: c.readJson(path.join(c.runDir(s.runId), 'credits.json'), {}).actualFromKiroStatusBar || null, note: p.summary.note };
  c.writeJson(path.join(c.runDir(s.runId), 'credits.json'), ledger);
  say(`Credit ledger — run ${s.runId} (tier ${p.complexity.tier})`);
  for (const r of rows) say(`  ${r.stage.padEnd(14)} ${r.mode.padEnd(8)} ${String(r.model).padEnd(18)} ${r.mode === 'model' ? `${r.estimatedCredits} est${r.measuredTurns ? ` (${r.measuredTurns} turns measured)` : ''}` : '0'}`);
  say(`  total estimate ${ledger.total} credits; the same item on an all-model path: about ${ledger.allModelPathEstimate}`);
  if (ledger.actualFromKiroStatusBar !== null) say(`  actual (Kiro status bar): ${ledger.actualFromKiroStatusBar}`);
}

function report() {
  const s = c.activeRun();
  const p = c.readJson(runPlanFile(s));
  const st = stageStatus(s);
  const gates = c.readJson(gatesFile(s), {});
  credits();
  const ledger = c.readJson(path.join(c.runDir(s.runId), 'credits.json'));
  const handoffs = fs.existsSync(path.join(c.runDir(s.runId), 'handoffs')) ? fs.readdirSync(path.join(c.runDir(s.runId), 'handoffs')).filter((f) => f.endsWith('.md')) : [];
  const md = [
    `# Run ${s.runId}`, '', `Work item: ${s.workItem} · Trace: ${s.traceId} · Requester: ${s.requester} · Tier ${p.complexity.tier} (${p.complexity.points} pts)`, '',
    '## Stages', '', '| # | Stage | Phase | Mode | Model | Status |', '|---|---|---|---|---|---|',
    ...p.stages.map((x, i) => `| ${i + 1} | ${x.id} | ${x.phase} | ${x.mode} | ${x.model || '-'} | ${(st[x.id] || {}).status || (x.mode === 'skipped' ? 'skipped' : 'pending')} |`), '',
    '## Gates', '', ...Object.entries(gates).map(([g, v]) => `- ${g} ${v.name}: approved by ${v.approvedBy} at ${v.approvedAt}`), Object.keys(gates).length ? '' : '- none yet', '',
    `## Credits`, '', `Estimated ${ledger.total} (all-model path ~${ledger.allModelPathEstimate}). ${ledger.actualFromKiroStatusBar !== null ? `Actual from Kiro: ${ledger.actualFromKiroStatusBar}.` : 'Record the actual figure from the Kiro status bar with: node harness/run.js credits --actual <n>.'}`, '',
    '## Handoffs', '', ...handoffs.map((h) => `- handoffs/${h}`), '',
    '## Results', '', ...listTree(c.resultsDir(s.runId)).map((f) => `- ${f}`),
  ].join('\n');
  c.writeText(path.join(c.runDir(s.runId), 'summary.md'), md);
  c.writeText(path.join(c.resultsDir(s.runId), 'README.md'), `# Results — ${s.runId}\n\nDeliverables of work item ${s.workItem}. Evidence for every step is in observability/${s.runId}/ (same trace id ${s.traceId}).\n\n${listTree(c.resultsDir(s.runId)).map((f) => `- ${f}`).join('\n')}\n`);
  say(`Summary -> ${c.rel(path.join(c.runDir(s.runId), 'summary.md'))}`);
}

function listTree(dir, base = dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'node_modules') listTree(p, base, out); } else out.push(path.relative(base, p).split(path.sep).join('/'));
  }
  return out;
}

function status() {
  const s = c.readJson(c.STATE);
  if (!s) return say('No active run.');
  const st = stageStatus(s);
  const p = c.readJson(runPlanFile(s));
  say(`Run ${s.runId} · trace ${s.traceId} · ${s.workItem} · tier ${p ? p.complexity.tier : '?'}`);
  if (p) for (const x of p.stages) say(`  ${((st[x.id] || {}).status || (x.mode === 'skipped' ? 'skipped' : 'pending')).padEnd(8)} ${x.id}${x.model ? ` (${x.model})` : ''}`);
  const gates = c.readJson(gatesFile(s), {});
  say(`Gates: ${Object.keys(gates).length ? Object.entries(gates).map(([g, v]) => `${g} by ${v.approvedBy}`).join(', ') : 'none approved'}`);
}

function knowledge() {
  const sub = args[1];
  if (sub === 'index') { const r = kb.rebuildIndex(); say(`${r.index.count} record(s) indexed -> knowledge/index.json${r.lint.length ? `\nLint:\n  ${r.lint.join('\n  ')}` : ''}`); if (r.lint.length) process.exitCode = 1; return; }
  if (sub === 'find') { const r = kb.findById(args[2]); return say(r ? `${r.id} (${r.type}, ${r.scope}, ${r.status}) ${r.file}\n\n${r.body}` : 'not found'); }
  if (sub === 'tag') return say(kb.findByTag(args[2]).map((r) => `${r.id}  ${r.title}  [${r.tags.join(', ')}]`).join('\n') || 'none');
  if (sub === 'scope') return say(kb.findByScope(args[2]).map((r) => `${r.id}  ${r.title}`).join('\n') || 'none');
  if (sub === 'propose') {
    const f = kb.propose({ id: flag('--id'), type: flag('--type') || 'learning', scope: flag('--scope') || 'global', tags: (flag('--tags') || '').split(',').filter(Boolean), owner: flag('--owner') || 'platform-team', title: flag('--title') || flag('--id'), body: flag('--body') || '', proposedBy: flag('--by') || 'qz-agent' });
    const s = c.readJson(c.STATE); if (s) c.trace(s.runId, 'knowledge.proposed', { file: f });
    return say(`Proposal written to ${f}. A person reviews it; it becomes a record only when moved to knowledge/records/.`);
  }
  fail('knowledge <index|find <id>|tag <tag>|scope <scope>|propose --id X --title T --body B [--type --scope --tags --owner --by]>');
}


// ---------- serve an app for the browser (detached so the chat is not blocked) ----------
function serve() {
  const appRel = args[1];
  const pidFile = path.join(c.OBS, 'serve.json');
  const running = c.readJson(pidFile, {});
  if (appRel === '--stop' || args.includes('--stop')) {
    for (const [name, info] of Object.entries(running)) { try { process.kill(info.pid); } catch { /* already gone */ } say(`stopped ${name}`); }
    fs.rmSync(pidFile, { force: true });
    return;
  }
  if (!appRel || !fs.existsSync(path.join(c.ROOT, appRel, 'src', 'server.js'))) fail('serve apps/<name> [--port n] | serve --stop');
  const port = Number(flag('--port') || (appRel.includes('qz-assistant') ? 3200 : 3000));
  if (running[appRel]) { try { process.kill(running[appRel].pid); } catch { /* stale */ } }
  const child = spawn(process.execPath, ['src/server.js'], { cwd: path.join(c.ROOT, appRel), env: { ...process.env, PORT: String(port) }, detached: true, stdio: 'ignore', windowsHide: true });
  child.unref();
  running[appRel] = { pid: child.pid, port, startedAt: c.now() };
  c.writeJson(pidFile, running);
  say(waitForHealth(port) ? `${appRel} is running: http://localhost:${port}  (stop with: node harness/run.js serve --stop)` : `started ${appRel} but it did not answer on port ${port}`);
}

// ---------- preflight: is this laptop ready for the demo ----------
function preflight() {
  const rows = [];
  const chk = (name, r, detail) => rows.push(`${r ? 'ok  ' : 'FAIL'} ${name}${detail ? ` - ${detail}` : ''}`);
  const major = Number(process.versions.node.split('.')[0]);
  chk('node 22+', major >= 22, process.versions.node);
  const bun = c.run('bun --version', { quiet: true }); chk('bun on PATH', bun.ok, bun.out.trim());
  const doc = c.run('bun .kiro/tools/aidlc.ts doctor', { quiet: true }); chk('AI-DLC doctor', /0 problems/.test(doc.out), (doc.out.match(/\d+ problems?[^\n]*/) || [''])[0]);
  const comp = c.run('bun .kiro/tools/qz-platform-compliance.ts', { quiet: true }); chk('qz-platform compliance', comp.ok, comp.out.trim().split('\n').pop());
  const ut = checks.unitTests(path.join(c.ROOT, 'apps', 'qz-assistant')); chk('assistant unit/API tests', ut.failed === 0 && ut.total > 0, `${ut.passed}/${ut.total}`);
  const pw = fs.existsSync(path.join(c.ROOT, 'apps', 'qz-assistant', 'node_modules', '@playwright', 'test'));
  chk('Playwright runner installed', pw, pw ? 'end-to-end tests will run' : 'run: node demo/prep.js');
  const k = kb.rebuildIndex(); chk('knowledge index', k.lint.length === 0, `${k.index.count} records`);
  const st = c.readJson(c.STATE); chk('active run', !!st, st ? `${st.runId} (${st.workItem})` : 'none');
  say(rows.join('\n'));
}

// ---------- Kiro hook entry points (command actions, no credits) ----------
function hook() {
  const kind = args[1];
  const s = c.readJson(c.STATE);
  if (kind === 'session') {
    if (!s) return say('QualiZeal harness: no active run. Start one with: node harness/run.js start <work-item.md> --app apps/<name>');
    say(`QualiZeal harness: active run ${s.runId} (trace ${s.traceId}). Handoffs go to observability/${s.runId}/handoffs, outputs to results/${s.runId}/. Model stages end with "node harness/run.js done <stage> ...". Approvals are human-only.`);
    return;
  }
  if (!s) return;
  let payload = {};
  try { payload = JSON.parse(fs.readFileSync(0, 'utf8') || '{}'); } catch { /* no payload */ }
  if (kind === 'tool') {
    const input = payload.tool_input || {};
    c.trace(s.runId, 'tool.used', { tool: payload.tool_name || 'unknown', target: String(input.path || input.file_path || input.command || '').slice(0, 160) });
  }
  if (kind === 'prompt') {
    const prompt = String(process.env.USER_PROMPT || payload.prompt || payload.user_prompt || '');
    c.trace(s.runId, 'prompt.submitted', { chars: prompt.length });
    // Only a person can type into the chat box, so an "APPROVE G1" prompt is a human decision.
    // The hook records it; the agent only sees the outcome in its context.
    const m = prompt.match(/^\s*approve\s+(G\d)\b/i);
    if (m) {
      const r = c.run(`node harness/run.js gate approve ${m[1].toUpperCase()} --by "${c.whoAmI().replace(/"/g, '')}"`, { quiet: true });
      say(r.ok ? `HUMAN APPROVAL RECORDED: ${r.out.trim()} Continue with the next stage.` : `APPROVAL REFUSED: ${r.out.trim()} Tell the person why; do not try to approve it yourself.`);
    }
  }
  if (kind === 'stop') c.trace(s.runId, 'agent.turn.ended', {});
}

const cmd = args[0];
try {
  ({ start, status, next, stage, done, gate, serve, preflight, credits: () => { const a = flag('--actual'); if (a) { const s = c.activeRun(); const f = path.join(c.runDir(s.runId), 'credits.json'); const l = c.readJson(f, {}); l.actualFromKiroStatusBar = Number(a); c.writeJson(f, l); } credits(); }, report, knowledge, hook }[cmd] || (() => fail('Usage: start | status | next | stage <id> | done <id> | gate approve <G> | serve | preflight | credits | report | knowledge | hook')))();
} catch (e) { fail(e.message); }
