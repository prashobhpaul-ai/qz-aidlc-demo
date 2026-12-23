// Owner: Prashobh using Qz-AIDLC | Timestamp: 2026-12-24 01:31:33 +05:30
// Wires the page to the desk's API. Text from the server is only ever set as text.

import { whole, dollars, percent, longDay, clock } from './format.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(window.location.search);
const headers = { 'Content-Type': 'application/json', 'X-Desk-Tab': tabId() };
if (params.get('at')) headers['X-Desk-At'] = params.get('at');

let loans = [];
let selected = null;

// One id per browser tab: the desk keeps its changes until the tab is closed.
function tabId() {
  const saved = window.sessionStorage.getItem('desk-tab');
  if (saved) return saved;
  const made = window.crypto.randomUUID();
  window.sessionStorage.setItem('desk-tab', made);
  return made;
}

async function call(url, body) {
  const res = await fetch(url, body ? { method: 'POST', headers, body: JSON.stringify(body) } : { headers });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}

function element(tag, text, className) {
  const e = document.createElement(tag);
  e.textContent = text;
  if (className) e.className = className;
  return e;
}

function row(loan) {
  const tr = document.createElement('tr');
  tr.dataset.loan = loan.id;
  tr.classList.toggle('selected', loan.id === selected);
  const open = element('button', loan.id, 'link');
  open.type = 'button';
  open.setAttribute('aria-pressed', String(loan.id === selected));
  open.addEventListener('click', () => select(loan.id));
  const id = document.createElement('td');
  id.append(open);
  const security = element('td', loan.security);
  security.append(element('small', loan.ticker));
  const status = document.createElement('td');
  status.append(element('span', loan.status, `status ${loan.onLoan ? 'open' : 'done'}`));
  tr.append(id, security, element('td', loan.lender), element('td', loan.borrower), element('td', whole(loan.onLoan), 'num'), element('td', percent(loan.rateBps), 'num'), status);
  return tr;
}

function drawLoan() {
  const loan = loans.find((l) => l.id === selected);
  if (!loan) return;
  $('loan-title').textContent = `${loan.id} ${loan.security}`;
  $('loan-parties').textContent = `${loan.lender} lends to ${loan.borrower} since ${longDay(loan.start)}`;
  $('loan-quantity').textContent = whole(loan.onLoan);
  $('loan-of').textContent = `shares on loan, worth ${dollars(loan.value)}`;
  const items = loan.activity.map((a) => {
    const li = element('li', a.text);
    li.prepend(element('time', `${longDay(a.at)}, ${clock(a.at)}`));
    return li;
  });
  $('activity').replaceChildren(...(items.length ? items : [element('li', 'Nothing has happened on this loan yet.', 'quiet')]));
}

async function refresh() {
  const data = await call(`/api/loans?q=${encodeURIComponent($('search').value)}`);
  loans = data.loans;
  if (!loans.some((l) => l.id === selected) && loans.length) selected = loans[0].id;
  $('desk-time').textContent = `${longDay(data.at)}, ${clock(data.at)}`;
  $('sum-value').textContent = dollars(data.summary.value);
  $('sum-loans').textContent = whole(data.summary.openLoans);
  $('sum-fee').textContent = dollars(data.summary.dailyFee);
  $('rows').replaceChildren(...loans.map(row));
  $('none').hidden = loans.length > 0;
  drawLoan();
}

function select(id) {
  selected = id;
  $('return-form').reset();
  $('return-error').textContent = '';
  $('rows').replaceChildren(...loans.map(row));
  drawLoan();
}

// "20,000" and "20000" are the same number; anything else is left for the desk's rules to refuse.
const quantityOf = (input) => Number(input.value.replace(/,/g, '').trim() || NaN);

$('search').addEventListener('input', refresh);

$('return-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  $('return-error').textContent = '';
  try {
    await call(`/api/loans/${selected}/returns`, { quantity: quantityOf($('return-quantity')) });
    $('return-form').reset();
    await refresh();
  } catch (e) {
    $('return-error').textContent = e.message;
  }
});

refresh();
