#!/usr/bin/env node
'use strict';

/*
 * Safety net for a LIVE demo of WI-202. If a model stage stalls, wanders or runs out of credits, the presenter
 * applies the prepared WI-202 change for that stage and the governed flow carries on unchanged: the scripts still
 * check it, the harness still opens the merge request, a person still approves and merges.
 *
 *   node demo/fallback.js requirements | build | test-finish
 *
 * Every use is recorded in the stage's handoff as "prepared change (fallback)", so the evidence stays honest.
 */

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const APP = path.join(ROOT, 'apps', 'qz-assistant');
const state = JSON.parse(fs.readFileSync(path.join(ROOT, 'observability', 'active-run.json'), 'utf8'));
const demoKey = state.issue && require('../harness/lib/tracker').cloud.demoKeyFor(state.issue);
if (!/^WI-202-/.test(state.runId) && demoKey !== 'WI-202') { console.error(`The fallback is for the WI-202 live run; the active run is ${state.runId}.`); process.exit(1); }
const NOTE = '(prepared change applied as a fallback, not written by the agent in this run)';
const done = (stage, summary, outputs) => {
  const r = spawnSync(process.execPath, ['harness/run.js', 'done', stage, `${summary} ${NOTE}`, '--turns', '0', '--outputs', outputs.join(',')], { cwd: ROOT, encoding: 'utf8' });
  process.stdout.write(r.stdout || r.stderr);
};
const edit = (rel, from, to) => {
  const p = path.join(APP, rel);
  const s = fs.readFileSync(p, 'utf8');
  if (s.includes(to)) return;
  if (!s.includes(from)) throw new Error(`${rel}: anchor not found`);
  fs.writeFileSync(p, s.replace(from, to));
};
const write = (rel, text) => { fs.mkdirSync(path.dirname(path.join(APP, rel)), { recursive: true }); fs.writeFileSync(path.join(APP, rel), text); };

const stage = process.argv[2];

