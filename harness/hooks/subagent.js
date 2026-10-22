'use strict';

// Kiro PostToolUse hook for hand-offs (.kiro/hooks/qz-log-subagent.json). Runs when a custom agent finishes:
// records which agent finished, for which stage, and the size of its reply (token ledger). Kiro shows a PostToolUse
// hook's output to no one, so this hook only records.

const { readPayload } = require('./payload');

(async () => {
  try {
    const c = require('../lib/common');
    const audit = require('../lib/audit');
    const tokens = require('../lib/tokens');
    const guard = require('../lib/guard');
    const payload = await readPayload();
    const d = guard.describe(payload);
    const run = c.activeRun();
    const response = typeof payload.tool_response === 'string' ? payload.tool_response : JSON.stringify(payload.tool_response || payload.toolResult || '');
    const agent = d.agent || ((response.match(/\b(qz-[a-z-]+)\b/) || [])[1]) || '(agent)';
    const stage = run && run.activeStage ? run.activeStage.id : null;
    audit.append('agent.finished', { run: run ? run.runId : null, stage, agent, tool: d.tool, replyChars: response.length });
    if (run) {
      c.event(run.runId, 'agent.finished', { stage, agent, replyTokens: tokens.est(response) });
      if (stage) tokens.addReply(run.runId, stage, { agent, chars: response.length });
    }
  } catch { /* record-only hook: never disturbs the chat */ }
  process.exit(0);
})();
