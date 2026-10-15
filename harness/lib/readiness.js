'use strict';

// Ticket readiness check (deck slide 3): is the work item clear enough to spend any agent time on?
// Deterministic. Sends unclear tickets back to the person who wrote them, before credits are spent.

const fs = require('node:fs');

const VAGUE = /\b(fast|quick|user[- ]friendly|appropriate|intuitive|robust|scalable|seamless|nice|good|better|properly|etc\.?)\b/i;

function checkReadiness(file) {
  const text = fs.readFileSync(file, 'utf8');
  const lines = text.split(/\r?\n/);
  const checks = [];
  const add = (id, ok, detail) => checks.push({ id, ok, detail });

  const title = (lines.find((l) => /^#\s+\S/.test(l)) || '').replace(/^#\s+/, '');
  add('title', /^[A-Z][A-Z0-9]+-\d+\s+\S/.test(title), title ? `"${title}"` : 'first heading must be "<KEY-123> <title>"');
  const story = /\bAs an?\b[\s\S]{0,200}\bI want\b[\s\S]{0,300}\bso that\b/i.test(text);
  add('user-story', story, story ? 'as a / I want / so that present' : 'add "As a <role>, I want <capability>, so that <outcome>"');
  const criteria = lines.filter((l) => /^-?\s*AC\d+[:.]/i.test(l));
  add('acceptance-criteria', criteria.length >= 2, `${criteria.length} criteria (need at least 2)`);
  const gwt = criteria.filter((l) => /\bGiven\b.*\bWhen\b.*\bThen\b/i.test(l));
  add('criteria-testable', criteria.length > 0 && gwt.length / criteria.length >= 0.6, `${gwt.length}/${criteria.length} criteria in Given/When/Then form`);
  const vague = criteria.filter((l) => VAGUE.test(l)).map((l) => l.match(VAGUE)[0]);
  add('no-vague-words', vague.length === 0, vague.length ? `vague: ${[...new Set(vague)].join(', ')}` : 'none');
  const scope = /^##\s*(Interfaces|Scope|Touches|Components?)/im.test(text);
  add('scope-known', scope, scope ? 'interfaces or scope section present' : 'add an Interfaces or Scope section naming what this touches');
  const openSection = (text.match(/^##\s*Open questions\s*\n([\s\S]*?)(?=^##\s|$(?![\s\S]))/im) || ['', ''])[1];
  const open = openSection.split('\n').filter((l) => /^-\s+\S/.test(l));
  add('open-questions-owned', open.every((l) => /\(default:|\(decide:|\(owner:/i.test(l)), open.length ? `${open.length} open question(s); each needs "(default: ...)" or "(owner: ...)"` : 'no open questions');

  const failed = checks.filter((c) => !c.ok);
  return { file, title, ready: failed.length === 0, checks, criteriaCount: criteria.length, blockers: failed.map((c) => `${c.id}: ${c.detail}`) };
}

module.exports = { checkReadiness };
