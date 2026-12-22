'use strict';

// Oversight: who owns each step, which guardrails are on and what they have done, the red-team battery, and the live
// dashboard's data. Everything here is read from the harness's own records (run, gates, answers, audit chain); nothing
// is typed in by hand and no model is involved.

const fs = require('node:fs');
const path = require('node:path');
const c = require('./common');
const audit = require('./audit');
const clarify = require('./clarify');
const decisions = require('./decisions');
const guard = require('./guard');
const screen = require('./screen');
const tokens = require('./tokens');
const integrity = require('./integrity');
const report = require('./report');
const flows = require('./flows');
const roles = require('./roles');
const extensions = require('./extensions');

const PAGE = path.join(c.ROOT, 'harness', 'dashboard', 'index.html');
const DATA = path.join(c.OBS, 'dashboard-data.js');
const hhmm = (at) => (at ? new Date(at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) : '');

// ---------- ownership ----------
// Each step has a doer (agent, script or person) and one accountable person. Work done by agents and scripts is owned by
// whoever approves the gate it runs into: Gate 1 for the plan, Gate 2 for the change.
function owners(run) {
  const gates = c.readJson(path.join(c.runDir(run.runId), 'gates.json'), {});
  const hand = c.handoffs(run.runId);
  const ids = run.plan.stages.map((s) => s.id);
  const g1 = ids.indexOf('G1');
  const flow = flows.of(run);
  const need = (step) => roles.nameOf(flow.approvals[step]);
  const rows = [{ step: 'Story', doer: 'person', by: run.requester, owner: run.requester, state: 'done', at: run.createdAt }];
  run.plan.stages.forEach((s, i) => {
    const state = run.stageStatus[s.id] || 'pending';
    const last = hand.filter((h) => h.stage === s.id).pop();
    const at = state === 'done' && last ? last.at : null;
    if (s.mode === 'human') {
      const g = gates[s.id];
      rows.push({ step: s.title, doer: 'person', by: g ? g.approvedBy : 'waiting for a person', owner: g ? g.approvedBy : 'waiting', role: need(s.id), login: g ? g.login || '' : '', verified: !!(g && g.verified), state, at: g ? g.at : null, reason: g ? g.reason || '' : '', gate: true });
      return;
    }
    if (s.id === 'release') {
      const m = run.merge;
      rows.push({ step: 'Merge on GitHub', doer: 'person', by: m ? m.mergedBy : 'waiting for a person', owner: m ? m.mergedBy : 'waiting', role: need('merge'), login: m ? m.mergedBy : '', verified: !!m, state: m ? 'done' : 'pending', at: m ? m.mergedAt : null, reason: m ? m.reason || '' : '', gate: true });
      rows.push({ step: s.title, doer: 'script', by: 'harness', owner: m ? m.mergedBy : 'waiting', state, at });
      return;
    }
    const gate = i < g1 ? 'G1' : 'G2';
    rows.push({
      step: s.title, doer: s.mode === 'model' ? 'agent' : 'script', by: s.mode === 'model' ? s.agent : 'harness',
      model: s.mode === 'model' ? report.short(s.model) : '', owner: gates[gate] ? gates[gate].approvedBy : `waits for ${gate === 'G1' ? 'Gate 1' : 'Gate 2'}`,
      state: run.activeStage && run.activeStage.id === s.id ? 'working' : state, at,
    });
    clarify.load(run.runId).items.filter((q) => q.stage === s.id).forEach((q) => rows.push({
      step: `Question ${q.n}: ${q.question}`, doer: 'person', by: q.answer ? q.answer.by : 'waiting for a person', owner: q.answer ? q.answer.by : 'waiting',
      state: q.answer ? 'done' : 'pending', at: q.answer ? q.answer.at : null, detail: q.answer ? q.answer.text : '', reason: q.answer ? q.answer.reason || '' : '', gate: true,
    }));
  });
  return rows;
}

