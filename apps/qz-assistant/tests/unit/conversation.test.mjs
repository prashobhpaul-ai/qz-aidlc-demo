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

test('AC1: clear removes every message and leaves only the welcome message', () => {
  const c = createConversation();
  c.add('user', 'What are the tool tiers?');
  c.add('assistant', 'Four tiers.');
  assert.equal(c.count(), 2);
  c.clear();
  assert.equal(c.list().length, 1);
  assert.equal(c.list()[0].text, WELCOME);
  assert.equal(c.list()[0].welcome, true);
  assert.equal(c.count(), 0);
});

test('AC3: a cleared conversation counts zero exchanged messages, so the button is disabled', () => {
  const c = createConversation();
  c.add('user', 'Who approves a gate?');
  c.add('assistant', 'A person.');
  c.clear();
  assert.equal(c.count(), 0);
});
