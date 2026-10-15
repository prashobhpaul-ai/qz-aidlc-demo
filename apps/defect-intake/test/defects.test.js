'use strict';

// QZD-101 Log and list defects (baseline).
const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startTestServer } = require('./helpers');

describe('QZD-101 defect API', () => {
  let api;
  before(async () => { api = await startTestServer(); });
  after(async () => { await api.close(); });

  test('health check responds ok', async () => {
    const res = await api.call('GET', '/api/health');
    assert.equal(res.status, 200);
  });

  test('AC-1.1 lists defects newest first', async () => {
    const res = await api.call('GET', '/api/defects');
    assert.equal(res.status, 200);
    const times = res.body.data.map((d) => d.createdAt);
    assert.deepEqual(times, [...times].sort().reverse());
  });

  test('AC-1.2 filters by status, severity and component together', async () => {
    const res = await api.call('GET', '/api/defects?status=NEW&severity=S1&component=Payments');
    assert.ok(res.body.data.length >= 1);
    assert.ok(res.body.data.every((d) => d.status === 'NEW' && d.severity === 'S1' && d.component === 'Payments'));
  });

  test('AC-1.3 rejects an unknown filter value', async () => {
    const res = await api.call('GET', '/api/defects?severity=S9');
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, 'VALIDATION_FAILED');
  });

  test('AC-1.4 logs a valid defect as NEW with a QZD id', async () => {
    const res = await api.call('POST', '/api/defects', {
      title: 'Cart badge count lags by one item', component: 'Web', severity: 'S3', reporter: 'Demo Tester', steps: 'Add two items quickly.',
    });
    assert.equal(res.status, 201);
    assert.equal(res.body.data.status, 'NEW');
    assert.match(res.body.data.id, /^QZD-\d+$/);
    assert.equal(res.body.data.createdAt, api.now.toISOString());
  });

  test('AC-1.5 rejects an invalid defect with field errors', async () => {
    const res = await api.call('POST', '/api/defects', { title: 'Bad', component: 'Fax', severity: 'S0' });
    assert.equal(res.status, 400);
    assert.ok(res.body.error.details.length >= 4);
  });

  test('AC-1.6 moves NEW -> TRIAGED', async () => {
    const res = await api.call('PATCH', '/api/defects/QZD-1002/status', { status: 'TRIAGED' });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.status, 'TRIAGED');
  });

  test('AC-1.7 blocks moves out of CLOSED', async () => {
    const res = await api.call('PATCH', '/api/defects/QZD-1008/status', { status: 'IN_PROGRESS' });
    assert.equal(res.status, 409);
  });

  test('AC-1.8 summary counts open, critical and untriaged defects', async () => {
    const res = await api.call('GET', '/api/summary');
    assert.equal(res.status, 200);
    const s = res.body.data;
    assert.ok(s.open >= s.critical && s.open >= s.untriaged);
    assert.equal(typeof s.byComponent.Payments, 'number');
  });

  test('returns 404 for an unknown defect', async () => {
    const res = await api.call('GET', '/api/defects/QZD-9999');
    assert.equal(res.status, 404);
  });

  test('serves the QualiZeal-branded web page', async () => {
    const res = await api.call('GET', '/');
    assert.equal(res.status, 200);
    assert.match(res.body, /QualiZeal/);
    assert.match(res.body, /qualizeal-logo\.png/);
  });

  test('does not serve files outside the public folder', async () => {
    const res = await api.call('GET', '/..%2Fpackage.json');
    assert.equal(res.status, 404);
  });
});
