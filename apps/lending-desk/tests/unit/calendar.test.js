// Owner: Prashobh using Qz-AIDLC | Timestamp: 2026-12-24 01:31:33 +05:30
'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { isBusinessDay, addBusinessDays } = require('../../src/calendar');

test('weekends and market holidays are not business days', () => {
  assert.equal(isBusinessDay('2026-12-31'), true);
  assert.equal(isBusinessDay('2027-01-01'), false);
  assert.equal(isBusinessDay('2027-01-02'), false);
  assert.equal(isBusinessDay('2027-01-03'), false);
});

test('counting business days steps over a holiday and the weekend after it', () => {
  assert.equal(addBusinessDays('2026-12-30', 1), '2026-12-31');
  assert.equal(addBusinessDays('2026-12-31', 1), '2027-01-04');
  assert.equal(addBusinessDays('2026-12-31', 2), '2027-01-05');
});
