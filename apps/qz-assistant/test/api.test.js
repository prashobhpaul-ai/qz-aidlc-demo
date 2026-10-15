'use strict';

// WI-201: HTTP API and page.
const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { startTestServer } = require('./helpers');

describe('assistant API', () => {
  let api;
  before(async () => { api = await startTestServer(); });
  after(async () => { await api.close(); });

  test('health reports the loaded sections', async () => {
    const r = await api.call('GET', '/api/health');
    assert.equal(r.status, 200);
    assert.ok(r.body.sections > 0);
  });

  test('AC1 POST /api/chat answers with text, title and sources', async () => {
    const r = await api.call('POST', '/api/chat', { question: 'What is the harness?' });
    assert.equal(r.status, 200);
    assert.equal(r.body.data.answered, true);
    assert.equal(r.body.data.title, 'What is the harness');
    assert.ok(r.body.data.sources.length > 0);
    assert.equal(r.body.data.at, api.now.toISOString());
  });

  test('AC2 unknown topic returns answered=false and no sources', async () => {
    const r = await api.call('POST', '/api/chat', { question: 'best pizza in Hyderabad' });
    assert.equal(r.status, 200);
    assert.equal(r.body.data.answered, false);
    assert.deepEqual(r.body.data.sources, []);
  });

  for (const [label, q] of [['too short', 'a'], ['too long', 'y'.repeat(501)], ['missing', undefined]]) {
    test(`AC3 rejects a ${label} question with VALIDATION_FAILED`, async () => {
      const r = await api.call('POST', '/api/chat', { question: q });
      assert.equal(r.status, 400);
      assert.equal(r.body.error.code, 'VALIDATION_FAILED');
    });
  }

  test('AC7 GET /api/transcript returns the recent turns with voice flag', async () => {
    await api.call('POST', '/api/chat', { question: 'what are approval gates', viaVoice: true });
    const r = await api.call('GET', '/api/transcript');
    assert.equal(r.status, 200);
    const last = r.body.data[r.body.data.length - 1];
    assert.equal(last.question, 'what are approval gates');
    assert.equal(last.viaVoice, true);
    assert.equal(last.answered, true);
    assert.equal(typeof last.at, 'string');
  });

  test('AC7 transcript is capped at 50 turns', async () => {
    for (let i = 0; i < 55; i++) await api.call('POST', '/api/chat', { question: `harness question ${i}` });
    const r = await api.call('GET', '/api/transcript');
    assert.equal(r.body.data.length, 50);
  });

  test('serves the QualiZeal-branded page with the voice controls', async () => {
    const r = await api.call('GET', '/');
    assert.equal(r.status, 200);
    assert.match(r.body, /qualizeal-logo\.png/);
    assert.match(r.body, /id="mic"/);
    assert.match(r.body, /id="speak"/);
    assert.match(r.body, /id="stop"/);
  });

  test('AC4 the UI speaks replies through speechSynthesis and Stop cancels it', () => {
    const ui = fs.readFileSync(path.join(__dirname, '..', 'public', 'app.js'), 'utf8');
    assert.match(ui, /new SpeechSynthesisUtterance\(text\)/);
    assert.match(ui, /synth\.speak\(u\)/);
    assert.match(ui, /#stop'\)\.addEventListener\('click', \(\) => \{ if \(synth\) synth\.cancel\(\)/);
  });

  test('AC5 the UI submits recognised speech as the question with viaVoice', () => {
    const ui = fs.readFileSync(path.join(__dirname, '..', 'public', 'app.js'), 'utf8');
    assert.match(ui, /isFinal\) ask\(text, true\)/);
  });

  test('AC6 the UI disables the microphone when recognition is unavailable', () => {
    const ui = fs.readFileSync(path.join(__dirname, '..', 'public', 'app.js'), 'utf8');
    assert.match(ui, /if \(!Recognition\) \{\s*mic\.disabled = true;\s*mic\.title = /);
  });

  test('AC8 every acceptance criterion in the work item has a test named after it', () => {
    const wi = fs.readFileSync(path.join(__dirname, '..', '..', '..', 'work-items', 'WI-201-company-assistant.md'), 'utf8');
    const ids = [...new Set(wi.match(/\bAC\d+\b/g))];
    const tests = fs.readdirSync(__dirname).filter((f) => f.endsWith('.test.js')).map((f) => fs.readFileSync(path.join(__dirname, f), 'utf8')).join('\n');
    const missing = ids.filter((id) => !new RegExp(`test\\(['\`]${id}\\b`).test(tests));
    assert.deepEqual(missing, []);
  });
});
