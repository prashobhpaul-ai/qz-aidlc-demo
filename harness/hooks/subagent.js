'use strict';

// Claude Code SubagentStart and SubagentStop hooks (.claude/settings.json): which agent started and finished, for which
// stage, on which model, and what it used. The token counts are Claude Code's own. This hook only records.

const { readPayload } = require('./payload');

(async () => {
  try {
    const c = require('../lib/common');
    const audit = require('../lib/audit');
    const tokens = require('../lib/tokens');
    const p = await readPayload();
    const run = c.activeRun();
    if (!run || run.status !== 'running') process.exit(0);
    const agent = p.agent_type || '(agent)';
    const known = tokens.load(run.runId).agents.find((a) => a.id === p.agent_id);
    const stage = known ? known.stage : run.activeStage && run.activeStage.agent === agent ? run.activeStage.id : null;
    const who = { id: p.agent_id, agent, chat: p.transcript_path, record: p.agent_transcript_path };
    if (p.hook_event_name === 'SubagentStart') {
      tokens.agentStarted(run.runId, stage, who);
      c.event(run.runId, 'agent.started', { stage, agent });
      audit.append('agent.started', { run: run.runId, stage, agent, agentId: p.agent_id });
    } else {
      tokens.agentFinished(run.runId, stage, who);
      const mine = tokens.load(run.runId).agents.find((a) => a.id === p.agent_id) || { models: {} };
      const models = Object.keys(mine.models).join(', ');
      const used = Object.values(mine.models).reduce((n, u) => n + tokens.all(u), 0);
      c.event(run.runId, 'agent.finished', { stage, agent, model: models, tokens: used });
      audit.append('agent.finished', { run: run.runId, stage, agent, agentId: p.agent_id, model: models, tokens: used });
    }
    require('../lib/oversight').publish();
  } catch { /* record-only hook: never disturbs the chat */ }
  process.exit(0);
})();
