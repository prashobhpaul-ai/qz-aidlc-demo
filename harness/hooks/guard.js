'use strict';

// Kiro PreToolUse hook (.kiro/hooks/qz-guard-tool-call.json). Runs before every agent tool call except listings and
// file-name searches. A file read is only checked for secret files (an allowed read is not recorded, to keep the log useful):
//   1. checks the call against the policy and the run's context (harness/lib/guard.js),
//   2. records the decision in the hash-chained audit log,
//   3. meters the call's size against the active stage (token ledger),
//   4. records hand-offs to custom agents on the run's timeline.
// A refusal puts its reason on stderr and exits 2: Kiro then does not run the tool and shows the agent the reason.

const { readPayload } = require('./payload');

// The live dashboard is a convenience: a problem there never changes a decision here.
function refreshBoard() { try { require('../lib/oversight').publish(); } catch { /* next event writes it */ } }

(async () => {
  let d = { kind: 'other' };
  try {
    const c = require('../lib/common');
    const guard = require('../lib/guard');
    const audit = require('../lib/audit');
    const tokens = require('../lib/tokens');
    const payload = await readPayload();
    const res = guard.check(payload);
    d = res.d;
    if (d.kind === 'read' && res.allow) process.exit(0);
    const run = res.run || null;
    const stage = run && run.activeStage ? run.activeStage.id : null;
    const rec = {
      run: run ? run.runId : null, stage, tool: d.tool, toolKind: d.kind,
      ...(d.command ? { command: d.command.slice(0, 300) } : {}), ...(d.path ? { path: d.path } : {}), ...(d.agent ? { agent: d.agent } : {}),
      session: payload.session_id || null,
    };
    if (!res.allow) {
      audit.append('tool.refused', { ...rec, rule: res.hit.rule, tier: res.hit.tier });
      if (run) c.event(run.runId, 'guard.refused', { stage, tool: d.tool, rule: res.hit.rule, detail: d.command || d.path || d.agent || '' });
      refreshBoard();
      process.stderr.write(`QZ guard refused this ${d.kind === 'shell' ? 'command' : d.kind === 'write' ? 'change' : d.kind === 'read' ? 'read' : 'call'} [${res.hit.rule}] (tier ${res.hit.tier}): ${res.hit.message} This refusal is recorded in the audit log.\n`);
      process.exit(2);
    }
    audit.append('tool.allowed', rec);
    refreshBoard();
    if (run && stage) tokens.addToolCall(run.runId, stage, { tool: d.tool, kind: d.kind, chars: (d.text || d.command || '').length || d.chars });
    if (run && d.kind === 'delegate') c.event(run.runId, 'agent.dispatched', { stage, agent: d.agent || '(not named in the call)', model: run.activeStage ? run.activeStage.model : '' });
    process.exit(0);
  } catch (e) {
    // Fail closed for anything that can change the workspace; fail open for the rest.
    if (['write', 'shell', 'delegate'].includes(d.kind)) {
      process.stderr.write(`QZ guard could not check this call (${e.message}), so it is held. Run node harness/run.js preflight.\n`);
      process.exit(2);
    }
    process.exit(0);
  }
})();
