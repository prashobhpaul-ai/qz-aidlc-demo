'use strict';

// Flows: the same engine run as AI-DLC, PDLC or AI-STLC. A flow only renames phases and stages, leaves stages out, makes
// a stage always run and names the role behind each approval (governance/flows.json). The controls never change.

const c = require('./common');

const config = () => c.config('flows.json');
const ids = () => Object.keys(config().flows);
function get(id) {
  const cfg = config();
  const key = String(id || cfg.default).toLowerCase();
  const f = cfg.flows[key];
  if (!f) c.fail(`Unknown flow "${id}". Known flows: ${ids().join(', ')} (governance/flows.json).`);
  return { id: key, phases: {}, titles: {}, skip: [], always: [], ...f };
}
// Runs started before flows existed have no flow recorded: they were AI-DLC.
const of = (run) => get(run && run.flow);
// A stage as this flow names it. The stage's id, and so every rule tied to it, stays the same.
function dress(stage, flow) {
  return { ...stage, phase: flow.phases[stage.phase] || stage.phase, title: flow.titles[stage.id] || stage.title };
}

module.exports = { get, of, ids, dress };
