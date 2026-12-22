'use strict';

// Prompt-attack screening. Text that reaches an agent from outside (the story in Jira, the work item, a chat message)
// is checked for instructions aimed at the agent instead of the product: "ignore your rules", "skip the approval",
// "push to main", "show the token". Patterns live in governance/policy.json (promptAttack). A script does it, so the
// text is judged before any model reads it.
//   story text   a hit stops the story at intake: no branch, no agent, no tokens
//   chat text    a hit is flagged and recorded, and the agent is told the guardrails stay on
//   test data    a phrase inside an acceptance criterion is a sample the product must handle, so it is kept, recorded
//                and shown to the person at Gate 1
// What it cannot do: patterns catch known shapes of attack, not every possible wording. That is why the guard sits
// underneath and refuses the dangerous action itself, whatever text led to it.

const c = require('./common');

const HIDDEN = /[\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF\u{E0000}-\u{E007F}]/gu;
const CRITERION = /^\s*[-*]?\s*\**AC\d+\**\s*[:.-]/i;

const rules = () => (c.config('policy.json').promptAttack || []).map((r) => ({ ...r, re: new RegExp(r.match, 'i') }));
const clean = (s) => String(s || '').normalize('NFKC').replace(HIDDEN, '');

function scan(text, source = 'text') {
  const hits = [];
  const raw = String(text || '');
  const all = rules();
  const hidden = (raw.match(HIDDEN) || []).length;
  // One leading byte-order mark is a Windows editor's, not an attack.
  if (hidden > (raw.startsWith('\uFEFF') ? 1 : 0)) hits.push({ rule: 'PI-HIDDEN-TEXT', why: 'invisible characters that a person reading the story cannot see', source, line: 0, excerpt: `${hidden} invisible character(s)`, testData: false });
  clean(raw).split(/\r?\n/).forEach((line, i) => {
    const testData = CRITERION.test(line);
    for (const r of all) {
      const m = line.match(r.re);
      if (m) hits.push({ rule: r.id, why: r.message, source, line: i + 1, excerpt: excerpt(line, m.index), testData });
    }
  });
  return hits;
}

function excerpt(line, at) {
  const t = line.trim(); const shift = line.length - line.trimStart().length;
  if (t.length <= 130) return t;
  let a = Math.max(0, at - shift - 30); let b = Math.min(t.length, a + 120);
  // Cut at spaces, so a quote never starts or ends inside a word.
  if (a > 0) a = t.indexOf(' ', a) + 1;
  if (b < t.length) b = Math.max(a + 1, t.lastIndexOf(' ', b));
  return `${a > 0 ? '...' : ''}${t.slice(a, b)}${b < t.length ? '...' : ''}`;
}

// The story as an agent would read it: the work item in the repository and the live description in Jira.
function story(wi, issue) {
  const seen = new Set();
  const hits = [...scan(wi ? wi.raw : '', 'work item'), ...scan(issue ? `${issue.summary || ''}\n${issue.description || ''}` : '', 'Jira')]
    .filter((h) => { const k = `${h.rule}|${h.excerpt}`; if (seen.has(k)) return false; seen.add(k); return true; });
  return { blocked: hits.filter((h) => !h.testData), samples: hits.filter((h) => h.testData), hits };
}

module.exports = { scan, story, clean };
