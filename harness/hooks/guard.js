'use strict';

// Claude Code PreToolUse hook (.claude/settings.json). Runs before every tool call, in the main chat and in sub-agents:
//   1. checks the call against the policy and the run's context (harness/lib/guard.js),
//   2. records the decision in the hash-chained audit log (an allowed read is not recorded, to keep the log useful).
// A refusal puts its reason on stderr and exits 2: Claude Code then does not run the tool and shows the agent the reason.
// If the check itself breaks, the call is held.

const { readPayload } = require('./payload');

// The live dashboard is a convenience: a problem there never changes a decision here.
function refreshBoard() { try { require('../lib/oversight').publish(); } catch { /* next event writes it */ } }
const hold = (text) => { process.stderr.write(`${text}\n`); process.exit(2); };

(async () => {
  let d = { kind: 'unknown' };
  try {
    const c = require('../lib/common');
    const guard = require('../lib/guard');
    const audit = require('../lib/audit');
    const tokens = require('../lib/tokens');
    const payload = await readPayload();
    if (!payload.tool_name) hold('QZ guard could not read this call, so it is held.');
    const res = guard.check(payload);
    d = res.d;
    if (d.kind === 'read' && res.allow) process.exit(0);
    const run = res.run && res.run.status === 'running' ? res.run : null;
    const stage = run && run.activeStage ? run.activeStage.id : null;
    if (run) tokens.chatSeen(run.runId, payload.transcript_path);
    const rec = {
      run: run ? run.runId : null, stage, tool: d.tool, toolKind: d.kind, by: d.caller || 'main chat',
      ...(d.command ? { command: d.command.slice(0, 300) } : {}), ...(d.path ? { path: d.path } : {}), ...(d.agent ? { agent: d.agent, model: d.model } : {}),
      session: payload.session_id || null,
    };
    if (!res.allow) {
      audit.append('tool.refused', { ...rec, rule: res.hit.rule, tier: res.hit.tier });
      if (run) c.event(run.runId, 'guard.refused', { stage, tool: d.tool, rule: res.hit.rule, detail: d.command || d.path || d.agent || '' });
      refreshBoard();
      hold(`QZ guard refused this ${{ shell: 'command', write: 'change', read: 'read' }[d.kind] || 'call'} [${res.hit.rule}] (tier ${res.hit.tier}): ${res.hit.message} This refusal is recorded in the audit log.`);
    }
    audit.append('tool.allowed', rec);
    refreshBoard();
    process.exit(0);
  } catch (e) {
    if (d.kind === 'read') process.exit(0);
    hold(`QZ guard could not check this call (${e.message}), so it is held. Run node harness/run.js preflight.`);
  }
})();
