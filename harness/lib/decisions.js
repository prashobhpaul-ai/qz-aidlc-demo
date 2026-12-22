'use strict';

// The decision log: every choice a person makes, with the reason in their own words, kept for later reference.
//   what is kept   the decision, who took it and in which role, the options not taken, the reason, and the setup it was
//                  taken in (story text, AI-DLC version, model routing, rules, the app's documents)
//   where          observability/decisions.jsonl on this machine, the audit chain, the pull request and the Jira story;
//                  the decisions made before the pull request are also committed with it (results/<run>/decisions.json)
//   review()       later: what has changed since, in the data and in the approach, next to the outcome the story promised
//                  and what people have seen since
// What it cannot do: it shows that something changed since a decision. Whether the decision was right is for a person.

const path = require('node:path');
const c = require('./common');
const audit = require('./audit');
const workitems = require('./workitems');

const FILE = path.join(c.OBS, 'decisions.jsonl');
const APP = 'apps/qz-assistant';
const DOCS = `${APP}/knowledge`;
const MAX = 400;
const KINDS = { answer: 'Question', gate: 'Approval', reject: 'Sent back', merge: 'Merge', impact: 'Impact seen' };

const settings = () => ({ requireReason: false, reviewAfterDays: 90, ...(c.config('policy.json').decisions || {}) });
const oneLine = (s) => String(s || '').replace(/\s+/g, ' ').trim();

// ---------- the reason ----------
// "because ...", ": ..." or "- ..." after an approval or an answer. '' means no reason was given; null means the text is
// something else, so it is not read as a reason.
function reasonIn(tail) {
  const t = oneLine(tail);
  if (/^[.!,:;\s-]*$/.test(t)) return '';
  const m = t.match(/^[,.;:\s–—-]*(?:because(?:\s+of)?|reason(?:\s+is)?)\b[\s:,–—-]*(.*)$/i) || t.match(/^[:–—-]\s*(.+)$/);
  return m ? m[1].trim() : null;
}

// Why a reason cannot be recorded, or null when it can. `example` is what the person can type instead.
function problem(reason, example) {
  if (!reason) return settings().requireReason ? `The reason is missing. Every decision is kept with its reason. Send it again like this: ${example}` : null;
  if (reason.length > MAX) return `The reason is too long to keep (${reason.length} characters, at most ${MAX}).`;
  if (/\?$/.test(reason)) return `That reads as a question, so nothing was recorded. To decide, send: ${example}`;
  if (/^(but|if|only|when|once|after|unless|except|provided|as long as)\b/i.test(reason)) return `That reads as a condition, so nothing was recorded. Send it back with REJECT and what to change, or send: ${example}`;
  if (reason.split(' ').length < 3) return `The reason is too short to help anyone later. Send it again like this: ${example}`;
  if ((c.config('policy.json').secrets || []).some((s) => new RegExp(s.match).test(reason))) return 'The reason looks like it holds a password or a key, so nothing was recorded. Send it again without that.';
  return null;
}

// A person's words, safe to place in a GitHub comment or table: no HTML, no broken cells, nobody notified by accident.
const md = (s) => oneLine(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\|/g, '\\|').replace(/@(?=\w)/g, '@<!-- -->');

// ---------- the setup a decision was taken in ----------
const hash = (text) => (text ? c.sha256(text.replace(/\r\n/g, '\n')).slice(0, 12) : '');
const govern = (...files) => hash(files.map((f) => c.readText(`governance/${f}`)).join('\n'));
function setup(run) {
  return {
    story: hash(c.readText(run.workItem)), workItem: run.workItem,
    method: (c.readJson('.kiro/tools/data/aidlc-stamp.json', {}) || {}).frameworkVersion || '',
    models: govern('model-routing.json', 'plugins.json'), rules: govern('policy.json', 'roles.json', 'flows.json'),
    commit: run.baseSha || '',
  };
}

// ---------- the log ----------
function record(run, d) {
  const e = {
    run: run.runId, key: run.key, summary: run.summary, at: c.now(), kind: d.kind, step: oneLine(d.step), decision: oneLine(d.decision),
    reason: oneLine(d.reason), by: d.by, login: d.login || '', role: d.role || '', verified: !!d.verified, notTaken: (d.notTaken || []).map(oneLine),
    ...(d.sha ? { sha: d.sha } : {}), ...(d.measured ? { measured: d.measured } : {}), setup: setup(run),
  };
  e.id = c.sha256(`${e.run}|${e.kind}|${e.step}|${e.at}`).slice(0, 10);
  c.withLock('decisions', () => c.appendJsonl(FILE, e));
  return e;
}

function all() {
  const seen = new Set();
  const committed = c.git(['ls-files', 'results/*/decisions.json']).out.split('\n').filter(Boolean).flatMap((f) => (c.readJson(f, {}) || {}).decisions || []);
  return [...c.readJsonl(FILE), ...committed].filter((e) => e.id && !seen.has(e.id) && seen.add(e.id)).sort((a, b) => a.at.localeCompare(b.at));
}
const of = (runId) => all().filter((e) => e.run === runId);

