'use strict';

// Human gates. Only a person passes a gate, by typing APPROVE G1 / APPROVE G2 (or REJECT G1 <why>) in the chat.
// Each decision is kept with the person's reason (decisions.js): APPROVE G1 because <why>.
// The UserPromptSubmit hook records it from the person's own message; agents are refused by the guard (QZ-HUMAN-ONLY).
// Role-based: the connected GitHub account must hold the role the flow names for the gate (roles.js).
// Separation of duties: the approver is not the story's requester and not an agent identity.
// On G2 the harness posts two comments on the pull request: the reviewer agent's note in its own words, and the approval.

const path = require('node:path');
const c = require('./common');
const audit = require('./audit');
const tracker = require('./tracker');
const scm = require('./scm');
const flows = require('./flows');
const roles = require('./roles');
const decisions = require('./decisions');
const tokens = require('./tokens');
const seal = require('./seal');

function file(runId) { return path.join(c.runDir(runId), 'gates.json'); }
function load(runId) { return c.readJson(file(runId), {}); }

const label = (run, gate) => (run.plan.stages.find((s) => s.id === gate) || { title: gate }).title;
function nextStage(run) { return run.plan.stages.find((s) => !['done', 'skipped'].includes(run.stageStatus[s.id])) || null; }

function refuseReason(run, gate, by) {
  const ns = nextStage(run);
  if (!ns || ns.id !== gate) return `${gate} is not the gate this run is waiting at${ns ? ` (next is ${ns.id})` : ''}.`;
  if (!by) return 'No name for the approver (set git user.name, or QZ_HUMAN).';
  if (/^(qz-|aidlc-)|harness|\bagent\b|\[bot\]/i.test(by)) return `${by} is an agent identity; only a person approves.`;
  if (run.requester && by.toLowerCase() === run.requester.toLowerCase()) return `${by} requested this story, so ${by} cannot approve it (separation of duties).`;
  return null;
}

const example = (gate) => (gate === 'G2' ? 'APPROVE G2 because the tests pass and the review found nothing open' : 'APPROVE G1 because the plan covers every criterion and nothing extra');

async function approve(run, gate, by, via = 'Claude Code chat', reason = '') {
  // Asked for first and recorded nowhere: the person only needs to send the line again with a reason.
  const ask = refuseReason(run, gate, by) ? null : decisions.problem(reason, example(gate));
  if (ask) return { ok: false, needsReason: true, message: `NOT RECORDED YET, ${gate} is still waiting. ${ask}` };
  let why = refuseReason(run, gate, by);
  let who = { login: '', role: '', verified: false };
  if (!why) {
    const me = await roles.whoOnGitHub();
    const r = roles.check(flows.of(run), gate, me.login);
    // With GitHub connected, no confirmed account or no role means no approval. Without it (a local rehearsal) the
    // approval is recorded as not verified.
    if (me.connected && !r.ok) why = r.why;
    who = { login: me.login, role: r.role, verified: me.connected && r.ok };
  }
  const roleName = roles.nameOf(who.role);
  const badge = who.verified ? `${by} (@${who.login}, ${roleName})` : `${by} (${roleName}, GitHub account not verified)`;
  if (why) {
    audit.append('gate.refused', { run: run.runId, gate, by, login: who.login || null, reason: why });
    c.event(run.runId, 'gate.refused', { gate, by, reason: why });
    return { ok: false, message: `APPROVAL REFUSED for ${gate}: ${why}` };
  }
  const g = load(run.runId);
  g[gate] = { status: 'approved', approvedBy: by, login: who.login, role: who.role, roleName, verified: who.verified, at: c.now(), via, reason };
  c.writeJson(file(run.runId), g);
  run.stageStatus[gate] = 'done';
  delete run.rework; // the person accepted the rework, so later hand-outs no longer carry the old reason
  c.saveRun(run);
  audit.append('gate.approved', { run: run.runId, gate, by, login: who.login || null, role: who.role, verified: who.verified, via, reason });
  decisions.record(run, { kind: 'gate', step: label(run, gate), decision: 'Approved', reason, by, login: who.login, role: roleName, verified: who.verified, notTaken: ['Send it back'] });
  c.event(run.runId, 'gate.approved', { gate, by, login: who.login, role: roleName, via, reason });
  c.handoff(run.runId, gate, { mode: 'human', status: 'approved', by, via, summary: `${gate} approved by ${badge} in ${via}.` });
  const notes = [];
  try { await tracker.comment(run.key, `${label(run, gate)} approved by ${badge} in ${via}.${reason ? ` Reason: ${reason}` : ''} Run ${run.runId}.`); } catch (e) { notes.push(`Jira comment not posted: ${e.message}`); }
  if (gate === 'G2') {
    const s = seal.make(run, badge);
    notes.push(`Sealed: ${s.count} files at commit ${s.short}, digest ${s.digest.slice(0, 12)}. The release checks that exactly these bytes were merged.`);
    notes.push(...(await postApprovalOnPR(run, badge, reason, s)));
  }
  const lines = [`${c.config('display.json').icons !== false ? '🛡️ ' : ''}HUMAN APPROVAL RECORDED: ${gate} approved by ${by} at ${new Date().toLocaleTimeString()} in ${via}.`,
    who.verified ? `Identity and role: GitHub confirms @${who.login}, who holds the ${roleName} role this gate needs.` : `Role needed: ${roleName}. GitHub is not connected, so the account was not verified.`];
  if (reason) lines.push(`Reason kept in the decision log: ${reason}`);
  if (gate === 'G1') lines.push(`Next: ${(nextStage(run) || {}).title}. Run node harness/run.js next.`);
  if (gate === 'G2') lines.push(`The pull request is approved and its files are sealed. A person now merges it on GitHub${run.pr ? `: ${run.pr.url}` : ''}. Then run node harness/run.js next (release and close).`);
  return { ok: true, message: [...lines, ...notes].join('\n') };
}

