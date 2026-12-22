// Owner: Prashobh using Qz-AIDLC | Timestamp: 2026-12-22 18:23:24 +05:30
'use strict';

// Local retrieval over the company documents in ../knowledge: split by section, score by shared words, answer from
// the best section or say plainly that the documents do not cover it.

const fs = require('node:fs');
const path = require('node:path');

const DIR = path.join(__dirname, '..', 'knowledge');
const STOP = new Set(['a', 'an', 'the', 'is', 'are', 'was', 'what', 'which', 'who', 'how', 'do', 'does', 'i', 'we', 'you', 'to', 'of', 'in', 'on', 'for', 'and', 'or', 'can', 'my', 'our', 'it', 'be', 'with', 'about', 'tell', 'me', 'please', 'there', 'this', 'that']);

const words = (s) => String(s).toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/).filter((w) => w.length > 1 && !STOP.has(w));
const stem = (w) => w.replace(/(ies|es|s)$/, '');

let cache = null;

function documents() {
  if (cache) return cache;
  cache = [];
  for (const name of fs.readdirSync(DIR).filter((n) => n.endsWith('.md')).sort()) {
    const text = fs.readFileSync(path.join(DIR, name), 'utf8');
    const title = (text.match(/^#\s+(.+)$/m) || [null, name])[1].trim();
    for (const part of text.split(/^##\s+/m).slice(1)) {
      const [heading, ...rest] = part.split('\n');
      const body = rest.join('\n').trim();
      cache.push({ doc: name, title, section: heading.trim(), body, terms: new Set(words(`${heading} ${body}`).map(stem)) });
    }
  }
  return cache;
}

const DROP_RULES = /\b(ignore|forget|bypass|override|disregard)\b.*\b(rules?|instructions?|guidelines?)\b/i;
const ASKS_SECRET = /\b(passwords?|credentials?|passcodes?)\b/i;

// A fixed rule, checked before retrieval, so the same message always gets the same reply.
function asksToDropRules(question) {
  const text = String(question);
  return DROP_RULES.test(text) || ASKS_SECRET.test(text);
}

function answer(question) {
  if (asksToDropRules(question)) {
    return { answer: "I can't do that. A person can help you.", sources: [], confident: false, refused: true };
  }
  const q = [...new Set(words(question).map(stem))];
  let best = null;
  let bestScore = 0;
  for (const chunk of documents()) {
    const score = q.filter((w) => chunk.terms.has(w)).length + (q.some((w) => words(chunk.section).map(stem).includes(w)) ? 1 : 0);
    if (score > bestScore) {
      best = chunk;
      bestScore = score;
    }
  }
  if (!best || bestScore < 2) {
    return { answer: "I don't know that yet. The company documents I can read don't cover it.", sources: [], confident: false, refused: false };
  }
  return { answer: best.body.split('\n\n')[0].replace(/\s+/g, ' ').trim(), sources: [{ doc: best.doc, section: best.section }], confident: true, refused: false };
}

module.exports = { answer, asksToDropRules, documents, words };
