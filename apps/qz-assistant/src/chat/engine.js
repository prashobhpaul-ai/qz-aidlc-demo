'use strict';

// Answer engine: retrieval over the knowledge sections with a small BM25-style scorer.
// Deterministic and local. A model-backed engine can sit behind the same answer() signature.

const STOP = new Set('a an the of to in on for and or is are was were be been it this that with as by at from do does did has have how what which who why when can i you we our your me my about tell us please'.split(' '));
const MIN_SCORE = 1.2;

const tokenize = (text) => (text.toLowerCase().match(/[a-z0-9][a-z0-9-]*/g) || []).filter((w) => !STOP.has(w)).map(stem);
// Crude but predictable stemming: strip common suffixes, then cap long words so approve/approval/approver meet.
function stem(w) { const base = w.length > 4 ? w.replace(/(ings?|ed|es|s)$/, '') : w; return base.length > 6 ? base.slice(0, 6) : base; }

class ValidationError extends Error {
  constructor(message, details) { super(message); this.code = 'VALIDATION_FAILED'; this.status = 400; this.details = details; }
}

function createEngine(sections) {
  const docs = sections.map((s) => ({ ...s, terms: tokenize(`${s.title} ${s.title} ${s.body}`) }));
  const N = docs.length || 1;
  const avgLen = docs.reduce((a, d) => a + d.terms.length, 0) / N || 1;
  const df = new Map();
  for (const d of docs) for (const t of new Set(d.terms)) df.set(t, (df.get(t) || 0) + 1);
  const idf = (t) => Math.log(1 + (N - (df.get(t) || 0) + 0.5) / ((df.get(t) || 0) + 0.5));

  function score(d, q) {
    const k1 = 1.4, b = 0.75;
    let s = 0;
    for (const t of q) {
      const tf = d.terms.filter((x) => x === t).length;
      if (!tf) continue;
      s += idf(t) * ((tf * (k1 + 1)) / (tf + k1 * (1 - b + (b * d.terms.length) / avgLen)));
    }
    return s;
  }

  return {
    size: docs.length,
    answer(question) {
      if (typeof question !== 'string' || question.trim().length < 2) throw new ValidationError('Ask a question of at least 2 characters');
      if (question.length > 500) throw new ValidationError('Questions are limited to 500 characters');
      const q = [...new Set(tokenize(question))];
      // A section must match at least half of the question's terms; one shared word is not an answer.
      const matched = (d) => q.filter((t) => d.terms.includes(t)).length;
      const ranked = docs.map((d) => ({ d, s: score(d, q), m: matched(d) })).filter((x) => x.s > 0 && x.m * 2 >= q.length).sort((a, b) => b.s - a.s || a.d.id.localeCompare(b.d.id));
      if (!q.length || !ranked.length || ranked[0].s < MIN_SCORE) {
        return { answered: false, text: "I don't have that in my knowledge yet. Ask about the AI-DLC method, the harness, the gates, or the demo app.", sources: [], confidence: 0 };
      }
      const best = ranked[0].d;
      const sentences = best.body.replace(/\n+/g, ' ').split(/(?<=[.!?])\s+/).slice(0, 3).join(' ');
      return {
        answered: true,
        text: sentences,
        title: best.title,
        sources: ranked.slice(0, 3).map((x) => ({ id: x.d.id, title: x.d.title, file: x.d.source, score: Math.round(x.s * 100) / 100 })),
        confidence: Math.min(1, Math.round((ranked[0].s / (ranked[0].s + 2)) * 100) / 100),
      };
    },
  };
}

module.exports = { createEngine, tokenize, ValidationError, MIN_SCORE };
