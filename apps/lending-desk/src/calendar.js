// Owner: Prashobh using Qz-AIDLC | Timestamp: 2026-12-24 01:31:33 +05:30
'use strict';

// Business days for the desk. Dates are plain "YYYY-MM-DD" text, so no time zone can move them.

const HOLIDAYS = new Map([
  ['2026-12-25', 'Christmas Day'],
  ['2027-01-01', 'New Year’s Day'],
  ['2027-01-18', 'Martin Luther King Jr. Day'],
  ['2027-02-15', 'Washington’s Birthday'],
]);

const asDate = (day) => new Date(`${day}T00:00:00Z`);
const asDay = (date) => date.toISOString().slice(0, 10);

function isBusinessDay(day) {
  const weekday = asDate(day).getUTCDay();
  return weekday !== 0 && weekday !== 6 && !HOLIDAYS.has(day);
}

// The nth business day after `day`.
function addBusinessDays(day, n) {
  const date = asDate(day);
  let left = n;
  while (left > 0) {
    date.setUTCDate(date.getUTCDate() + 1);
    if (isBusinessDay(asDay(date))) left -= 1;
  }
  return asDay(date);
}

module.exports = { HOLIDAYS, isBusinessDay, addBusinessDays };
