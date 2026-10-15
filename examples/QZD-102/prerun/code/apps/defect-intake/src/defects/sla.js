'use strict';

const { ValidationError } = require('./service');

const HOUR = 60 * 60 * 1000;

// Response SLA per severity, in hours from when the defect was logged until it leaves NEW (QZD-102).
const RESPONSE_SLA_HOURS = Object.freeze({ S1: 4, S2: 24, S3: 72, S4: 168 });
const DUE_SOON_HOURS = 1;

const round1 = (n) => Math.round(n * 10) / 10;

// SLA view for one defect at a given moment. Only NEW defects can breach (AC-2).
function slaFor(defect, now) {
  if (defect.status !== 'NEW') return { applies: false, breached: false, dueSoon: false, dueAt: null, hoursOverdue: 0 };
  const dueAt = new Date(Date.parse(defect.createdAt) + RESPONSE_SLA_HOURS[defect.severity] * HOUR);
  const msLeft = dueAt - now;
  const breached = msLeft < 0;
  return {
    applies: true,
    breached,
    dueSoon: !breached && msLeft <= DUE_SOON_HOURS * HOUR,
    dueAt: dueAt.toISOString(),
    hoursOverdue: breached ? round1(-msLeft / HOUR) : 0,
  };
}

function parseBreachedFilter(searchParams) {
  const raw = searchParams.get('breached');
  if (raw === null) return undefined;
  if (raw !== 'true' && raw !== 'false') {
    throw new ValidationError('Invalid breached filter', ['breached must be true or false']);
  }
  return raw === 'true';
}

// Adds the SLA view to each defect and applies the optional breached filter.
// breached=true returns the most overdue first (AC-4); other orderings are left as given.
function withSla(defects, { now, breached } = {}) {
  const rows = defects.map((d) => ({ ...d, sla: slaFor(d, now) }));
  if (breached === undefined) return rows;
  const filtered = rows.filter((d) => d.sla.breached === breached);
  if (breached) filtered.sort((a, b) => b.sla.hoursOverdue - a.sla.hoursOverdue || a.id.localeCompare(b.id));
  return filtered;
}

module.exports = { RESPONSE_SLA_HOURS, DUE_SOON_HOURS, slaFor, parseBreachedFilter, withSla };