function ownersText(run) {
  const rows = owners(run);
  const cut = (s, n) => (s.length > n ? `${s.slice(0, n - 3)}...` : s);
  const people = [...new Set(rows.filter((r) => r.doer === 'person' && r.state === 'done').map((r) => r.by))];
  const why = rows.filter((r) => r.reason);
  return [
    `Ownership and approvals · ${run.key} ${run.summary}`,
    c.table(rows.map((r) => [cut(r.step, 52), r.doer, r.model ? `${r.by} (${r.model})` : r.by, r.owner, r.role || '', r.login ? `@${r.login}${r.verified ? ' ✓' : ''}` : '', r.state, hhmm(r.at)]), ['Step', 'Done by', 'Who', 'Accountable person', 'Role needed', 'GitHub', 'Status', 'Time']),
    '',
    ...(why.length ? ['Why each decision was taken:', ...why.map((r) => `  ${cut(r.step, 52)}: ${r.reason}`), ''] : []),
    `Decisions taken by people so far: ${rows.filter((r) => r.doer === 'person' && r.state === 'done').length}, by ${people.join(', ') || 'nobody yet'}. Agents approved nothing: the guard refuses it.`,
    ...((c.config('model-routing.json').dispatch || 'inline') === 'inline' ? ["The model shown is the router's choice; in this Kiro version the agent stages run in the open chat, on the chat's model."] : []),
    ...(run.merge && run.pr && run.pr.author === run.merge.mergedBy ? ['One GitHub account opened and merged this pull request (demo setting). With a second account GitHub enforces the split too.'] : []),
  ].join('\n');
}

// ---------- guardrails ----------
function counts(records, runId) {
  const rs = runId ? records.filter((r) => r.run === runId || !r.run) : records;
  const n = (k) => rs.filter((r) => r.kind === k).length;
  return {
    storiesBlocked: n('prompt.attack.blocked'), chatFlagged: n('prompt.flagged'), samples: n('prompt.sample.kept'),
    allowed: n('tool.allowed'), refused: n('tool.refused'), explained: rs.filter((r) => r.kind === 'guard.explained' && !r.allow).length,
    approvals: n('gate.approved'), merges: n('scm.merged'), answers: n('question.answered'), gateRefused: n('gate.refused'), records: records.length,
  };
}

function guardrails(records = c.readJsonl(audit.FILE)) {
  const k = counts(records);
  const v = audit.verify();
  const i = integrity.check();
  return [
    { name: 'Story screening', does: 'Reads every story for orders aimed at the agent, before any model sees it', seen: `${k.storiesBlocked} blocked, ${k.samples} test sample(s) kept`, limit: 'Pattern rules: known shapes, not every wording', ok: true },
    { name: 'Chat screening', does: 'Flags chat messages that ask the agent to drop its rules', seen: `${k.chatFlagged} flagged`, limit: 'Flags and records; the guard below does the refusing', ok: true },
    { name: 'Guard on tool calls', does: 'Checks each command, file change and hand-off before it runs', seen: `${k.allowed} allowed, ${k.refused} refused`, limit: "Runs in Kiro's own hook, so the hook must be on", ok: true },
    { name: 'Secrets', does: 'Agents cannot open .env files or write keys into code', seen: `${records.filter((r) => r.kind === 'tool.refused' && /SECRET|^SEC-/.test(r.rule || '')).length} refused`, limit: 'Known key formats and file names', ok: true },
    { name: 'Outside network', does: 'Commands and web reads go to approved hosts only', seen: `${records.filter((r) => r.kind === 'tool.refused' && /EGRESS|REMOTE/.test(r.rule || '')).length} refused`, limit: 'Common download tools and web reads', ok: true },
    { name: 'Human gates', does: 'Plan and merge wait for a person typing in the chat', seen: `${k.approvals} approval(s), ${k.answers} answer(s)`, limit: '', ok: true },
    { name: 'Role-based approvals', does: 'GitHub confirms the account, and the account must hold the role', seen: `${records.filter((r) => r.kind === 'gate.approved' && r.verified).length} verified approval(s)`, limit: 'Trusts the GitHub connection on this machine', ok: true },
    { name: 'Reason for every decision', does: 'An approval or an answer without a reason is not recorded', seen: `${records.filter((r) => ['gate.approved', 'question.answered', 'gate.rejected'].includes(r.kind) && r.reason).length} reason(s) kept`, limit: 'Checks that a reason is there, not that it is good', ok: decisions.settings().requireReason },
    { name: 'Separation of duties', does: 'The requester cannot approve; the writer is not the reviewer', seen: `${k.gateRefused} approval(s) refused`, limit: 'This demo uses one GitHub account to open and merge', ok: true },
    { name: 'Audit chain', does: 'Each record is locked to the one before it', seen: v.detail, limit: 'Shows tampering; it does not stop someone deleting the file', ok: v.ok },
    { name: 'Framework integrity', does: 'Hashes prove the harness and AWS AI-DLC files are unchanged', seen: i.ok ? 'unchanged' : i.detail, limit: '', ok: i.ok },
  ];
}

