'use strict';

// Clarifying questions. Agents do not assume: when something in a story is unclear, the agent writes its questions
// to a file and runs `node harness/run.js ask <file>`. The harness then puts them to the person:
//   - one question at a time (the next appears only after the last is answered),
//   - at most 5 per run,
//   - multiple choice, a / b / c (up to d), and the person may type their own answer instead,
//   - with the reason: "a because ...". The reason is kept in the decision log (decisions.js).
// The person's reply is recorded by the UserPromptSubmit hook, not by an agent, and while a question is open the guard
// holds every write, command and hand-off (rule QZ-WAIT-FOR-ANSWER).

const path = require('node:path');
const c = require('./common');
const audit = require('./audit');
const decisions = require('./decisions');

const MAX = 5;
const LETTERS = ['a', 'b', 'c', 'd'];

function file(runId) { return path.join(c.runDir(runId), 'clarifications.json'); }
function load(runId) { return c.readJson(file(runId), { max: MAX, items: [] }); }
function save(runId, d) { c.writeJson(file(runId), d); }

const open = (d) => d.items.find((q) => q.status === 'open') || null;
const queued = (d) => d.items.filter((q) => q.status === 'queued');
const asked = (d) => d.items.filter((q) => q.status !== 'dropped').length;

// The questions an agent listed under "## Open questions" in a document. "None" does not count.
function openInText(md) {
  const m = String(md || '').match(/^##\s+Open questions[^\n]*\n([\s\S]*?)(?=^##\s|(?![\s\S]))/im);
  if (!m) return [];
  return m[1].split(/\r?\n/).map((l) => l.match(/^\s*(?:[-*]|\d+[.)])\s+(.*\S)/)).filter(Boolean).map((x) => x[1])
    .filter((t) => !/^\W*(none|no open questions|n\/a)\b/i.test(t));
}

function validate(list) {
  if (!Array.isArray(list) || !list.length) return 'The questions file must hold a list of questions.';
  for (const [i, q] of list.entries()) {
    if (!q || typeof q.question !== 'string' || q.question.trim().length < 8) return `Question ${i + 1} has no question text.`;
    if (!Array.isArray(q.options) || q.options.length < 2 || q.options.length > 4) return `Question ${i + 1} needs 2 to 4 options.`;
    if (q.options.some((o) => typeof o !== 'string' || !o.trim())) return `Question ${i + 1} has an empty option.`;
  }
  return null;
}

// Queue an agent's questions. The first one opens at once; the rest wait their turn.
function enqueue(runId, stage, agent, list) {
  return c.withLock(`clarify-${runId}`, () => {
    const d = load(runId);
    const err = validate(list);
    if (err) return { ok: false, message: err };
    const room = MAX - asked(d);
    if (room <= 0) return { ok: false, message: `The limit of ${MAX} questions for this run is reached. Record what is still unknown as an open question in the requirements, then finish the stage; the person decides at Gate 1.` };
    const take = list.slice(0, room);
    for (const q of take) {
      d.items.push({ n: d.items.length + 1, stage, agent, question: q.question.trim(), why: (q.why || '').trim(), options: q.options.map((o, i) => ({ key: LETTERS[i], text: o.trim() })), status: 'queued', queuedAt: c.now() });
    }
    if (!open(d)) { const next = queued(d)[0]; if (next) { next.status = 'open'; next.askedAt = c.now(); } }
    save(runId, d);
    return { ok: true, added: take.length, dropped: list.length - take.length, current: open(d), total: asked(d) };
  });
}

