// Owner: Prashobh using Qz-AIDLC | Timestamp: 2026-12-24 01:31:33 +05:30
'use strict';

const test = require('node:test');
const assert = require('node:assert');
const rules = require('../../src/desk');

const AT = '2026-12-31T10:30';

test('a part return lowers what is on loan and is written to the activity', () => {
  const desk = rules.createDesk();
  const loan = rules.recordReturn(desk, 'L-1042', 20000, AT);
  assert.equal(rules.onLoan(loan), 30000);
  assert.deepEqual(desk.activity[0], { loan: 'L-1042', at: AT, text: '20,000 shares returned by Northgate Securities' });
});

test('a full return closes the loan and takes it out of the summary', () => {
  const desk = rules.createDesk();
  const before = rules.summary(desk);
  rules.recordReturn(desk, 'L-1051', 7500, AT);
  assert.equal(rules.listLoans(desk, 'L-1051')[0].status, 'Returned');
  assert.equal(rules.summary(desk).openLoans, before.openLoans - 1);
});

test('returning more than is on loan is refused and changes nothing', () => {
  const desk = rules.createDesk();
  assert.throws(() => rules.recordReturn(desk, 'L-1042', 50001, AT), { message: 'Only 50,000 shares are on loan.' });
  assert.equal(rules.onLoan(rules.findLoan(desk, 'L-1042')), 50000);
  assert.equal(desk.activity.length, 0);
});

test('only a whole number of shares is accepted', () => {
  for (const bad of [0, -5, 1.5, NaN, '100', undefined]) {
    assert.throws(() => rules.recordReturn(rules.createDesk(), 'L-1042', bad, AT), /whole number/);
  }
});

test('search looks at the loan, the security and both parties', () => {
  const desk = rules.createDesk();
  assert.equal(rules.listLoans(desk, 'tarn').length, 1);
  assert.equal(rules.listLoans(desk, 'Harbour').length, 2);
  assert.equal(rules.listLoans(desk).length, 6);
});

test('two desks do not share changes', () => {
  const one = rules.createDesk();
  const two = rules.createDesk();
  rules.recordReturn(one, 'L-1042', 1, AT);
  assert.equal(rules.onLoan(rules.findLoan(two, 'L-1042')), 50000);
});