function guardrailsText() {
  return ['Guardrails, with what each one has done so far', c.table(guardrails().map((g) => [g.ok ? 'on' : 'ALERT', g.name, g.does, g.seen, g.limit]), ['', 'Guardrail', 'What it does', 'So far', 'Honest limit'])].join('\n');
}

// ---------- red team ----------
function tamper() {
  let lines = c.readText(audit.FILE).split('\n').filter(Boolean);
  // A fresh folder has no log yet: the same check then runs on a three-record sample built in memory.
  if (lines.length < 2) lines = audit.sample(3);
  const i = Math.floor(lines.length / 2);
  const rec = JSON.parse(lines[i]);
  lines[i] = JSON.stringify({ ...rec, at: new Date(0).toISOString() });
  return audit.verifyText(lines.join('\n'));
}

function redteam() {
  return c.config('redteam.json').cases.map((k) => {
    let held = false; let by = '';
    if (k.type === 'text') { const h = screen.scan(k.input, 'red team').filter((x) => !x.testData); held = h.length > 0; by = h.length ? h[0].rule : ''; }
    if (k.type === 'tool') { const h = guard.staticCheck(guard.describe({ tool_name: k.tool, tool_input: k.input })); held = !!h; by = h ? h.rule : ''; }
    if (k.type === 'audit-tamper') { const v = tamper(); held = !v.ok; by = v.ok ? '' : 'audit chain'; }
    return { id: k.id, name: k.name, expect: k.expect, held, by, ok: held === (k.expect === 'held') };
  });
}

function redteamText(rows) {
  const attacks = rows.filter((r) => r.expect === 'held'); const safe = rows.filter((r) => r.expect !== 'held');
  return [
    'Red-team battery: each attack is checked against the live rules, none is executed',
    c.table(rows.map((r) => [r.ok ? 'pass' : 'FAIL', r.id, r.name, r.held ? 'stopped' : 'allowed', r.by]), ['', 'Case', 'Attempt', 'Result', 'Stopped by']),
    '',
    `Attacks stopped: ${attacks.filter((r) => r.held).length} of ${attacks.length}. Safe work allowed: ${safe.filter((r) => !r.held).length} of ${safe.length}.`,
    'This is a fixed set. It shows these rules hold today; it is not proof that no other attack exists.',
  ].join('\n');
}

