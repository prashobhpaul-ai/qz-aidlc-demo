'use strict';

// Compliance, proven by code before any pull request opens. Eight checks; all must pass.

const path = require('node:path');
const c = require('./common');
const audit = require('./audit');
const integrity = require('./integrity');
const tokens = require('./tokens');
const testing = require('./testing');
const extensions = require('./extensions');
const decisions = require('./decisions');

function run(r) {
  const R = `results/${r.runId}`;
  const out = [];
  const add = (name, ok, detail) => out.push({ name, ok, detail });

  const chain = audit.verify();
  add('audit chain', chain.ok, chain.detail);

  const gates = c.readJson(path.join(c.runDir(r.runId), 'gates.json'), {});
  const g1 = gates.G1;
  add('people passed the gates', !!(g1 && g1.status === 'approved' && g1.approvedBy && g1.approvedBy !== r.requester && (g1.reason || !decisions.settings().requireReason)), g1 ? `G1 approved by ${g1.approvedBy}${g1.verified ? `, @${g1.login}, ${g1.roleName}` : `, ${g1.roleName || 'role'} not verified`} (${g1.via})${g1.reason ? ', reason kept' : ''}` : 'G1 not approved');

  const before = r.plan.stages.slice(0, r.plan.stages.findIndex((s) => s.id === 'compliance'));
  const notDone = before.filter((s) => r.stageStatus[s.id] !== 'done').map((s) => s.id);
  // A flow without the checks stage (AI-STLC) still has its change checked: the same script runs here.
  if (!before.some((s) => s.id === 'checks')) testing.checks(r);
  const checks = c.readJson(path.join(c.runDir(r.runId), 'checks.json'), {});
  const testRun = c.readJson(path.join(c.runDir(r.runId), 'test-run.json'), {});
  const testsOk = checks.ok && testRun.e2e && testRun.e2e.ok && testRun.unit && testRun.unit.pass === testRun.unit.total;
  add('required stages done', notDone.length === 0 && testsOk, notDone.length ? `not done: ${notDone.join(', ')}` : `${before.length} stages done; checks and tests passed`);

  const evidence = ['requirements.md', 'test-cases.md', 'traceability.json', 'test-results.md', 'code-impact.md', 'review-notes.md', 'pr-description.md', 'pr-comment.md'];
  const notes = c.readText(`${R}/review-notes.md`);
  const missing = [...evidence.filter((f) => !c.exists(`${R}/${f}`)), ...extensions.reviewSections().filter((h) => !new RegExp(`^#+\\s*${h}`, 'im').test(notes)).map((h) => `"${h}" section in review-notes.md`)];
  add('evidence complete', !missing.length, missing.length ? `missing: ${missing.join(', ')}` : `${evidence.length} deliverables`);

  // Every agent stage was done by the sub-agent the router chose, on a model of the size it chose. Claude Code's own
  // records are the evidence, not the plan.
  tokens.refresh(r);
  const used = tokens.report(r).rows.filter((x) => x.mode === 'agent' && r.stageStatus[x.id] === 'done');
  const want = Object.fromEntries(r.plan.stages.filter((s) => s.mode === 'model').map((s) => [s.id, s.model.model]));
  const wrong = used.filter((x) => !Object.keys(x.models).length || Object.keys(x.models).some((m) => !m.includes(want[x.id])));
  add('agents ran as assigned', used.length > 0 && !wrong.length, wrong.length ? wrong.map((x) => `${x.id}: ${Object.keys(x.models).join(', ') || 'no record of the agent'} instead of ${want[x.id]}`).join('; ') : used.map((x) => `${x.agent} on ${x.model}`).join(', '));

  const integ = integrity.check();
  add('framework integrity', integ.ok, integ.detail);

  const refusals = audit.count((x) => x.kind === 'tool.refused' && x.run === r.runId);
  add('policy held', checks.results ? checks.results.filter((x) => ['secrets', 'policy scan'].includes(x.name)).every((x) => x.ok) : false, `no secrets or policy hits in the change; ${refusals} agent call(s) refused by the guard and recorded`);

  const writers = r.plan.stages.filter((s) => ['build', 'test-finish'].includes(s.id)).map((s) => s.agent);
  const reviewer = (r.plan.stages.find((s) => s.id === 'review') || {}).agent;
  add('separation of duties', !!reviewer && !writers.includes(reviewer) && !!g1 && g1.approvedBy !== r.requester, `written by ${[...new Set(writers)].join(', ')}, reviewed by ${reviewer}, approved by ${g1 ? g1.approvedBy : '-'} (requester: ${r.requester})`);

  const ok = out.every((x) => x.ok);
  c.writeJson(path.join(c.runDir(r.runId), 'compliance.json'), { at: c.now(), ok, checks: out });
  return { ok, checks: out };
}

module.exports = { run };
