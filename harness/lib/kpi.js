'use strict';

// KPIs: what this story measured, next to published market figures, and what clients got. The story's numbers come from
// the harness's own records; market figures from governance/market-benchmarks.json with their source; client results
// from governance/client-results.local.json, which is git-ignored so client names and figures stay out of the repository.

const path = require('node:path');
const c = require('./common');
const clarify = require('./clarify');
const oversight = require('./oversight');

const PAGE = path.join(c.ROOT, 'harness', 'dashboard', 'kpis.html');
const DATA = path.join(c.OBS, 'kpi-data.js');
const CLIENT = path.join(c.GOV, 'client-results.local.json');
const ms = (at) => (at ? new Date(at).getTime() : NaN);
const span = (n) => { const m = Math.round(n / 60000); return m < 1 ? 'under 1 min' : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };
const levels = (x, unit) => `elite under ${x.elite}${unit}, good ${x.good[0]} to ${x.good[1]}${unit}, fair ${x.fair[0]} to ${x.fair[1]}${unit}`;

// Time the story stood still for a person: open questions, the two gates and the merge. All times come from this
// machine's clock (the harness's own events), so a difference with GitHub's clock cannot distort them.
function waiting(run, events) {
  let total = 0;
  const add = (from, to) => { if (to > from) total += to - from; };
  clarify.load(run.runId).items.forEach((q) => add(ms(q.askedAt), ms(q.answer && q.answer.at)));
  const before = (i) => { for (let j = i - 1; j >= 0; j--) if (events[j].type === 'stage.done' || events[j].type === 'gate.approved') return ms(events[j].at); return NaN; };
  events.forEach((e, i) => { if (e.type === 'gate.approved' || e.type === 'pr.merged') add(before(i), ms(e.at)); });
  return total;
}

function appLines(run) {
  if (!run.baseSha || !(run.commit || run.merge)) return null;
  const r = c.git(['diff', '--numstat', `${run.baseSha}..${run.commit || run.merge.sha}`, '--', 'apps']);
  if (!r.ok || !r.out) return null;
  return r.out.split('\n').filter(Boolean).reduce((n, l) => { const [a, d] = l.split('\t'); return n + (Number(a) || 0) + (Number(d) || 0); }, 0);
}

function story(run) {
  const dir = c.runDir(run.runId);
  const read = (f) => c.readJson(path.join(dir, f), {});
  const events = c.readJsonl(path.join(dir, 'events.jsonl'));
  const finished = run.status === 'done' && !!run.finishedAt;
  const total = finished ? ms(run.finishedAt) - ms(run.createdAt) : null;
  const wait = finished ? Math.min(waiting(run, events), total) : null;
  const tests = read('test-run.json'); const checks = read('checks.json'); const comp = read('compliance.json');
  const criteria = ((checks.results || []).find((r) => r.name === 'criteria traced') || {}).detail || '';
  const traced = (criteria.match(/^\d+\/\d+/) || [''])[0].replace('/', ' of ');
  const asked = clarify.load(run.runId).items.filter((q) => q.answer).length;
  const pass = ((tests.unit || {}).pass || 0) + ((tests.e2e || {}).passed || 0);
  const all = ((tests.unit || {}).total || 0) + ((tests.e2e || {}).total || 0);
  const people = oversight.owners(run).filter((o) => o.doer === 'person' && o.state === 'done' && o.role);
  return {
    key: run.key, summary: run.summary, finished, release: run.release ? run.release.version : '',
    total, wait, span: total === null ? '' : span(total), asked, traced, pass, all, lines: appLines(run),
    compliance: (comp.checks || []).length ? `${comp.checks.filter((x) => x.ok).length} of ${comp.checks.length}` : '',
    approvals: people.length, verified: people.filter((o) => o.verified).length,
  };
}

function rows(s, m) {
  const src = (k) => m.sources[m[k].source].name.split(' ')[0];
  const dash = 'after the release';
  const v = (x) => (s ? x || dash : 'run a story');
  return [
    { kpi: 'Story to release', now: v(s && s.total !== null && span(s.total)), note: s && s.total !== null ? `agents and scripts ${span((Math.round(s.total / 60000) - Math.round(s.wait / 60000)) * 60000)}, waiting for people ${span(s.wait)}` : '', market: `${levels(m.leadTimeHours, ' h')} (${src('leadTimeHours')}, ${m.leadTimeHours.measures})`, before: 'Jira dates and Git history' },
    { kpi: 'Size of the change', now: v(s && s.lines && `${s.lines} lines`), note: 'app code and its tests', market: `${levels(m.changeSizeLines, ' lines')} (${src('changeSizeLines')})`, before: 'pull requests' },
    { kpi: 'Unclear points settled before code', now: v(s && s.asked && String(s.asked)), note: 'asked by the agent, answered by a person', market: 'no published figure', before: 'reopened and changed stories in Jira' },
    { kpi: 'Criteria with a test', now: v(s && s.traced), note: 'test cases written before the code', market: 'no published figure', before: 'test management tool' },
    { kpi: 'Tests passed before review', now: v(s && s.all && `${s.pass} of ${s.all}`), note: 'unit, API and browser', market: 'no published figure', before: 'build history' },
    { kpi: 'Approvals tied to a named account', now: v(s && s.approvals && `${s.verified} of ${s.approvals}`), note: 'checked against GitHub and the role', market: 'no published figure', before: 'pull request reviews' },
    { kpi: 'Rework on new code', now: 'needs weeks of data', note: 'one story cannot show this', market: `${levels(m.reworkPct, '%')} (${src('reworkPct')})`, before: 'Git history' },
    { kpi: 'Changes that fail in production', now: 'needs weeks of data', note: 'one story cannot show this', market: `${levels(m.changeFailurePct, '%')} (${src('changeFailurePct')})`, before: 'incident records' },
  ];
}

function data() {
  const run = c.activeRun();
  const m = c.config('market-benchmarks.json');
  const s = run ? story(run) : null;
  return { at: c.now(), client: c.readJson(CLIENT), story: s, rows: rows(s, m), lead: m.leadTimeHours, context: m.aiContext.map((x) => ({ text: x.text, source: m.sources[x.source].name })), sources: Object.values(m.sources) };
}

function publish() {
  c.writeText(DATA, `window.QZ_KPIS = ${JSON.stringify(data()).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, ' ')};\n`);
  return DATA;
}

function text() {
  const d = data();
  return [
    `KPIs · ${d.story ? `${d.story.key} ${d.story.summary}` : 'no story yet'}`,
    c.table(d.rows.map((r) => [r.kpi, r.now, r.market, r.before]), ['KPI', 'With AI-DLC, this story', 'Market', 'Your "before" comes from']),
    '',
    'This is one small demo story, not a team average. Market figures are published benchmarks, not client results.',
  ].join('\n');
}

module.exports = { PAGE, story, publish, text, data, waiting, span };