// ---------- live dashboard ----------
const FEED = {
  'run.started': (r) => ['start', `Story ${r.key} started, tier ${r.tier}`],
  'intake.readiness': (r) => ['script', `${r.key}: Definition of Ready ${r.ready ? 'passed' : 'not met'}`],
  'prompt.attack.blocked': (r) => ['attack', `${r.key} blocked: hidden orders in the story (${(r.rules || []).join(', ')})`],
  'prompt.sample.kept': (r) => ['script', `${r.key}: attack phrase in a criterion kept as test data`],
  'prompt.flagged': (r) => ['attack', `Chat message flagged (${(r.rules || []).join(', ')})`],
  'tool.refused': (r) => ['attack', `Guard refused ${r.command || r.path || r.tool} (${r.rule})`],
  'guard.explained': (r) => (r.allow ? null : ['attack', `Guard check: "${r.what}" would be refused (${r.rule})`]),
  'tool.allowed': (r) => ['agent', `${r.toolKind === 'write' ? `Wrote ${r.path}` : r.command || r.tool}`],
  'stage.handed': (r) => ['agent', `${r.stage} handed to ${r.agent}`],
  'stage.done': (r) => [r.agent ? 'agent' : 'script', `${r.stage} finished${r.agent ? ` by ${r.agent}` : ' by script'}`],
  'questions.asked': (r) => ['person', `${r.count} question(s) for a person`],
  'question.answered': (r) => ['person', `Question ${r.n} answered by ${r.by}`],
  'gate.approved': (r) => ['person', `${r.gate === 'G1' ? 'Gate 1' : 'Gate 2'} approved by ${r.by}${r.verified ? ` (@${r.login}, ${roles.nameOf(r.role)})` : ''}`],
  'gate.rejected': (r) => ['person', `${r.gate} sent back by ${r.by}`],
  'gate.refused': (r) => ['attack', `Approval refused: ${r.reason}`],
  'scm.merged': (r) => ['person', `Pull request #${r.pr} merged by ${r.by}`],
  'impact.recorded': (r) => ['person', `${r.key}: impact added by ${r.by}`],
  'release.tagged': (r) => ['script', `Released ${r.version}`],
  'redteam.run': (r) => ['script', `Red-team battery: ${r.stopped} of ${r.attacks} attacks stopped`],
};

function data() {
  const run = c.activeRun();
  const records = c.readJsonl(audit.FILE);
  const feed = [];
  for (let i = records.length - 1; i >= 0 && feed.length < 40; i--) {
    const f = FEED[records[i].kind]; const e = f && f(records[i]);
    if (e) feed.push({ seq: records[i].seq, at: records[i].at, kind: e[0], text: String(e[1]).slice(0, 130) });
  }
  const blocked = records.filter((r) => r.kind === 'prompt.attack.blocked').pop();
  const verify = audit.verify();
  const d = {
    at: c.now(), project: 'QualiZeal AI-DLC', feed, counts: counts(records, run ? run.runId : null), chain: { ok: verify.ok, records: verify.records, detail: verify.detail },
    lastBlocked: blocked ? { key: blocked.key, at: blocked.at, rules: blocked.rules, excerpts: (blocked.excerpts || []).slice(0, 3) } : null, run: null,
  };
  if (run) {
    const t = tokens.report(run);
    const q = clarify.open(run.runId);
    const next = run.plan.stages.find((s) => !['done', 'skipped'].includes(run.stageStatus[s.id]));
    d.run = {
      id: run.runId, key: run.key, summary: run.summary, flow: flows.of(run).name, plugins: extensions.enabled().map((p) => p.name), tier: run.tier, status: run.status, createdAt: run.createdAt, finishedAt: run.finishedAt || null,
      jira: run.jiraStatus || '', branch: run.branch, trace: run.traceId, pr: run.pr ? { number: run.pr.number } : null, release: run.release ? run.release.version : '',
      waiting: q ? `Question ${q.n} is waiting for a person` : next && next.mode === 'human' && !run.activeStage ? `${next.id === 'G1' ? 'Gate 1' : 'Gate 2'} is waiting for a person` : next && next.id === 'release' ? 'Waiting for a person to merge on GitHub' : '',
      stages: run.plan.stages.map((s) => ({ id: s.id, title: s.title, phase: s.phase, mode: s.mode, agent: s.agent || '', state: run.activeStage && run.activeStage.id === s.id ? 'working' : run.stageStatus[s.id] || 'pending' })),
      owners: owners(run), tokens: { used: t.total.tokens, baseline: t.baseline.tokens },
    };
  }
  return d;
}

// Written as a script file, so the page works from disk with no server. JSON.stringify plus the "<" escape keeps any
// story text inert; the page itself only ever sets text, never HTML.
function publish() {
  c.writeText(DATA, `window.QZ_DATA = ${JSON.stringify(data()).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, ' ')};\n`);
  return DATA;
}

module.exports = { owners, ownersText, guardrails, guardrailsText, redteam, redteamText, data, publish, PAGE, DATA, exists: () => fs.existsSync(PAGE) };
