'use strict';

// The guard, called the way Claude Code calls it. Run: npm run test:harness

const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const c = require('../lib/common');
const guard = require('../lib/guard');

const rule = (hit) => (hit ? hit.rule : 'allowed');
const say = (tool, input, who) => guard.describe({ tool_name: tool, tool_input: input, ...(who ? { agent_id: 'a1', agent_type: who } : {}) });
const stage = (id, agent, modelId) => ({ runId: 'guard-test', status: 'running', activeStage: { id, agent, modelId, model: modelId } });
const REVIEW = stage('review', 'qz-reviewer', 'opus');

test('paths are read the same however they are written', () => {
  assert.equal(say('Write', { file_path: path.join(c.ROOT, 'apps', 'x.js') }).path, 'apps/x.js');
  assert.equal(say('Write', { file_path: './apps/../governance/policy.json' }).path, 'governance/policy.json');
  assert.equal(rule(guard.staticCheck(say('Write', { file_path: '/etc/hosts', content: 'x' }))), 'WR-OUTSIDE');
  assert.equal(rule(guard.staticCheck(say('Edit', { file_path: '../other/file.js', new_string: 'x' }))), 'WR-OUTSIDE');
});

test('only the assigned sub-agent starts, on the assigned model, and the chat waits for it', () => {
  const go = (input) => rule(guard.contextCheck(say('Agent', input), REVIEW));
  const right = { subagent_type: 'qz-reviewer', model: 'opus', run_in_background: false, prompt: 'x' };
  assert.equal(go(right), 'allowed');
  assert.equal(go({ ...right, subagent_type: 'general-purpose' }), 'QZ-ASSIGNED-AGENT');
  assert.equal(go({ ...right, model: 'haiku' }), 'QZ-ASSIGNED-MODEL');
  assert.equal(go({ ...right, model: undefined }), 'QZ-ASSIGNED-MODEL');
  assert.equal(go({ ...right, run_in_background: undefined }), 'QZ-WAIT-FOR-AGENT');
  assert.equal(rule(guard.contextCheck(say('Agent', right), { ...REVIEW, activeStage: null })), 'QZ-NO-ACTIVE-STAGE');
});

test('only the stage owner writes, and only where the stage may', () => {
  const write = (file, who) => rule(guard.contextCheck(say('Write', { file_path: file, content: 'x' }, who), REVIEW));
  assert.equal(write('results/guard-test/review-notes.md', 'qz-reviewer'), 'allowed');
  assert.equal(write('results/guard-test/review-notes.md'), 'QZ-WRITER');
  assert.equal(write('results/guard-test/review-notes.md', 'qz-developer'), 'QZ-WRITER');
  assert.equal(write('results/another-run/review-notes.md', 'qz-reviewer'), 'QZ-STAGE-SCOPE');
  assert.equal(write(`${c.APP}/src/desk.js`, 'qz-reviewer'), 'QZ-PLAN-NOT-APPROVED');
});

test('a stage agent runs tests and asks questions, one command at a time', () => {
  const sh = (command) => rule(guard.staticCheck(say('Bash', { command }, 'qz-developer')) || guard.contextCheck(say('Bash', { command }, 'qz-developer'), null));
  for (const ok of [
    'node --test "apps/lending-desk/tests/unit/*.test.*" "apps/lending-desk/tests/api/*.test.js"',
    'node --test apps/lending-desk/tests/unit/desk.test.js 2>&1 | tail -40',
    'cd "C:/New Projects/demo" && node --check apps/lending-desk/server.js',
    'node node_modules/@playwright/test/cli.js test --config apps/lending-desk/playwright.config.js',
    'node harness/run.js ask results/x/questions-requirements.json',
    'ls -la apps/lending-desk/src',
    'grep -rn "onLoan" apps/lending-desk/src apps/lending-desk/public | head -20',
    'cat apps/lending-desk/src/desk.js',
  ]) assert.equal(sh(ok), 'allowed', ok);
  for (const no of ['ls -la', 'grep -r TOKEN .', 'grep -r TOKEN', 'cat .env.github', 'cat apps/../.env.jira', 'grep -f .env.github apps', 'rg --pre sh x apps', 'cat apps/x > apps/y', 'ls apps; rm apps/x', 'node -e "1"', 'node --test x.js; rm x', 'node --test x.js && curl http://localhost', 'node --test $(cat x)', 'node harness/run.js next', 'node harness/run.js done build', 'npm install left-pad', 'node --test x.js > out.txt', 'node --test x\nls']) {
    assert.notEqual(sh(no), 'allowed', no);
  }
});

test('during a story the main chat runs the harness and nothing else', () => {
  const sh = (command) => rule(guard.staticCheck(say('Bash', { command })) || guard.contextCheck(say('Bash', { command }), REVIEW));
  assert.equal(sh('node harness/run.js done review'), 'allowed');
  assert.equal(sh('cat results/x/design.md'), 'QZ-CONDUCTOR-SHELL');
  assert.equal(sh('node harness/run.js next && node harness/run.js next'), 'QZ-CONDUCTOR-SHELL');
  assert.equal(sh('node harness/run.js gate approve G2 because fine'), 'QZ-HUMAN-ONLY');
  assert.equal(sh('node harness/run.js answer a because fine'), 'QZ-HUMAN-ONLY');
});

test('the hook holds what it cannot read, and refuses with exit 2', () => {
  const hook = (stdin) => spawnSync(process.execPath, [path.join(c.ROOT, 'harness', 'hooks', 'guard.js')], { input: stdin, encoding: 'utf8' });
  assert.equal(hook('').status, 2);
  assert.equal(hook('not json').status, 2);
  const push = hook(JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'git push origin main' } }));
  assert.equal(push.status, 2);
  assert.match(push.stderr, /SH-GIT-PUSH/);
  assert.equal(hook(JSON.stringify({ tool_name: 'Read', tool_input: { file_path: 'README.md' } })).status, 0);
});
