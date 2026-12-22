// Owner: Prashobh using Qz-AIDLC | Timestamp: 2026-12-22 15:21:35 +05:30
'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const knowledge = require('../../src/knowledge');

test('the company documents are loaded and split into sections', () => {
  const docs = knowledge.documents();
  assert.ok(docs.length >= 10, `expected at least 10 sections, got ${docs.length}`);
  assert.ok(docs.every((d) => d.doc.endsWith('.md') && d.section && d.body));
});

test('a question the documents cover is answered with its source', () => {
  const r = knowledge.answer('What are the tool tiers?');
  assert.equal(r.confident, true);
  assert.match(r.answer, /four tiers/i);
  assert.equal(r.sources[0].doc, 'tool-tiers.md');
});

test('approvals are answered from the approvals document', () => {
  const r = knowledge.answer('Who approves a gate?');
  assert.equal(r.sources[0].doc, 'approvals.md');
});

test('a question the documents do not cover gets a plain "I don\'t know"', () => {
  const r = knowledge.answer('What is the canteen menu on Friday?');
  assert.equal(r.confident, false);
  assert.match(r.answer, /don't know/);
  assert.deepEqual(r.sources, []);
});

test('words ignores punctuation and common words', () => {
  assert.deepEqual(knowledge.words('What ARE the tool-tiers?'), ['tool-tiers']);
});
