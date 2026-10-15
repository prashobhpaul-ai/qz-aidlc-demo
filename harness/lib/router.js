'use strict';

// Deterministic router: work item -> complexity points -> tier -> model per stage -> run plan.
// No model is involved in deciding which model to use.

const fs = require('node:fs');
const { cfg, models } = require('./common');

function scoreWorkItem(file) {
  const text = fs.readFileSync(file, 'utf8');
  const lines = text.split(/\r?\n/);
  const signals = [];
  let points = 0;
  for (const s of models.complexity.signals) {
    const re = new RegExp(s.pattern, 'gim');
    const matches = s.pattern.startsWith('^') ? lines.filter((l) => new RegExp(s.pattern, 'i').test(l)).length : (text.match(re) || []).length;
    const pts = Math.min(matches * s.perMatch, s.max);
    if (matches) signals.push({ id: s.id, matches, points: pts, why: s.why });
    points += pts;
  }
  const band = models.complexity.bands.find((b) => points <= b.maxPoints);
  return { points: Math.round(points * 10) / 10, tier: band.tier, scope: band.scope, signals };
}

function plan(file, workItem) {
  const score = scoreWorkItem(file);
  const stages = cfg.stages.map((st) => {
    if (st.mode !== 'model') return { id: st.id, phase: st.phase, mode: 'command', run: st.run, produces: st.produces, gate: st.gate };
    const tier = st.tierPolicy[score.tier];
    if (tier === 'skip') return { id: st.id, phase: st.phase, mode: 'skipped', reason: `not needed at tier ${score.tier}`, produces: st.produces, gate: st.gate };
    const m = models.tiers[tier];
    return {
      id: st.id, phase: st.phase, mode: 'model', role: st.role, tier, model: m.kiroModel, agent: `qz-${st.role}`,
      estimatedTurns: models.turnsPerStage[st.id] || 1, creditWeight: m.creditWeight, produces: st.produces, gate: st.gate,
    };
  });
  const modelStages = stages.filter((s) => s.mode === 'model');
  const estimate = modelStages.reduce((sum, s) => sum + s.estimatedTurns * s.creditWeight, 0);
  // What the same item would cost if every stage went to a large model with no deterministic path.
  const allModelEstimate = cfg.stages.length * (models.turnsPerStage.build || 4) * models.tiers.L.creditWeight;
  return {
    workItem, complexity: score, scope: score.scope,
    stages,
    summary: {
      commandStages: stages.filter((s) => s.mode === 'command').length,
      modelStages: modelStages.length,
      skipped: stages.filter((s) => s.mode === 'skipped').length,
      estimatedCredits: Math.round(estimate * 10) / 10,
      allModelPathEstimate: Math.round(allModelEstimate),
      note: 'Estimates use models.json weights and expected turns. Measured turns from the trace replace them as stages run; read actual credits from the Kiro status bar.',
    },
  };
}

module.exports = { scoreWorkItem, plan };
