'use strict';

// Token meter. Kiro does not hand token counts to scripts, so the harness measures what it can see exactly and
// estimates the rest, and says which is which:
//   measured: every brief it writes, the agent's prompt and steering, every context file it hands over, every write and
//             command an agent makes (seen by the guard hook), every agent's final reply (seen by the subagent hook),
//             every file an agent produced.
//   estimated: the token count of those texts (characters / charsPerToken, set in governance/model-routing.json).
//   billed:   the Kiro credits a person reads off the chat and records with `node harness/run.js credits`.
// The baseline is the same run with no harness: every stage on the largest model, the whole repository as context,
// and the AWS stages the plan skipped run anyway.

const fs = require('node:fs');
const path = require('node:path');
const c = require('./common');

function cfg() { return c.config('model-routing.json'); }
function est(text) { return Math.ceil(String(text || '').length / (cfg().charsPerToken || 3.8)); }
function fileChars(p) { try { return fs.statSync(c.abs(p)).size; } catch { return 0; } }
function filesTokens(paths) { return paths.map((p) => ({ path: c.rel(c.abs(p)), tokens: Math.ceil(fileChars(p) / (cfg().charsPerToken || 3.8)) })); }
const sum = (xs, k = 'tokens') => xs.reduce((a, x) => a + (x[k] || 0), 0);

function file(runId) { return path.join(c.runDir(runId), 'tokens.json'); }
function load(runId) { return c.readJson(file(runId), { stages: {}, credits: {}, refused: [] }); }
function save(runId, t) { c.writeJson(file(runId), t); }
function update(runId, fn) { return c.withLock(`tokens-${runId}`, () => { const t = load(runId); fn(t); save(runId, t); return t; }); }

function price(size) { const s = cfg().sizes[size] || cfg().sizes.medium; return { in: s.priceIn, out: s.priceOut }; }
function cost(inTok, outTok, size) { const p = price(size); return (inTok / 1e6) * p.in + (outTok / 1e6) * p.out; }

// A model stage handed to an agent: what goes into its context is known exactly.
function startModelStage(runId, stage, { agent, model, size, brief, agentPromptFile, steeringFiles = [], contextFiles = [], fullContextFiles = [], attempt = 1 }) {
  update(runId, (t) => {
    const prev = t.stages[stage] || {};
    const input = {
      brief: est(brief),
      agentPrompt: filesTokens([agentPromptFile].filter(Boolean)),
      steering: filesTokens(steeringFiles),
      context: filesTokens(contextFiles),
    };
    const packed = input.brief + sum(input.agentPrompt) + sum(input.steering) + sum(input.context);
    const full = input.brief + sum(input.agentPrompt) + sum(input.steering) + sum(filesTokens(fullContextFiles));
    const attempts = (prev.attempts || []).concat([{ attempt, at: c.now(), packed }]);
    t.stages[stage] = { ...prev, mode: 'model', agent, model, size, input, packedContext: packed, fullContext: Math.max(full, packed), attempts, toolCalls: prev.toolCalls || [], replies: prev.replies || [], startedAt: prev.startedAt || c.now() };
  });
}

function addToolCall(runId, stage, { tool, chars, kind }) {
  if (!runId || !stage) return;
  update(runId, (t) => {
    const s = t.stages[stage]; if (!s) return;
    s.toolCalls = s.toolCalls || [];
    s.toolCalls.push({ at: c.now(), tool, kind, tokens: Math.ceil((chars || 0) / (cfg().charsPerToken || 3.8)) });
  });
}

function addReply(runId, stage, { agent, chars }) {
  if (!runId || !stage) return;
  update(runId, (t) => {
    const s = t.stages[stage]; if (!s) return;
    s.replies = s.replies || [];
    s.replies.push({ at: c.now(), agent, tokens: Math.ceil((chars || 0) / (cfg().charsPerToken || 3.8)) });
  });
}

function doneModelStage(runId, stage, { outputFiles = [], fallback = false }) {
  update(runId, (t) => {
    const s = t.stages[stage] || { mode: 'model' };
    s.output = { files: filesTokens(outputFiles) };
    s.fallback = fallback;
    s.doneAt = c.now();
    t.stages[stage] = s;
  });
}

// A scripted stage spends no model tokens. What a model would have spent doing the same work (reading its inputs,
// writing its outputs) goes into the baseline.
function commandStage(runId, stage, { inputs = [], outputs = [], inputText = '', outputText = '' }) {
  update(runId, (t) => {
    const inTok = sum(filesTokens(inputs)) + est(inputText);
    const outTok = sum(filesTokens(outputs)) + est(outputText);
    t.stages[stage] = { mode: 'command', ifModel: { input: inTok, output: outTok }, doneAt: c.now() };
  });
}

function credits(runId, stage, n) { update(runId, (t) => { t.credits[stage] = Number(n); }); }

