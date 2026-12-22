'use strict';

// The router: a script, not a model, sizes the story and picks the agent and model for each stage.
// Same story, same tier, same route, every time, and the reasons are printed.

const path = require('node:path');
const c = require('./common');
const stages = require('./stages');
const flows = require('./flows');
const extensions = require('./extensions');

const RISK = {
  security: ['auth', 'login', 'password', 'token', 'permission', 'role', 'encrypt', 'security', 'pii', 'personal data', 'gdpr', 'hipaa', 'gxp'],
  data: ['database', 'schema', 'migration', 'persist', 'store data', 'table', 'retention'],
  performance: ['performance', 'latency', 'throughput', 'load', 'scale'],
  integration: ['integration', 'third-party', 'external api', 'webhook', 'sso'],
};

function routing() { return extensions.routing(c.config('model-routing.json')); }

function score(wi) {
  const text = `${wi.summary} ${wi.story} ${wi.criteria.map((a) => a.text).join(' ')} ${wi.notes}`.toLowerCase();
  const codeMap = c.readJson(path.join(c.ROOT, 'knowledge', 'code-map.json'), { modules: [] });
  const areas = codeMap.modules.filter((m) => m.keywords.some((k) => text.includes(k))).map((m) => m.id);
  const acPts = wi.criteria.length <= 3 ? 1 : wi.criteria.length <= 6 ? 2 : 3;
  const areaPts = Math.min(3, Math.max(1, areas.length));
  const risks = Object.entries(RISK).filter(([, words]) => words.some((w) => text.includes(w))).map(([k]) => k);
  const riskPts = Math.min(6, risks.length * 2);
  const total = acPts + areaPts + riskPts;
  const cfg = routing();
  const tier = total <= cfg.tiers.S.maxScore ? 'S' : total <= cfg.tiers.M.maxScore ? 'M' : 'L';
  return {
    tier, total, areas, risks,
    flags: { nfr: risks.includes('security') || risks.includes('performance') || risks.includes('data') },
    reasons: [
      `${wi.criteria.length} acceptance criteria: ${acPts} pt`,
      `${areas.length || 1} code area(s) touched (${areas.join(', ') || 'one'}): ${areaPts} pt`,
      `risk flags: ${risks.length ? risks.join(', ') : 'none'}: ${riskPts} pt`,
    ],
  };
}

function modelOf(agent) {
  const cfg = routing();
  const size = cfg.agents[agent] || 'medium';
  return { size, ...cfg.sizes[size] };
}

function agentFor(role, tier) {
  const r = routing().routing[role] || {};
  return r[tier] || r.M || r.S || null;
}

function plan(wi) {
  const s = score(wi);
  const flow = flows.get(wi.flow);
  const ids = stages.planFor(s.tier, flow);
  const route = ids.map((id) => {
    const st = flows.dress(stages.byId(id), flow);
    if (st.mode !== 'model') return { id, mode: st.mode, phase: st.phase, title: st.title };
    const agent = agentFor(st.role, s.tier);
    return { id, mode: 'model', phase: st.phase, title: st.title, role: st.role, agent, model: modelOf(agent) };
  });
  const skipped = stages.STAGES.filter((st) => !ids.includes(st.id)).map((st) => ({ id: st.id, why: flow.skip.includes(st.id) ? `not part of the ${flow.name} flow` : `needs tier ${st.minTier} or above` }));
  return { ...s, flow: flow.id, stages: route, skipped, aws: stages.awsPlan(s.tier, s.flags, flow) };
}

module.exports = { score, plan, agentFor, modelOf, routing };
