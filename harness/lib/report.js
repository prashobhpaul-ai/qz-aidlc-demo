'use strict';

// What people read: the plan, the status line, the timeline, the token report, the pull-request evidence and the run
// summary. Plain text for the Kiro chat, Markdown for GitHub and the results folder.

const path = require('node:path');
const c = require('./common');
const tokens = require('./tokens');
const clarify = require('./clarify');
const stagesLib = require('./stages');

const short = (m) => (m && m.label ? m.label.replace(/^Claude /, '') : '-');
const money = (x) => `${x < 0.01 && x > 0 ? x.toFixed(4) : x.toFixed(2)}`;

function planText(run) {
  const p = run.plan;
  const lines = [
    `Tier ${p.tier} (score ${p.total}): ${p.reasons.join(' · ')}`,
    '',
    'Stage by stage (who does it, on which model):',
    c.table(p.stages.map((s) => [s.phase, s.title, s.mode === 'model' ? `${s.agent}` : s.mode === 'human' ? 'a person' : 'script', s.mode === 'model' ? short(s.model) : s.mode === 'human' ? '-' : 'none (0 tokens)']), ['Phase', 'Stage', 'Done by', 'Model']),
  ];
  if (p.skipped.length) lines.push('', `Skipped for tier ${p.tier}: ${p.skipped.map((s) => s.id).join(', ')}`);
  const aws = [...p.aws.inception.map((a) => ['Inception', a]), ...p.aws.construction.map((a) => ['Construction', a])];
  lines.push('', 'AWS AI-DLC stages and what happens to each (AWS\'s own conditions quoted):',
    c.table(aws.map(([ph, a]) => [ph, a.slug, a.execution, a.action === 'run' ? `run as ${a.qz.join(', ') || '-'}` : a.action, a.why.length > 70 ? `${a.why.slice(0, 67)}...` : a.why]), ['Phase', 'AWS stage', 'AWS says', 'QZ does', 'Why']));
  return lines.join('\n');
}

function statusLine(run) {
  const q = clarify.open(run.runId);
  const next = run.plan.stages.find((s) => !['done', 'skipped'].includes(run.stageStatus[s.id]));
  const a = run.activeStage;
  return `QZ harness · ${run.key} · tier ${run.tier} · ${a ? `stage ${a.id} with ${a.agent} (${a.model})` : next ? `next: ${next.title}` : 'run complete'}${q ? ` · question ${q.n} waiting for the person` : ''}`;
}

function statusText(run) {
  const rows = run.plan.stages.map((s) => {
    const st = run.stageStatus[s.id] || 'pending';
    const mark = st === 'done' ? 'done' : st === 'failed' ? 'FAILED' : run.activeStage && run.activeStage.id === s.id ? 'with agent' : st;
    return [s.phase, s.title, s.mode === 'model' ? `${s.agent} · ${short(s.model)}` : s.mode === 'human' ? 'person' : 'script', mark];
  });
  const t = tokens.report(run);
  return [
    statusLine(run), '',
    c.table(rows, ['Phase', 'Stage', 'Who', 'Status']), '',
    `Branch ${run.branch} · Jira ${run.key} ${run.jiraStatus || ''}${run.pr ? ` · PR #${run.pr.number} ${run.pr.url}` : ''}`,
    `Tokens so far: ~${c.fmtInt(t.total.tokens)} estimated on agent stages (baseline ~${c.fmtInt(t.baseline.tokens)}). Details: node harness/run.js tokens`,
  ].join('\n');
}