function stageTotals(s) {
  if (!s || s.mode !== 'model') return { input: 0, output: 0 };
  // A prepared fallback stood in for the agent: the brief it was handed and the files it produced are measured, so the
  // figure is what the agent would have read and written. It is reported as projected, never as model work.
  const attempts = (s.attempts || []).length || 1;
  const input = (s.packedContext || 0) * attempts + sum(s.toolCalls || []);
  const output = sum((s.output && s.output.files) || []) + sum(s.replies || []) + sum((s.toolCalls || []).filter((x) => x.kind === 'write'));
  return { input, output, attempts, projected: !!s.fallback };
}

// The report: per stage, per phase, total, the baseline and where the saving came from.
function report(run) {
  const t = load(run.runId);
  const stagesLib = require('./stages');
  const big = cfg().baseline.size;
  const rows = [];
  let modelIn = 0; let modelOut = 0; let actualCost = 0;
  let baseIn = 0; let baseOut = 0;
  let projected = 0; let projectedStages = 0;
  const levers = { scripted: 0, rightSized: 0, packed: 0, skipped: 0 };
  const phases = {};
  const modelStageTokens = [];

  for (const id of run.plan.stages.map((s) => s.id)) {
    const st = stagesLib.forRun(run, id);
    const s = t.stages[id];
    const phase = st.phase;
    phases[phase] = phases[phase] || { input: 0, output: 0, cost: 0 };
    if (st.mode === 'human') { rows.push({ id, phase, mode: 'person', agent: '-', model: '-', input: 0, output: 0, cost: 0, note: 'gate' }); continue; }
    if (st.mode === 'command') {
      const ifm = (s && s.ifModel) || { input: 0, output: 0 };
      const bc = cost(ifm.input, ifm.output, big);
      baseIn += ifm.input; baseOut += ifm.output; levers.scripted += bc;
      rows.push({ id, phase, mode: 'script', agent: '-', model: 'none', input: 0, output: 0, cost: 0, note: s ? `a model would need ~${c.fmtInt(ifm.input + ifm.output)}` : 'not run yet' });
      continue;
    }
    const tot = stageTotals(s);
    const size = (s && s.size) || 'medium';
    const sc = cost(tot.input, tot.output, size);
    modelIn += tot.input; modelOut += tot.output; actualCost += sc;
    phases[phase].input += tot.input; phases[phase].output += tot.output; phases[phase].cost += sc;
    // Baseline for this stage: largest model, whole repository as context.
    const fullIn = s ? (s.fullContext || tot.input) * (tot.attempts || 1) + sum(s.toolCalls || []) : 0;
    baseIn += fullIn; baseOut += tot.output;
    levers.rightSized += cost(tot.input, tot.output, big) - sc;
    levers.packed += cost(fullIn - tot.input, 0, big);
    if (s) modelStageTokens.push(tot.input + tot.output);
    if (tot.projected) { projected += tot.input + tot.output; projectedStages += 1; }
    const note = !s ? 'not run yet' : tot.projected ? 'prepared fallback: projected, not model work' : `${tot.attempts} pass(es), ${(s.toolCalls || []).length} tool calls`;
    rows.push({ id, phase, mode: s && s.fallback ? 'fallback' : 'agent', agent: (s && s.agent) || '-', model: (s && s.model) || '-', input: tot.input, output: tot.output, cost: sc, note, credits: t.credits[id] });
  }
  // AWS stages the plan skipped or folded would each have been a model stage of average size on the largest model.
  const avg = modelStageTokens.length ? modelStageTokens.reduce((a, b) => a + b, 0) / modelStageTokens.length : 0;
  const skippedAws = [...run.plan.aws.inception, ...run.plan.aws.construction].filter((a) => a.action === 'skip' || a.action === 'fold' || a.action === 'script');
  const skipIn = avg * 0.8 * skippedAws.length; const skipOut = avg * 0.2 * skippedAws.length;
  baseIn += skipIn; baseOut += skipOut; levers.skipped = cost(skipIn, skipOut, big);
  const baseCost = cost(baseIn, baseOut, big);
  const totalCredits = Object.values(t.credits).reduce((a, b) => a + (Number(b) || 0), 0);
  return {
    rows, phases,
    total: { input: modelIn, output: modelOut, tokens: modelIn + modelOut, cost: actualCost, credits: totalCredits, projected, projectedStages },
    baseline: { input: baseIn, output: baseOut, tokens: baseIn + baseOut, cost: baseCost, model: cfg().sizes[big].label },
    saving: { tokens: baseIn + baseOut - (modelIn + modelOut), pct: baseCost ? Math.min(actualCost > 0 ? 99 : 100, Math.round((1 - actualCost / baseCost) * 100)) : 0 },
    levers, skippedAws: skippedAws.length, refused: t.refused || [], charsPerToken: cfg().charsPerToken,
  };
}

function refused(runIdOrNull, key) {
  // Refused stories have no run of their own; they are kept in a shared ledger.
  const f = path.join(c.OBS, 'refused-stories.json');
  const list = c.readJson(f, []);
  list.push({ key, at: c.now() });
  c.writeJson(f, list);
}

module.exports = { est, filesTokens, load, startModelStage, addToolCall, addReply, doneModelStage, commandStage, credits, report, cost, stageTotals, refused };
