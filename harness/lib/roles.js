'use strict';

// Role-based approvals. Each approval belongs to a role (governance/flows.json), and a role to GitHub accounts
// (governance/roles.json). The harness asks GitHub who the connected account is; it does not take a name from the chat.
//   Gate 1   the role for the plan
//   Gate 2   the role for the change
//   merge    the role for the release, checked against who GitHub says merged
// Limit, said plainly: the GitHub account is the one whose token is on this machine, so whoever uses the machine approves
// as that account. On a shared server each person signs in with their own.

const c = require('./common');
const flows = require('./flows');
const scm = require('./scm');

const table = () => c.config('roles.json').roles || {};
const same = (a, b) => String(a || '').toLowerCase() === String(b || '').toLowerCase();
const nameOf = (role) => (table()[role] || {}).name || role;
const rolesOf = (login) => Object.entries(table()).filter(([, r]) => (r.people || []).some((p) => same(p, login))).map(([id]) => id);

// The one decision everything uses: may this GitHub account give this approval in this flow?
function check(flow, step, login) {
  const role = flow.approvals && flow.approvals[step];
  if (!role) return { ok: false, role: '', why: `No role is set for ${step} in the ${flow.name} flow (governance/flows.json).` };
  if (!login) return { ok: false, role, why: 'GitHub did not confirm an account, so nobody can approve.' };
  if (rolesOf(login).includes(role)) return { ok: true, role };
  const held = rolesOf(login).map(nameOf).join(', ');
  return { ok: false, role, why: `@${login} ${held ? `is ${held}, not ${nameOf(role)}` : 'holds no role'}. This approval needs the ${nameOf(role)}.` };
}

// Asks GitHub which account the harness is connected as. No connection file means a local rehearsal: no login.
async function whoOnGitHub() {
  const cfg = scm.gh();
  if (!cfg) return { connected: false, login: '' };
  const r = await scm.user(cfg);
  return { connected: true, login: r.login, error: r.error };
}

const STEPS = [['G1', 'Gate 1'], ['G2', 'Gate 2'], ['merge', 'Merge on GitHub']];
async function text() {
  const me = await whoOnGitHub();
  const holder = (role) => {
    const people = (table()[role] || {}).people || [];
    return `@${people.find((p) => same(p, me.login)) || people[0] || 'nobody'}`;
  };
  const rows = flows.ids().map(flows.get).flatMap((f) => STEPS.map(([step, label], i) => [i ? '' : f.name, label, nameOf(f.approvals[step]), holder(f.approvals[step])]));
  return [
    'Who may approve what. One approval in every phase, each tied to a role and a GitHub account',
    c.table(rows, ['Flow', 'Approval', 'Role needed', 'GitHub account']),
    '',
    me.login ? `GitHub says this session is @${me.login}: ${rolesOf(me.login).map(nameOf).join(', ') || 'no role'}.` : `GitHub account not confirmed${me.error ? `: ${me.error}` : ' (no GitHub connection)'}.`,
    '',
    'The same check, tried with an account that is only a Developer:',
    ...STEPS.map(([step, label]) => { const r = check(flows.get(), step, 'sample-developer'); return `  ${label.padEnd(16)} ${r.ok ? 'ALLOWED' : 'REFUSED'}  ${r.why || ''}`; }),
    '',
    'In this demo one person holds every approving role. The list is governance/roles.json; agents cannot edit it.',
  ].join('\n');
}

module.exports = { check, whoOnGitHub, nameOf, rolesOf, text };
