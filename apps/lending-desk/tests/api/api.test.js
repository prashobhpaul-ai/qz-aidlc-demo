// Owner: Prashobh using Qz-AIDLC | Timestamp: 2026-12-24 01:31:33 +05:30
'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { createServer } = require('../../server');

let server;
let base;
test.before(async () => {
  server = createServer();
  await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => server.close());

const get = (path, tab = 'a') => fetch(base + path, { headers: { 'X-Desk-Tab': tab } });
const post = (path, body, tab = 'a') => fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Desk-Tab': tab }, body: typeof body === 'string' ? body : JSON.stringify(body) });

test('lists the loans with a summary and the desk time', async () => {
  const data = await (await get('/api/loans')).json();
  assert.equal(data.loans.length, 6);
  assert.equal(data.summary.openLoans, 6);
  assert.equal(data.at, '2026-12-31T10:30');
});

test('a return is created once and seen only by its own tab', async () => {
  const res = await post('/api/loans/L-1042/returns', { quantity: 20000 }, 'b');
  assert.equal(res.status, 201);
  assert.equal((await res.json()).loan.onLoan, 30000);
  const other = await (await get('/api/loans?q=L-1042', 'c')).json();
  assert.equal(other.loans[0].onLoan, 50000);
});

test('a rule that says no answers 422 with a message for the person', async () => {
  const res = await post('/api/loans/L-1042/returns', { quantity: 60000 }, 'd');
  assert.equal(res.status, 422);
  assert.equal((await res.json()).error, 'Only 50,000 shares are on loan.');
});

test('broken JSON, an unknown loan and an unknown path are refused without a stack trace', async () => {
  assert.equal((await post('/api/loans/L-1042/returns', '{oops')).status, 422);
  assert.equal((await post('/api/loans/L-9999/returns', { quantity: 1 })).status, 422);
  assert.equal((await get('/api/nothing')).status, 404);
  assert.equal((await get('/../server.js')).status, 404);
});

test('the page and its files are served', async () => {
  for (const path of ['/', '/app.js', '/styles.css', '/api/health']) assert.equal((await get(path)).status, 200, path);
});
