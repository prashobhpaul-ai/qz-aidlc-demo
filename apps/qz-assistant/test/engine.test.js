'use strict';

// WI-201: answer engine (unit).
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadKnowledge, splitSections } = require('../src/chat/knowledge');
const { createEngine, tokenize } = require('../src/chat/engine');

const engine = createEngine(loadKnowledge(path.join(__dirname, '..', 'knowledge')));

describe('knowledge loading', () => {
  test('splits markdown into titled sections with sources', () => {
    const s = splitSections('# A\n\n## B\ntext b\n\n## C\ntext c\n', 'x.md');
    assert.deepEqual(s.map((x) => [x.title, x.body, x.source]), [['B', 'text b', 'x.md'], ['C', 'text c', 'x.md']]);
  });
  test('loads every knowledge file', () => {
    assert.ok(engine.size >= 15, `expected at least 15 sections, got ${engine.size}`);
  });
});

describe('answer engine', () => {
  test('tokenizer drops stop words and stems plurals', () => {
    assert.deepEqual(tokenize('What are the tool tiers?'), ['tool', 'tier']);
  });

  test('AC1 answers a covered question with the best section and sources', () => {
    const r = engine.answer('What are the tool tiers?');
    assert.equal(r.answered, true);
    assert.equal(r.title, 'Tool tiers');
    assert.match(r.text, /Tier 0 is read only/);
    assert.ok(r.sources.length >= 1 && r.sources[0].title === 'Tool tiers');
  });

  test('AC1 finds the right section for several phrasings', () => {
    assert.equal(engine.answer('who approves a gate').title, 'Approval gates');
    assert.equal(engine.answer('how do you keep credits low').title, 'How credits are kept low');
    assert.equal(engine.answer('separation of duties').title, 'Separation of duties');
    assert.equal(engine.answer('trace id').title, 'Trace id');
  });

  test('AC2 says so when the knowledge does not cover the question', () => {
    const r = engine.answer('What is the canteen menu on Friday?');
    assert.equal(r.answered, false);
    assert.deepEqual(r.sources, []);
    assert.match(r.text, /don't have that/);
  });

  test('AC3 rejects questions that are too short or too long', () => {
    assert.throws(() => engine.answer('a'), /at least 2/);
    assert.throws(() => engine.answer('x'.repeat(501)), /500/);
  });

  test('is deterministic: same question, same answer', () => {
    assert.deepEqual(engine.answer('what is the harness'), engine.answer('what is the harness'));
  });
});
