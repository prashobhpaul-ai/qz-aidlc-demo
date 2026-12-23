'use strict';

// Real token counts, the approval seal and the code impact report. Run: npm run test:harness

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const c = require('../lib/common');
const tokens = require('../lib/tokens');
const seal = require('../lib/seal');
const impact = require('../lib/impact');
const { unslash } = require('../lib/turns');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'qz-tok-'));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

const reply = (id, model, usage, extra = {}) => JSON.stringify({ type: 'assistant', timestamp: '2026-12-24T10:00:00Z', message: { id, model, usage, content: [] }, ...extra });

test('a reply written in several parts counts once, and other lines do not count', () => {
  const f = path.join(tmp, 'a.jsonl');
  fs.writeFileSync(f, [
    JSON.stringify({ type: 'user', message: { content: 'the word "usage" here' } }),
    reply('m1', 'claude-sonnet-5-6', { input_tokens: 10, cache_creation_input_tokens: 1000, cache_read_input_tokens: 0, output_tokens: 5 }),
    reply('m1', 'claude-sonnet-5-6', { input_tokens: 10, cache_creation_input_tokens: 1000, cache_read_input_tokens: 0, output_tokens: 200 }),
    reply('m2', 'claude-sonnet-5-6', { input_tokens: 20, cache_creation_input_tokens: 0, cache_read_input_tokens: 1000, output_tokens: 100 }),
    reply('m3', '<synthetic>', { input_tokens: 999, output_tokens: 999 }),
    '{"type":"assistant","message":{"usage": broken',
  ].join('\n'));
  const u = tokens.usage(f)['claude-sonnet-5-6'];
  assert.deepEqual([u.requests, u.input, u.cacheWrite, u.cacheRead, u.output], [2, 30, 1000, 1000, 300]);
  assert.equal(Number(u.cost.toFixed(6)), Number(((30 * 2 + 1000 * 2.5 + 1000 * 0.1 + 300 * 10) / 1e6).toFixed(6)));
});

test('the main chat counts only inside the story and without its sub-agents', () => {
  const f = path.join(tmp, 'b.jsonl');
  const u = { input_tokens: 1, output_tokens: 1 };
  fs.writeFileSync(f, [reply('x', 'claude-opus-5-6', u), reply('y', 'claude-opus-5-6', u, { isSidechain: true }), reply('z', 'claude-opus-5-6', u, { timestamp: '2026-12-24T09:00:00Z' })].join('\n'));
  assert.equal(tokens.usage(f, { from: Date.parse('2026-12-24T09:30:00Z'), mainOnly: true })['claude-opus-5-6'].requests, 1);
});

test('dated model ids find their price, and an unknown model costs nothing rather than a guess', () => {
  assert.equal(tokens.nameOf('claude-haiku-5-5-20261001'), 'Haiku 5.5');
  assert.equal(tokens.costOf({ input: 1e6, cacheWrite: 0, cacheRead: 0, output: 0 }, 'claude-new-9'), 0);
});

// A small repository of its own, so the seal is tested on real commits.
function repo(t) {
  const dir = fs.mkdtempSync(path.join(tmp, 'repo-'));
  const git = (...a) => { const r = require('node:child_process').spawnSync('git', ['-c', 'user.name=T', '-c', 'user.email=t@t', ...a], { cwd: dir, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); };
  const put = (f, s) => fs.writeFileSync(path.join(dir, f), s);
  git('init', '-q', '-b', 'main'); put('a.txt', 'one\n'); put('b.txt', 'two\n'); git('add', '-A'); git('commit', '-qm', 'base');
  const real = c.git;
  c.git = (args) => real(args, { cwd: dir });
  t.after(() => { c.git = real; });
  return { git, put };
}

test('the seal holds for exactly what was approved, and breaks for anything after it', (t) => {
  const { git, put } = repo(t);
  const run = { runId: `seal-${process.pid}`, baseSha: git('rev-parse', 'HEAD'), branch: 'feature/x' };
  t.after(() => fs.rmSync(c.runDir(run.runId), { recursive: true, force: true }));
  git('checkout', '-qb', 'feature/x'); put('a.txt', 'changed\n'); git('rm', '-q', 'b.txt'); put('c.txt', 'new\n'); git('add', '-A'); git('commit', '-qm', 'work');
  assert.equal(seal.make(run, 'Tester').count, 3);
  git('checkout', '-q', 'main'); git('merge', '-q', '--squash', 'feature/x'); git('commit', '-qm', 'squashed');
  assert.equal(seal.verify(run, 'HEAD').ok, true, 'a squash merge has the same contents');
  put('c.txt', 'slipped in\n'); git('commit', '-qam', 'late change');
  assert.deepEqual(seal.verify(run, 'HEAD').changed, ['c.txt']);
  git('revert', '--no-edit', 'HEAD'); put('d.txt', 'extra\n'); git('add', '-A'); git('commit', '-qm', 'extra file');
  assert.deepEqual(seal.verify(run, 'HEAD').changed, ['d.txt']);
});

test('functions are found with their callers, and words in comments and strings are not calls', () => {
  const found = impact.functions(`${c.APP}/src/desk.js`).map((f) => f.name);
  for (const n of ['createDesk', 'onLoan', 'recordReturn', 'shares', 'view']) assert.ok(found.includes(n), n);
  const f = path.join(tmp, 'x.js');
  fs.writeFileSync(f, "function one() {\n  // two()\n  return 'two()';\n}\nconst two = (a) => one(a);\n");
  const [one, two] = impact.functions(f);
  assert.ok(!/two\s*\(/.test(one.body));
  assert.ok(/one\s*\(/.test(two.body));
});

test('slash commands read as the words they stand for', () => {
  assert.equal(unslash('/qz-start recall'), 'start recall');
  assert.equal(unslash('/qz-prep'), 'prep demo');
  assert.equal(unslash('/qz-stories '), 'jira new');
  assert.equal(unslash('APPROVE G1 because the plan is complete'), 'APPROVE G1 because the plan is complete');
});
