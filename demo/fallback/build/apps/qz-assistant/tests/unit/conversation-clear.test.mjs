import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createConversation, WELCOME } from '../../public/conversation.js';

test('AC1: clearing removes every message and keeps only the welcome message', () => {
  const c = createConversation();
  c.add('user', 'What are the tool tiers?');
  c.add('assistant', 'Four tiers.');
  c.clear();
  assert.equal(c.list().length, 1);
  assert.equal(c.list()[0].text, WELCOME);
  assert.equal(c.count(), 0);
});

test('AC3: a new conversation has nothing to clear', () => {
  assert.equal(createConversation().isEmpty(), true);
});

test('AC3: after a question there is something to clear, and after clearing there is not', () => {
  const c = createConversation();
  c.add('user', 'Who approves a gate?');
  assert.equal(c.isEmpty(), false);
  c.clear();
  assert.equal(c.isEmpty(), true);
});

test('clearing twice is harmless', () => {
  const c = createConversation();
  c.clear();
  c.clear();
  assert.equal(c.list().length, 1);
});