// Committed with the pull request, so the reasons live as long as the repository.
function save(run) {
  const list = of(run.runId);
  const R = `results/${run.runId}`;
  c.writeJson(`${R}/decisions.json`, { run: run.runId, story: run.key, note: 'Decisions taken before the pull request. Gate 2 and the merge are recorded on the pull request.', decisions: list });
  c.writeText(`${R}/decisions.md`, [`# Decisions · ${run.key} ${run.summary}`, '', '| Step | Decision | Reason | By | Not taken |', '|---|---|---|---|---|',
    ...list.map((e) => `| ${md(e.step)} | ${md(e.decision)} | ${md(e.reason) || 'not given'} | ${md(e.by)}${e.role ? ` (${e.role})` : ''} | ${e.notTaken.map(md).join('<br>') || '-'} |`), ''].join('\n'));
}

// What a person saw after the release, in their own words and numbers.
function impact(key, text, by) {
  const last = all().filter((e) => e.key === key && e.kind === 'merge').pop();
  if (!last) return { ok: false, message: `${key} has no recorded release here, so there is nothing to add an impact to.` };
  const bad = problem(oneLine(text), `IMPACT ${key} 12 handovers a week, down from 20`);
  if (bad) return { ok: false, message: bad };
  const run = { runId: last.run, key, summary: last.summary, workItem: last.setup.workItem, baseSha: last.sha };
  const e = record(run, { kind: 'impact', step: 'After release', decision: text, by });
  audit.append('impact.recorded', { run: last.run, key, by, text: e.decision });
  return { ok: true, message: `Impact recorded for ${key} by ${by}: "${e.decision}".` };
}

// ---------- what has changed since ----------
const day = (at) => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const promise = (workItem) => oneLine(((workitems.parse(c.readText(workItem)).story || '').match(/\bso that\b\s+([\s\S]+)$/i) || [])[1]).replace(/\.$/, '');
const changed = (sha, dir, not) => {
  const r = c.git(['diff', '--name-only', sha, '--', dir, ...(not ? [`:(exclude)${not}`] : [])]);
  return r.ok ? r.out.split('\n').filter(Boolean) : null;
};

function review() {
  const list = all();
  return [...new Set(list.map((e) => e.run))].map((id) => {
    const mine = list.filter((e) => e.run === id);
    const first = mine[0]; const merge = mine.filter((e) => e.kind === 'merge').pop();
    const then = (merge || mine[mine.length - 1]).setup; const now = setup({ workItem: then.workItem });
    const data = []; const approach = [];
    if (now.story && then.story !== now.story) data.push('story text edited');
    if (now.method !== then.method) approach.push(`AI-DLC ${then.method} to ${now.method}`);
    if (now.models !== then.models) approach.push('model routing changed');
    if (now.rules !== then.rules) approach.push('rules or roles changed');
    let compared = true;
    if (merge) {
      const docs = changed(merge.sha, DOCS); const code = changed(merge.sha, APP, DOCS);
      compared = !!(docs && code);
      if (docs && docs.length) data.push(`${docs.length} document(s) the app answers from`);
      if (code && code.length) approach.push(`${code.length} app or test file(s)`);
    }
    const seen = mine.filter((e) => e.kind === 'impact').pop();
    return {
      run: id, key: first.key, summary: first.summary, decisions: mine.filter((e) => e.kind !== 'impact').length, released: merge ? merge.at : null, compared, data, approach,
      promised: promise(then.workItem), measured: merge ? merge.measured || '' : '', seen: seen ? { text: seen.decision, by: seen.by, at: seen.at } : null,
      due: merge ? new Date(new Date(merge.at).getTime() + settings().reviewAfterDays * 86400000).toISOString() : null,
    };
  });
}

function text() {
  const list = all();
  if (!list.length) return 'Decision log: empty. Decisions and their reasons are kept from the next story on.';
  const short = (s, n) => (s.length > n ? `${s.slice(0, n - 3)}...` : s);
  const lines = [`Decision log: ${list.length} decision(s) by people, each with its reason`];
  for (const r of review()) {
    lines.push('', `${r.key} ${r.summary}`);
    lines.push(c.table(list.filter((e) => e.run === r.run).map((e) => [day(e.at), KINDS[e.kind], short(e.decision, 46), e.reason || (e.kind === 'impact' ? '' : 'not given'), `${e.by}${e.role ? `, ${e.role}` : ''}${e.verified ? ' ✓' : ''}`]), ['Date', 'Kind', 'Decision', 'Reason', 'By']));
    const none = r.compared ? 'nothing' : 'cannot compare: that commit is not on this machine';
    lines.push(`  Promised by the story: ${r.promised || 'not stated'}`);
    if (!r.released) { lines.push('  Not released yet. Changes are compared from the release on.'); continue; }
    lines.push(`  Data changed since:     ${r.data.join(', ') || none}`, `  Approach changed since: ${r.approach.join(', ') || none}`);
    if (r.measured) lines.push(`  Measured at release:    ${r.measured}`);
    lines.push(`  Impact seen since:      ${r.seen ? `${r.seen.text} (${r.seen.by}, ${day(r.seen.at)})` : `not entered yet, review due ${day(r.due)}. A person types IMPACT ${r.key} and what they measured`}`);
  }
  lines.push('', 'The harness shows what changed since each decision. A person judges whether the decision still holds.');
  return lines.join('\n');
}

module.exports = { FILE, settings, reasonIn, problem, md, record, all, of, save, impact, review, text };
