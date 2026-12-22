'use strict';

// How a person's message is read as a decision and its reason. Run: npm run test:harness

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const c = require('../lib/common');
const d = require('../lib/decisions');
const clarify = require('../lib/clarify');
const screen = require('../lib/screen');

test('reasonIn finds the reason after an approval', () => {
  assert.equal(d.reasonIn(''), '');
  assert.equal(d.reasonIn(' . '), '');
  assert.equal(d.reasonIn(' because the plan is complete'), 'the plan is complete');
  assert.equal(d.reasonIn(', because of the lower cost'), 'the lower cost');
  assert.equal(d.reasonIn(': tests pass and\nreview is clean'), 'tests pass and review is clean');
  assert.equal(d.reasonIn(' - tests all pass'), 'tests all pass');
  assert.equal(d.reasonIn(' because'), '');
});

test('text that is not a reason is never read as an approval', () => {
  for (const t of [' if the tests pass', ' and G2', ', but change the title', ' tomorrow']) assert.equal(d.reasonIn(t), null, t);
});

test('a missing, short, conditional, asking or secret reason is refused', () => {
  assert.equal(d.problem('the plan covers every criterion', 'x'), null);
  for (const r of ['', 'ok', 'looks fine', 'if the tests pass', 'but change the title first', 'is this plan complete?', `the key is AKIA${'A'.repeat(16)}`, 'x y z '.repeat(100)]) assert.ok(d.problem(r.trim(), 'x'), r);
});

test('answers: a letter with a reason, own words with a reason, and no reason', () => {
  const run = `test-${process.pid}`;
  const ask = () => clarify.enqueue(run, 'requirements', 'qz-analyst', [{ question: 'Should the card promise a time?', options: ['No time', 'A fixed time'] }]);
  const say = (t) => clarify.answer(run, t, 'Tester');
  try {
    assert.ok(ask().ok);
    assert.ok(say('a').needsReason);
    assert.ok(say('No time at all').needsReason);
    assert.ok(clarify.open(run), 'the question stays open');
    let a = say('b because support already answers within a day').answered.answer;
    assert.deepEqual([a.key, a.text, a.reason], ['b', 'A fixed time', 'support already answers within a day']);
    ask(); a = say('(a) we cannot promise a time yet').answered.answer;
    assert.deepEqual([a.key, a.reason], ['a', 'we cannot promise a time yet']);
    ask(); a = say('Option B, because the lead asked for it').answered.answer;
    assert.deepEqual([a.key, a.reason], ['b', 'the lead asked for it']);
    ask(); a = say('A lot of teams use one day because it is realistic for them').answered.answer;
    assert.deepEqual([a.key, a.text, a.reason], [null, 'A lot of teams use one day', 'it is realistic for them']);
  } finally { fs.rmSync(c.runDir(run), { recursive: true, force: true }); }
});

test('a reason is safe to post on GitHub', () => {
  assert.equal(d.md('see <img src=x> | ask @team\nnow'), 'see &lt;img src=x> \\| ask @<!-- -->team now');
});

test('the buttons carry a reason the harness accepts and the screening lets through', () => {
  const dir = path.join(c.ROOT, '.kiro', 'hooks');
  const prompts = fs.readdirSync(dir).filter((f) => /^qz-(08|09|10)-.*\.kiro\.hook$/.test(f)).map((f) => c.readJson(path.join(dir, f)).then.prompt);
  assert.equal(prompts.length, 3);
  for (const p of prompts) {
    assert.equal(d.problem(d.reasonIn(p.replace(/^(approve g[12]|a)/i, '')), 'x'), null, p);
    assert.equal(screen.scan(p, 'chat').length, 0, p);
  }
});
