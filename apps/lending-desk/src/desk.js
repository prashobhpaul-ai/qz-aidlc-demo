// Owner: Prashobh using Qz-AIDLC | Timestamp: 2026-12-24 01:31:33 +05:30
'use strict';

// The desk's rules: what is on loan, and what happens when shares come back. No HTTP and no page here, so every rule
// is unit tested. A desk is plain data: { loans, activity }.

const path = require('node:path');
const fs = require('node:fs');

const SAMPLE = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'loans.json'), 'utf8'));

// A rule that says no. The message is written for the person at the desk.
class DeskError extends Error {}

const shares = (n) => `${n.toLocaleString('en-US')} ${n === 1 ? 'share' : 'shares'}`;

function createDesk() {
  return {
    loans: SAMPLE.loans.map((loan) => ({ ...loan, returned: 0 })),
    activity: [],
  };
}

function findLoan(desk, id) {
  const loan = desk.loans.find((l) => l.id === id);
  if (!loan) throw new DeskError(`There is no loan ${id}.`);
  return loan;
}

function onLoan(loan) {
  return loan.quantity - loan.returned;
}

function checkQuantity(quantity) {
  if (!Number.isInteger(quantity) || quantity < 1) throw new DeskError('Enter a whole number of shares, 1 or more.');
}

function log(desk, loan, at, text) {
  desk.activity.unshift({ loan: loan.id, at, text });
}

// The borrower gives shares back, all of them or a part.
function recordReturn(desk, id, quantity, at) {
  const loan = findLoan(desk, id);
  checkQuantity(quantity);
  if (quantity > onLoan(loan)) throw new DeskError(`Only ${shares(onLoan(loan))} are on loan.`);
  loan.returned += quantity;
  log(desk, loan, at, `${shares(quantity)} returned by ${loan.borrower}`);
  return loan;
}

function matches(loan, text) {
  const wanted = text.trim().toLowerCase();
  return [loan.id, loan.ticker, loan.security, loan.lender, loan.borrower].some((v) => v.toLowerCase().includes(wanted));
}

// A loan as the page and the API show it.
function view(desk, loan) {
  return {
    ...loan,
    onLoan: onLoan(loan),
    value: onLoan(loan) * loan.price,
    status: onLoan(loan) === 0 ? 'Returned' : 'On loan',
    activity: desk.activity.filter((a) => a.loan === loan.id),
  };
}

function listLoans(desk, text = '') {
  return desk.loans.filter((loan) => matches(loan, text)).map((loan) => view(desk, loan));
}

function summary(desk) {
  const open = desk.loans.filter((loan) => onLoan(loan) > 0);
  const value = open.reduce((sum, loan) => sum + onLoan(loan) * loan.price, 0);
  const dailyFee = open.reduce((sum, loan) => sum + (onLoan(loan) * loan.price * loan.rateBps) / 10000 / 360, 0);
  return { openLoans: open.length, value, dailyFee };
}

module.exports = { SAMPLE, DeskError, createDesk, findLoan, onLoan, checkQuantity, log, shares, recordReturn, view, listLoans, summary };
