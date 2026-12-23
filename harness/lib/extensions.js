'use strict';

// Client plugins. A plugin in plugins/ that is listed in governance/plugins.json can add to the standard setup through its
// "overlay", without touching the engine:
//   agents + routing   a client's own agent takes a role (its file lives in .claude/agents/)
//   codePolicy         extra rules for the lines a change adds
//   reviewSections     headings the review notes must have
//   briefs             a line added to the brief of a stage
// An overlay can only add. It cannot switch off the guard, the gates, the roles or a standard rule.

const path = require('node:path');
const c = require('./common');

function enabled() {
  return (c.config('plugins.json').enabled || []).map((name) => {
    const p = c.readJson(path.join(c.ROOT, 'plugins', name, 'plugin.json'));
    if (!p) c.fail(`Plugin ${name} is switched on in governance/plugins.json but plugins/${name}/plugin.json is missing.`);
    return p;
  }).filter((p) => p.overlay);
}
function routing(base) {
  const r = { ...base, agents: { ...base.agents }, routing: { ...base.routing } };
  for (const { overlay: o } of enabled()) {
    Object.assign(r.agents, o.agents || {});
    for (const [role, byTier] of Object.entries(o.routing || {})) r.routing[role] = { ...r.routing[role], ...byTier };
  }
  return r;
}
const codePolicy = (base) => [...base, ...enabled().flatMap((p) => p.overlay.codePolicy || [])];
const reviewSections = () => enabled().flatMap((p) => p.overlay.reviewSections || []);
const briefLines = (stage) => enabled().map((p) => (p.overlay.briefs || {})[stage]).filter(Boolean);

module.exports = { enabled, routing, codePolicy, reviewSections, briefLines };