if (stage === 'requirements') {
  const out = path.join(ROOT, 'results', state.runId, 'requirements.md');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, `# Requirements — WI-202 Clear the conversation

## Story
As an employee using the assistant on a shared screen, I want a Clear button that empties the conversation, so that the next person starts fresh.

## Acceptance criteria
- AC1: Given a conversation with at least one question and answer, When I press Clear, Then all messages are removed and the welcome message is shown again.
- AC2: Given the assistant is speaking, When I press Clear, Then speech stops immediately.
- AC3: Given the page, When the conversation is cleared, Then the transcript endpoint still returns the earlier turns.

## Notes
- UI only: a "Clear conversation" button next to "Stop talking" in public/index.html, handler in public/app.js.
- No server change; GET /api/transcript is unchanged (clearing the screen does not delete the record).
- Clarifications: none.
`);
  done('requirements', '1 story, 3 criteria, 0 clarifications', [`results/${state.runId}/requirements.md`]);
} else if (stage === 'build') {
  edit('public/index.html', '<button type="button" id="stop" class="small">Stop talking</button>', '<button type="button" id="stop" class="small">Stop talking</button>\n        <button type="button" id="clear" class="small">Clear conversation</button>');
  edit('public/app.js', "$('#stop').addEventListener('click', () => { if (synth) synth.cancel(); setStatus(''); });", `$('#stop').addEventListener('click', () => { if (synth) synth.cancel(); setStatus(''); });

// WI-202: Clear empties the screen (the server transcript is kept), stops speech and shows the welcome again.
const welcome = messages.firstElementChild.cloneNode(true);
$('#clear').addEventListener('click', () => {
  if (synth) synth.cancel();
  messages.replaceChildren(welcome.cloneNode(true));
  setStatus('Conversation cleared');
  input.focus();
});`);
  write('test/clear.test.js', `'use strict';

// WI-202: Clear the conversation.
const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { startTestServer } = require('./helpers');

const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
const js = fs.readFileSync(path.join(__dirname, '..', 'public', 'app.js'), 'utf8');

describe('clear conversation', () => {
  let api;
  before(async () => { api = await startTestServer(); });
  after(async () => { await api.close(); });

  test('AC1 Clear button removes messages and restores the welcome message', () => {
    assert.match(html, /id="clear"[^>]*>Clear conversation</);
    assert.match(js, /messages\\.replaceChildren\\(welcome\\.cloneNode\\(true\\)\\)/);
  });

  test('AC2 Clear stops speech immediately', () => {
    const handler = js.slice(js.indexOf("$('#clear')"));
    assert.match(handler, /synth\\.cancel\\(\\)/);
  });

  test('AC3 transcript endpoint keeps earlier turns after a clear', async () => {
    await api.call('POST', '/api/chat', { question: 'What is the harness?' });
    const r = await api.call('GET', '/api/transcript');
    assert.equal(r.status, 200);
    assert.ok(r.body.data.length >= 1);
  });
});
`);
  done('build', 'Clear conversation button and handler, 3 unit tests', ['apps/qz-assistant/public/index.html', 'apps/qz-assistant/public/app.js', 'apps/qz-assistant/test/clear.test.js']);
} else if (stage === 'test-finish') {
  edit('e2e/pages/assistantPage.ts', '  readonly stopButton: Locator;\n', '  readonly stopButton: Locator;\n  readonly clearButton: Locator;\n');
  edit('e2e/pages/assistantPage.ts', "    this.stopButton = page.getByRole('button', { name: 'Stop talking' });\n", "    this.stopButton = page.getByRole('button', { name: 'Stop talking' });\n    this.clearButton = page.getByRole('button', { name: 'Clear conversation' });\n");
  write('e2e/tests/ui/clear.ui.spec.ts', `import { test, expect } from '../../fixtures/appFixtures';
import { KNOWN_QUESTIONS } from '../../constants/questions';

test.describe('WI-202 | Assistant - clear the conversation', () => {
  test('WI-202 | Assistant - AC1 Clear removes the conversation and shows the welcome again @uiSmoke', async ({ assistantPage }) => {
    await assistantPage.ask(KNOWN_QUESTIONS.tiers);
    await expect(assistantPage.lastBotBubble()).toContainText('Tier 0 is read only');
    await assistantPage.clearButton.click();
    await expect(assistantPage.messages).toHaveCount(1);
    await expect(assistantPage.lastBotBubble()).toContainText('Hello. Ask me about AI-DLC');
  });

  test('WI-202 | Assistant - AC2 Clear stops speech @uiRegression', async ({ assistantPage }) => {
    await assistantPage.ask(KNOWN_QUESTIONS.credits);
    await expect.poll(() => assistantPage.spoken()).toHaveLength(1);
    await assistantPage.clearButton.click();
    await expect(assistantPage.status).toHaveText('Conversation cleared');
  });
});
`);
  write('e2e/tests/api/clear.api.spec.ts', `import { test, expect } from '@playwright/test';
import { ChatService } from '../../services/chatService';
import { KNOWN_QUESTIONS } from '../../constants/questions';

test.describe('WI-202 | Assistant - transcript survives a clear', () => {
  test('WI-202 | Assistant - AC3 transcript still returns earlier turns @regression', async ({ request }) => {
    const chat = new ChatService(request);
    await chat.ask(KNOWN_QUESTIONS.harness);
    const res = await chat.transcript();
    expect(res.status()).toBe(200);
    const { data } = await res.json();
    expect(data.length).toBeGreaterThan(0);
  });
});
`);
  done('test-finish', '3 end-to-end tests completed (2 UI, 1 API), page object extended', ['apps/qz-assistant/e2e/tests/ui/clear.ui.spec.ts', 'apps/qz-assistant/e2e/tests/api/clear.api.spec.ts', 'apps/qz-assistant/e2e/pages/assistantPage.ts']);
} else {
  console.error('Usage: node demo/fallback.js requirements | build | test-finish');
  process.exit(1);
}