function timelineText(run) {
  const ev = c.readJsonl(path.join(c.runDir(run.runId), 'events.jsonl'));
  const t0 = ev.length ? new Date(ev[0].at).getTime() : 0;
  const fmt = (e) => {
    const s = Math.round((new Date(e.at).getTime() - t0) / 1000);
    const at = `+${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    const d = { ...e }; delete d.at; delete d.type;
    const detail = Object.entries(d).map(([k, v]) => `${k}=${typeof v === 'object' ? JSON.stringify(v) : v}`).join(' ');
    return `${at}  ${e.type.padEnd(18)} ${detail}`.slice(0, 180);
  };
  return [`Timeline of ${run.runId} (${ev.length} events: hooks, agents, gates, stages)`, '', ...ev.map(fmt)].join('\n');
}

function tokensText(run) {
  const t = tokens.report(run);
  const rows = t.rows.map((r) => [r.phase, r.id, r.mode, r.agent, r.model, r.mode === 'agent' || r.mode === 'fallback' ? c.fmtInt(r.input) : '-', r.mode === 'agent' || r.mode === 'fallback' ? c.fmtInt(r.output) : '-', r.cost ? money(r.cost) : '-', r.credits ?? '', r.note || '']);
  const phaseRows = Object.entries(t.phases).map(([p, v]) => [p, c.fmtInt(v.input), c.fmtInt(v.output), c.fmtInt(v.input + v.output), money(v.cost)]);
  const lv = t.levers;
  const totalLever = lv.scripted + lv.rightSized + lv.packed + lv.skipped;
  const pct = (x) => (totalLever ? `${Math.round((x / totalLever) * 100)}%` : '-');
  return [
    `Token report · ${run.key} · tier ${run.tier}`,
    `Estimated from what the harness measured (characters / ${t.charsPerToken} per token). Kiro bills in credits: record them with node harness/run.js credits <stage> <n>.`,
    '',
    c.table(rows, ['Phase', 'Stage', 'Mode', 'Agent', 'Model', 'In', 'Out', 'Cost idx', 'Credits', 'Note']),
    '',
    'By phase (agent stages):',
    c.table(phaseRows, ['Phase', 'In', 'Out', 'Total', 'Cost idx']),
    '',
    `Total: ~${c.fmtInt(t.total.tokens)} tokens (in ${c.fmtInt(t.total.input)}, out ${c.fmtInt(t.total.output)}), cost index ${money(t.total.cost)}${t.total.credits ? `, ${t.total.credits} Kiro credits recorded` : ''}.`,
    ...(t.total.projectedStages ? [`Includes ~${c.fmtInt(t.total.projected)} projected for ${t.total.projectedStages} stage(s) done by a prepared fallback: what the agent would have read and written, not tokens a model spent.`] : []),
    `Baseline (no harness: every stage on ${t.baseline.model}, whole repository as context, skipped AWS stages run): ~${c.fmtInt(t.baseline.tokens)} tokens, cost index ${money(t.baseline.cost)}.`,
    `Saving: ~${c.fmtInt(t.saving.tokens)} tokens, ${t.saving.pct}% of the cost.`,
    '',
    'Where the saving came from:',
    c.table([
      ['Scripts instead of models', `${run.plan.stages.filter((s) => s.mode === 'command').length} stages`, money(lv.scripted), pct(lv.scripted)],
      ['Right-sized models', 'router picks per stage', money(lv.rightSized), pct(lv.rightSized)],
      ['Packed context', 'only what each stage needs', money(lv.packed), pct(lv.packed)],
      ['AWS stages skipped or folded', `${t.skippedAws} stages`, money(lv.skipped), pct(lv.skipped)],
    ], ['Lever', 'How', 'Cost idx saved', 'Share']),
    'Cost index = list price in USD per million tokens of the model used (governance/model-routing.json). It compares routes; it is not your bill.',
  ].join('\n');
}

function tokensMarkdown(run) {
  const t = tokens.report(run);
  const rows = t.rows.filter((r) => r.mode !== 'person');
  return [
    '| Phase | Stage | Done by | Model | Tokens in | Tokens out |', '|---|---|---|---|---:|---:|',
    ...rows.map((r) => `| ${r.phase} | ${r.id} | ${r.mode === 'script' ? 'script' : r.mode === 'fallback' ? `${r.agent} (prepared, projected)` : r.agent} | ${r.model} | ${r.mode === 'script' ? '0' : c.fmtInt(r.input)} | ${r.mode === 'script' ? '0' : c.fmtInt(r.output)} |`),
    '',
    ...Object.entries(t.phases).map(([p, v]) => `- ${p}: ~${c.fmtInt(v.input + v.output)} tokens`),
    `- **Total: ~${c.fmtInt(t.total.tokens)} tokens** against a baseline of ~${c.fmtInt(t.baseline.tokens)} with no harness (every stage on ${t.baseline.model}, whole repository as context). **${t.saving.pct}% lower cost.**`,
    ...(t.total.projectedStages ? [`- Includes ~${c.fmtInt(t.total.projected)} projected for ${t.total.projectedStages} stage(s) done by a prepared fallback (what the agent would have read and written, not model spend).`] : []),
    `- Levers: ${run.plan.stages.filter((s) => s.mode === 'command').length} stages run as scripts (0 tokens), models sized per stage, context packed per stage, ${t.skippedAws} AWS stages skipped or folded for a tier ${run.tier} change.`,
    '',
    `<sub>Token counts are estimates from measured text (characters / ${t.charsPerToken}); Kiro bills in credits${t.total.credits ? ` (${t.total.credits} recorded)` : ''}.</sub>`,
  ].join('\n');
}

function prEvidence(run, comp, checks, testRun) {
  const g1 = c.readJson(path.join(c.runDir(run.runId), 'gates.json'), {}).G1 || {};
  const t = tokens.report(run);
  const route = run.plan.stages.filter((s) => s.mode === 'model').map((s) => `${s.agent} (${short(s.model)})`).join(' → ');
  const answers = clarify.summary(run.runId);
  return [
    '---',
    '### Harness evidence',
    '',
    '| | |', '|---|---|',
    `| Jira | [${run.key}](${run.jiraUrl}) ${run.summary} |`,
    `| Tier and route | ${run.tier}: ${route} |`,
    `| Clarifications | ${answers.length ? answers.map((a) => `Q${a.n} → ${a.answer}`).join('<br>') : 'none needed'} |`,
    `| Gate 1 | approved by ${g1.approvedBy || '-'} in Kiro |`,
    `| Checks | ${checks.results.filter((x) => x.ok).length}/${checks.results.length} pass: ${checks.results.map((x) => x.name).join(', ')} |`,
    `| Tests | unit + API ${testRun.unit.pass}/${testRun.unit.total}; end to end ${testRun.e2e.ran ? `${testRun.e2e.passed}/${testRun.e2e.total} (${testRun.e2e.browser})` : 'not run'} |`,
    `| Compliance | ${comp.checks.filter((x) => x.ok).length}/${comp.checks.length}: ${comp.checks.map((x) => x.name).join(', ')} |`,
    `| Tokens so far | ~${c.fmtInt(t.total.tokens)} estimated (baseline ~${c.fmtInt(t.baseline.tokens)}) |`,
    '',
    'Merging is a human decision: approve in Kiro (`APPROVE G2`), then a person merges here. Agents never push to main, approve or merge.',
    '',
    `<sub>Opened by the QualiZeal harness · QZ-Run: ${run.runId} · trace ${run.traceId}</sub>`,
  ].join('\n');
}

function runSummaryMarkdown(run, rel) {
  return [
    `### Run summary · ${run.key} released as ${rel.version}`,
    '',
    `Merged by ${run.merge.mergedBy} on GitHub (approved by ${run.merge.approvedBy}). Tag ${rel.version} on ${rel.sha}. Jira ${run.key} moved to Done by the harness.`,
    '',
    '#### Tokens, phase by phase',
    tokensMarkdown(run),
    '',
    `<sub>QZ-Run: ${run.runId} · trace ${run.traceId} · every step is in the audit chain</sub>`,
  ].join('\n');
}

module.exports = { planText, statusLine, statusText, timelineText, tokensText, tokensMarkdown, prEvidence, runSummaryMarkdown, short };
