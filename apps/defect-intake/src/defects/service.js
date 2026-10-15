'use strict';

const SEVERITIES = ['S1', 'S2', 'S3', 'S4'];
const COMPONENTS = ['Web', 'Mobile', 'API', 'Payments', 'Reporting'];
const STATUSES = ['NEW', 'TRIAGED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED', 'REJECTED'];

// Allowed moves. Anything else is rejected so the triage history stays meaningful.
const TRANSITIONS = {
  NEW: ['TRIAGED', 'REJECTED'],
  TRIAGED: ['IN_PROGRESS', 'REJECTED'],
  IN_PROGRESS: ['RESOLVED'],
  RESOLVED: ['CLOSED', 'IN_PROGRESS'],
  CLOSED: [],
  REJECTED: [],
};

class ValidationError extends Error {
  constructor(message, details) { super(message); this.code = 'VALIDATION_FAILED'; this.status = 400; this.details = details; }
}
class NotFoundError extends Error {
  constructor(message) { super(message); this.code = 'NOT_FOUND'; this.status = 404; }
}
class ConflictError extends Error {
  constructor(message) { super(message); this.code = 'INVALID_TRANSITION'; this.status = 409; }
}

const text = (v, min, max) => typeof v === 'string' && v.trim().length >= min && v.trim().length <= max;

function validateNewDefect(input) {
  if (!input || typeof input !== 'object') throw new ValidationError('Request body must be an object');
  const errors = [];
  if (!text(input.title, 5, 120)) errors.push('title is required (5-120 characters)');
  if (!COMPONENTS.includes(input.component)) errors.push(`component must be one of ${COMPONENTS.join(', ')}`);
  if (!SEVERITIES.includes(input.severity)) errors.push(`severity must be one of ${SEVERITIES.join(', ')}`);
  if (!text(input.reporter, 2, 60)) errors.push('reporter is required (2-60 characters)');
  if (input.steps !== undefined && !text(input.steps, 0, 2000)) errors.push('steps must be at most 2000 characters');
  if (errors.length) throw new ValidationError('Defect is not valid', errors);
  return {
    title: input.title.trim(),
    component: input.component,
    severity: input.severity,
    reporter: input.reporter.trim(),
    steps: (input.steps || '').trim(),
  };
}

function createDefectService(store, { clock = () => new Date() } = {}) {
  return {
    list({ status, severity, component } = {}) {
      if (status && !STATUSES.includes(status)) throw new ValidationError(`status must be one of ${STATUSES.join(', ')}`);
      if (severity && !SEVERITIES.includes(severity)) throw new ValidationError(`severity must be one of ${SEVERITIES.join(', ')}`);
      if (component && !COMPONENTS.includes(component)) throw new ValidationError(`component must be one of ${COMPONENTS.join(', ')}`);
      return store.list()
        .filter((d) => (!status || d.status === status) && (!severity || d.severity === severity) && (!component || d.component === component))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id));
    },
    get(id) {
      const d = store.get(id);
      if (!d) throw new NotFoundError(`Defect ${id} not found`);
      return d;
    },
    log(input) {
      return store.insert({ ...validateNewDefect(input), status: 'NEW', createdAt: clock().toISOString() });
    },
    move(id, next) {
      if (!STATUSES.includes(next)) throw new ValidationError(`status must be one of ${STATUSES.join(', ')}`);
      const d = this.get(id);
      if (!TRANSITIONS[d.status].includes(next)) throw new ConflictError(`Cannot move ${id} from ${d.status} to ${next}`);
      return store.update(id, { status: next });
    },
    summary() {
      const open = store.list().filter((d) => !['RESOLVED', 'CLOSED', 'REJECTED'].includes(d.status));
      return {
        open: open.length,
        critical: open.filter((d) => d.severity === 'S1').length,
        untriaged: open.filter((d) => d.status === 'NEW').length,
        byComponent: Object.fromEntries(COMPONENTS.map((c) => [c, open.filter((d) => d.component === c).length])),
      };
    },
  };
}

module.exports = {
  createDefectService, ValidationError, NotFoundError, ConflictError,
  SEVERITIES, COMPONENTS, STATUSES, TRANSITIONS,
};
