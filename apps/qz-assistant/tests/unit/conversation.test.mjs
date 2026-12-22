// Owner: Prashobh using Qz-AIDLC | Timestamp: 2026-12-22 15:21:35 +05:30
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createConversation, WELCOME } from '../../public/conversation.js';

test('a new conversation shows only the welcome message', () => {
  const c = createConversation();
  assert.equal(c.list().length, 1);
  assert.equal(c.list()[0].text, WELCOME);
  assert.equal(c.count(), 0);
});

test('questions and answers are added in order and counted', () => {
  const c = createConversation();
  c.add('user', 'What are the tool tiers?');
  c.add('assistant', 'Four tiers.', [{ doc: 'tool-tiers.md', section: 'What are the tool tiers' }]);
  assert.deepEqual(c.list().map((m) => m.role), ['assistant', 'user', 'assistant']);
  assert.equal(c.count(), 2);
  assert.equal(c.list()[2].sources[0].doc, 'tool-tiers.md');
});

test('an unknown role is refused', () => {
  const c = createConversation();
  assert.throws(() => c.add('system', 'x'), /unknown role/);
});

test('list returns a copy, so callers cannot change the conversation', () => {
  const c = createConversation();
  c.list().push({ role: 'user', text: 'sneaky' });
  assert.equal(c.list().length, 1);
});

test('AC1: clear removes all messages and leaves only the welcome message', () => {
  const c = createConversation();
  c.add('user', 'What are the tool tiers?');
  c.add('assistant', 'Four tiers.', [{ doc: 'tool-tiers.md', section: 'What are the tool tiers' }]);
  c.clear();
  assert.equal(c.list().length, 1);
  assert.equal(c.list()[0].text, WELCOME);
  assert.equal(c.list()[0].welcome, true);
});

test('AC3: a new conversation has nothing to clear (count is zero)', () => {
  const c = createConversation();
  assert.equal(c.count(), 0);
});

test('AC3: once a question is asked there is something to clear (count is positive)', () => {
  const c = createConversation();
  c.add('user', 'Who approves a gate?');
  assert.ok(c.count() > 0);
});

test('AC1: after clearing, the conversation can be used again and count resets to zero', () => {
  const c = createConversation();
  c.add('user', 'first');
  c.add('assistant', 'answer');
  c.clear();
  assert.equal(c.count(), 0);
  c.add('user', 'second');
  assert.equal(c.count(), 1);
});
