// Owner: Prashobh using Qz-AIDLC | Timestamp: 2026-12-24 01:31:33 +05:30
import test from 'node:test';
import assert from 'node:assert';
import { whole, dollars, percent, longDay, clock } from '../../public/format.js';

test('numbers read the way the desk writes them', () => {
  assert.equal(whole(50000), '50,000');
  assert.equal(dollars(3120000), '$3,120,000');
  assert.equal(percent(45), '0.45%');
});

test('dates read in full and do not move with the time zone', () => {
  assert.equal(longDay('2027-01-04'), 'Mon 4 Jan 2027');
  assert.equal(longDay('2026-12-31T10:30'), 'Thu 31 Dec 2026');
  assert.equal(clock('2026-12-31T10:30'), '10:30');
});
