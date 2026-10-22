'use strict';

// Prepared fallbacks for AID-5's agent stages, for when a live agent overruns its time box on a call:
//   node demo/fallback.js requirements | build | test-finish | review
// It applies the prepared output for the stage that is with an agent right now, marks the stage as a fallback in the
// hand-off ledger and the token report (honestly: no model tokens), and records it as done. For requirements, the
// first call puts the prepared clarifying questions to the person (as the analyst would), the second writes the
// requirements after they answered. The prepared outputs assume answer (a) to each question.

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const c = require('../harness/lib/common');
const clarify = require('../harness/lib/clarify');
const audit = require('../harness/lib/audit');

const stage = process.argv[2];
const HERE = path.join(__dirname, 'fallback');
const say = (s) => console.log(s);

function copyTree(from, to) {
  for (const n of fs.readdirSync(from)) {
    const s = path.join(from, n);
    const d = path.join(to, n);
    if (fs.statSync(s).isDirectory()) { c.ensureDir(d); copyTree(s, d); } else { c.ensureDir(path.dirname(d)); fs.copyFileSync(s, d); }
  }
}

function finish(run) {
  run.activeStage.fallback = true;
  c.saveRun(run);
  c.event(run.runId, 'stage.fallback', { stage, agent: run.activeStage.agent });
  audit.append('stage.fallback', { run: run.runId, stage, by: c.whoAmI() });
  const r = spawnSync(process.execPath, [path.join(c.ROOT, 'harness', 'run.js'), 'done', stage], { cwd: c.ROOT, encoding: 'utf8', windowsHide: true });
  say(`Prepared ${stage} applied (recorded as a fallback, not as the agent's work).`);
  process.stdout.write(r.stdout);
}

(() => {
  const run = c.activeRun();
  if (!run || run.key !== 'AID-5') { say('The prepared fallbacks are for an active AID-5 run.'); process.exit(1); }
  if (!run.activeStage || run.activeStage.id !== stage) { say(`${stage} is not with an agent right now${run.activeStage ? ` (${run.activeStage.id} is)` : ''}. Run node harness/run.js next first.`); process.exit(1); }
  const R = path.join(c.RESULTS, run.runId);

  if (stage === 'requirements') {
    const items = clarify.load(run.runId).items.filter((q) => q.stage === 'requirements');
    if (!items.length) {
      const list = JSON.parse(fs.readFileSync(path.join(HERE, 'requirements', 'questions.json'), 'utf8'));
      const r = clarify.enqueue(run.runId, 'requirements', `${run.activeStage.agent} (prepared)`, list);
      c.event(run.runId, 'questions.asked', { stage, agent: `${run.activeStage.agent} (prepared)`, count: r.added });
      say(`QUESTIONS PENDING (prepared questions for ${run.key}). Show the person this question exactly as written and wait:\n`);
      say(clarify.render(r.current, r.total));
      return;
    }
    if (items.some((q) => q.status !== 'answered')) { say('The person has not answered every question yet:\n'); const q = clarify.open(run.runId); if (q) say(clarify.render(q, clarify.asked(run.runId))); return; }
    c.ensureDir(R);
    fs.copyFileSync(path.join(HERE, 'requirements', 'requirements.md'), path.join(R, 'requirements.md'));
    return finish(run);
  }
  if (stage === 'build') {
    copyTree(path.join(HERE, 'build'), c.ROOT);
    return finish(run);
  }
  if (stage === 'test-finish') {
    const steps = JSON.parse(fs.readFileSync(path.join(HERE, 'test-finish', 'steps.json'), 'utf8'));
    for (const spec of run.generatedSpecs || []) {
      const src = c.readText(spec);
      const out = src.replace(/(\n  test\(("(?:[^"\\\n]|\\.)*?\((AC\d+)\)(?:[^"\\\n]|\\.)*"), async \(\{ page \}\) => \{\n)([\s\S]*?)(\n  \}\);)/g, (m, head, title, ac, body, tail) => {
        const s = steps[ac];
        return s ? `${head}${s.map((l) => `    ${l}`).join('\n')}${tail}` : m;
      });
      c.writeText(spec, out);
    }
    const po = path.join(c.ROOT, 'apps', 'qz-assistant', 'tests', 'e2e', 'pages', 'assistant.page.js');
    let p = c.readText(po);
    if (!/clearButton\(\)/.test(p)) {
      p = p.replace("  speechLog() { return this.page.evaluate(() => window.__speech || []); }\n", "  speechLog() { return this.page.evaluate(() => window.__speech || []); }\n\n  clearButton() { return this.page.locator('#clear'); }\n\n  async clear() {\n    await this.clearButton().click();\n    await expect(this.messages).toHaveCount(1);\n  }\n");
      c.writeText(po, p);
    }
    return finish(run);
  }
  if (stage === 'review') {
    c.ensureDir(R);
    for (const f of ['review-notes.md', 'pr-description.md', 'pr-comment.md']) fs.copyFileSync(path.join(HERE, 'review', f), path.join(R, f));
    return finish(run);
  }
  say('Usage: node demo/fallback.js requirements | build | test-finish | review');
  process.exit(1);
})();