async function postApprovalOnPR(run, by, reason, sealed) {
  const notes = [];
  const cfg = scm.gh();
  if (!cfg || !run.pr) return ['No GitHub pull request to comment on.'];
  const R = `results/${run.runId}`;
  const reviewer = (run.plan.stages.find((s) => s.id === 'review') || {});
  const ran = tokens.ranOn(run, 'review');
  const agentNote = c.readText(`${R}/pr-comment.md`).trim();
  try {
    if (agentNote) {
      await scm.comment(cfg, run.pr.number, `${agentNote}\n\n<sub>Written by the **${reviewer.agent || 'qz-reviewer'}** agent${ran ? ` (${ran})` : ''} after reviewing this change against ${run.key}'s acceptance criteria. Posted by the QualiZeal harness when the change was approved.</sub>`);
    }
    await scm.comment(cfg, run.pr.number, [
      `**Gate 2 approved** by ${by} at ${new Date().toUTCString()}.`,
      ...(reason ? ['', `Reason: ${decisions.md(reason)}`] : []),
      '',
      `Approved content: ${sealed.count} files at commit \`${sealed.short}\`, digest \`${sealed.digest.slice(0, 16)}\`. A commit pushed after this approval is not covered by it, and the release will refuse it.`,
      '',
      'This pull request is ready for a person to merge. Agents never push to main, approve or merge: the harness guard blocks it, and the merge is recorded with the name of whoever merges.',
      '',
      `<sub>QZ-Run: ${run.runId} · trace ${run.traceId}</sub>`,
    ].join('\n'));
    notes.push(`Posted on pull request #${run.pr.number}: the reviewer agent's note and the approval.`);
  } catch (e) { notes.push(`Could not comment on the pull request: ${e.message}`); }
  return notes;
}

async function reject(run, gate, by, reason) {
  const ns = nextStage(run);
  if (!ns || ns.id !== gate) return { ok: false, message: `${gate} is not the gate this run is waiting at.` };
  const ask = decisions.settings().requireReason && !String(reason || '').trim();
  if (ask) return { ok: false, needsReason: true, message: `NOT RECORDED YET, ${gate} is still waiting. Say what to change, like this: REJECT ${gate} the refusal text is missing` };
  const back = gate === 'G1' ? 'requirements' : run.plan.stages.some((s) => s.id === 'build') ? 'build' : 'test-finish';
  run.stageStatus[back] = 'pending';
  for (const s of run.plan.stages) {
    const order = run.plan.stages.findIndex((x) => x.id === s.id);
    if (order > run.plan.stages.findIndex((x) => x.id === back)) run.stageStatus[s.id] = 'pending';
  }
  run.rework = { stage: back, reason: reason || 'no reason given', by, at: c.now() };
  c.saveRun(run);
  audit.append('gate.rejected', { run: run.runId, gate, by, reason });
  decisions.record(run, { kind: 'reject', step: label(run, gate), decision: `Sent back to ${back}`, reason, by, notTaken: ['Approve'] });
  c.event(run.runId, 'gate.rejected', { gate, by, reason });
  c.handoff(run.runId, gate, { mode: 'human', status: 'rejected', by, summary: `${gate} sent back by ${by}: ${reason}` });
  return { ok: true, message: `${gate} sent back by ${by}: "${reason}". The ${back} stage is handed out again with this reason. Run node harness/run.js next.` };
}

module.exports = { example, label, approve, reject, load, nextStage };