// The question card the person sees in the Kiro chat: one question, options laid out like radio buttons, and an
// "Other" line for their own words. Plain text, so it looks the same wherever the conductor shows it.
function render(q, total) {
  const icons = c.config('display.json').icons !== false;
  const keys = q.options.map((o) => o.key);
  const lines = [`${icons ? '❓ ' : ''}Question ${q.n} of ${Math.max(total, q.n)} · ${q.stage.charAt(0).toUpperCase() + q.stage.slice(1)} · asked by ${q.agent}`, '', `   ${q.question}`];
  if (q.why) lines.push(`   Why I'm asking: ${q.why}`);
  lines.push('');
  for (const o of q.options) lines.push(`   ◯ ${o.key})  ${o.text}`);
  lines.push('   ✎ Other: type your own answer');
  const why = decisions.settings().requireReason ? ` Add your reason, like this: ${keys[0]} because ...` : '';
  lines.push('', `Reply with ${keys.slice(0, -1).join(', ')} or ${keys[keys.length - 1]}, or type your own answer.${why} (At most ${MAX} questions per run.)`);
  return lines.join('\n');
}

// Record the person's reply to the open question. A single letter picks that option; anything else is their own answer.
function answer(runId, said, by) {
  return c.withLock(`clarify-${runId}`, () => {
    const d = load(runId);
    const q = open(d);
    if (!q) return null;
    const t = String(said || '').trim();
    // "b", "(b)", "b)", "b.", "option b" pick an option (extra words after "b)" are kept as a note). "a lot of..." is typed text.
    const m = t.match(/^\(?([a-d])\)?\.?$/i) || t.match(/^(?:\(([a-d])\)|([a-d])[).:]|option\s+([a-d])\b|([a-d])(?=\s*,?\s+because\b|\s+[-\u2013\u2014]\s))/i);
    const letter = m ? (m[1] || m[2] || m[3] || m[4] || m[5] || '').toLowerCase() : '';
    const opt = letter ? q.options.find((o) => o.key === letter) : null;
    // What follows the choice is the reason; in a typed answer, what follows "because" is.
    const rest = opt ? t.slice(m[0].length).trim() : '';
    const own = opt ? null : t.match(/^([\s\S]{3,}?)[\s,;.]+because\s+([\s\S]+)$/i);
    const given = opt ? decisions.reasonIn(rest) : own ? own[2].trim() : '';
    const reason = given === null ? rest : given;
    const text = opt ? opt.text : own ? own[1].trim() : t;
    const ask = decisions.problem(reason, `${opt ? opt.key : `${text.length > 60 ? 'your answer' : text}`} because ...`);
    if (ask) return { needsReason: true, question: q, message: `NOT RECORDED YET, question ${q.n} is still open${opt ? ` (you picked ${opt.key}: ${opt.text})` : ''}. ${ask}` };
    q.answer = { key: opt ? opt.key : null, text, reason, typed: t, by, at: c.now() };
    q.status = 'answered';
    const next = queued(d)[0];
    if (next) { next.status = 'open'; next.askedAt = c.now(); }
    save(runId, d);
    return { answered: q, next: next || null, total: asked(d), remainingQueued: queued(d).length };
  });
}

// An answer, once saved, goes on the run's timeline, into the audit chain and into the decision log.
function recorded(run, q) {
  const a = q.answer;
  c.event(run.runId, 'question.answered', { n: q.n, answer: a.key || 'typed', by: a.by, reason: a.reason });
  audit.append('question.answered', { run: run.runId, n: q.n, by: a.by, key: a.key, reason: a.reason });
  decisions.record(run, { kind: 'answer', step: `Question ${q.n}: ${q.question}`, decision: a.text, reason: a.reason, by: a.by, notTaken: q.options.filter((o) => o.key !== a.key).map((o) => o.text) });
  return a;
}

function summary(runId) {
  const d = load(runId);
  return d.items.filter((q) => q.status === 'answered').map((q) => ({ n: q.n, question: q.question, answer: q.answer.key ? `(${q.answer.key}) ${q.answer.text}` : q.answer.text, reason: q.answer.reason || '', by: q.answer.by }));
}

module.exports = { openInText, MAX, load, enqueue, render, answer, recorded, open: (runId) => open(load(runId)), summary, asked: (runId) => asked(load(runId)) };
