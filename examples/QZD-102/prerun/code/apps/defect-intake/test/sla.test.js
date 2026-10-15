'use strict';

// QZD-102 Flag defects that breach their response SLA.
const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { slaFor, withSla, RESPONSE_SLA_HOURS } = require('../src/defects/sla');
const { startTestServer } = require('./helpers');

const NOW = new Date('2026-10-16T12:00:00.000Z');
const hoursAgo = (h) => new Date(NOW.getTime() - h * 36e5).toISOString();
const defect = (id, severity, status, ageHours) => ({ id, title: `Defect ${id}`, component: 'Web', severity, status, reporter: 'T', createdAt: hoursAgo(ageHours) });

describe('QZD-102 SLA rules (unit)', () => {
  test('AC-1 a NEW defect older than its severity SLA is breached', () => {
    for (const [sev, hours] of Object.entries(RESPONSE_SLA_HOURS)) {
      assert.equal(slaFor(defect('A', sev, 'NEW', hours + 0.5), NOW).breached, true, `${sev} past SLA`);
      assert.equal(slaFor(defect('B', sev, 'NEW', hours - 0.5), NOW).breached, false, `${sev} within SLA`);
    }
    assert.deepEqual(RESPONSE_SLA_HOURS, { S1: 4, S2: 24, S3: 72, S4: 168 });
  });

  test('AC-1 reports hours overdue to one decimal', () => {
    assert.equal(slaFor(defect('A', 'S1', 'NEW', 6.25), NOW).hoursOverdue, 2.3);
  });

  test('AC-2 a defect that has left NEW is never breached, whatever its age', () => {
    for (const status of ['TRIAGED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED', 'REJECTED']) {
      const s = slaFor(defect('A', 'S1', status, 500), NOW);
      assert.equal(s.breached, false, status);
      assert.equal(s.applies, false, status);
    }
  });

  test('AC-6 a defect due within the next hour is flagged due soon', () => {
    assert.equal(slaFor(defect('A', 'S1', 'NEW', 3.5), NOW).dueSoon, true);
    assert.equal(slaFor(defect('B', 'S1', 'NEW', 2.5), NOW).dueSoon, false);
    assert.equal(slaFor(defect('C', 'S1', 'NEW', 5), NOW).dueSoon, false, 'breached is not due soon');
  });

  test('AC-4 breached=true keeps only breached defects, most overdue first', () => {
    const rows = withSla([defect('A', 'S1', 'NEW', 5), defect('B', 'S3', 'NEW', 80), defect('C', 'S2', 'TRIAGED', 99), defect('D', 'S4', 'NEW', 1)], { now: NOW, breached: true });
    assert.deepEqual(rows.map((d) => d.id), ['B', 'A']);
  });
});

describe('QZD-102 SLA through the API', () => {
  let api;
  before(async () => { api = await startTestServer({ now: NOW }); });
  after(async () => { await api.close(); });

  test('AC-4 GET /api/defects?breached=true returns breached defects, most overdue first', async () => {
    const res = await api.call('GET', '/api/defects?breached=true');
    assert.equal(res.status, 200);
    // Seed: QZD-1009 S3 80h (8h over), QZD-1002 S2 30h (6h over), QZD-1001 S1 6h (2h over).
    assert.deepEqual(res.body.data.map((d) => d.id), ['QZD-1009', 'QZD-1002', 'QZD-1001']);
  });

  test('AC-2 the triaged S2 defect aged 40h is not in the breached list', async () => {
    const res = await api.call('GET', '/api/defects?breached=true');
    assert.equal(res.body.data.some((d) => d.id === 'QZD-1003'), false);
  });

  for (const bad of ['yes', '1', 'TRUE', '']) {
    test(`AC-5 rejects breached=${JSON.stringify(bad)}`, async () => {
      const res = await api.call('GET', `/api/defects?breached=${encodeURIComponent(bad)}`);
      assert.equal(res.status, 400);
      assert.equal(res.body.error.code, 'VALIDATION_FAILED');
    });
  }

  test('AC-6 the list marks the S1 defect logged 3.5h ago as due soon', async () => {
    const res = await api.call('GET', '/api/defects');
    assert.equal(res.body.data.find((d) => d.id === 'QZD-1010').sla.dueSoon, true);
  });

  test('AC-3 the list UI renders a text and icon badge with hours overdue, not colour alone', () => {
    const ui = fs.readFileSync(path.join(__dirname, '..', 'public', 'app.js'), 'utf8');
    assert.match(ui, /SLA breached · \$\{d\.sla\.hoursOverdue\}h over/);
    assert.match(ui, /⚠/);
    assert.match(ui, /Due soon/);
  });

  test('existing filters still work with the SLA view', async () => {
    const res = await api.call('GET', '/api/defects?severity=S1&breached=true');
    assert.deepEqual(res.body.data.map((d) => d.id), ['QZD-1001']);
  });
});
