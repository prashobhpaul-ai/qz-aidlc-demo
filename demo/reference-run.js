#!/usr/bin/env node
'use strict';

/*
 * Replays the WI-201 reference run end to end with ZERO Kiro credits.
 *
 *   node demo/reference-run.js            run it (about a minute; longer if Playwright is installed)
 *   node demo/reference-run.js --clean    delete observability/ and results/ first
 *
 * Command stages run for real (readiness, routing, test design, checks, scaffolding, test run,
 * compliance, handoff). The five model stages take their artifacts from examples/WI-201/reference/,
 * which the QualiZeal team prepared offline in the shape the agents produce. Every handoff says so.
 * Gates are approved by two different named people so separation of duties holds.
 */

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const REF = path.join(ROOT, 'examples', 'WI-201', 'reference');
const run = (cmd, env = {}) => {
  const r = spawnSync(cmd, { cwd: ROOT, shell: true, encoding: 'utf8', env: { ...process.env, ...env } });
  process.stdout.write(r.stdout || '');
  if (r.status !== 0) { process.stderr.write(r.stderr || ''); throw new Error(`failed: ${cmd}`); }
  return r.stdout;
};
const as = (user) => ({ QZ_USER: user });

if (process.argv.includes('--clean')) for (const d of ['observability', 'results']) fs.rmSync(path.join(ROOT, d), { recursive: true, force: true });

console.log('== start (readiness + route, as the requester)');
run('node harness/run.js start work-items/WI-201-company-assistant.md --app apps/qz-assistant', as('Delivery manager'));
const state = JSON.parse(fs.readFileSync(path.join(ROOT, 'observability', 'active-run.json'), 'utf8'));
const out = path.join(ROOT, 'results', state.runId);

const refNote = '(reference artifact prepared offline; a live run writes its own)';
const copy = (name) => { fs.copyFileSync(path.join(REF, name), path.join(out, name)); return `results/${state.runId}/${name}`; };

console.log('\n== requirements (model stage: reference artifact)');
run(`node harness/run.js done requirements "4 stories, 8 criteria, 3 clarifications ${refNote}" --outputs ${copy('requirements.md')}`);
console.log('== gate G1 (Tech Lead, not the requester)');
run('node harness/run.js gate approve G1 --by "Tech Lead"', as('Tech Lead'));
console.log('== design (model stage: reference artifact)');
run(`node harness/run.js done design "7 tasks, 12 files ${refNote}" --outputs ${copy('design.md')},${copy('tasks.md')}`);
console.log('\n== test-design (command)'); run('node harness/run.js stage test-design');
console.log('\n== build (model stage: the code is apps/qz-assistant, reference)');
run(`node harness/run.js done build "Assistant app: engine, routes, voice UI, knowledge, 21 unit/API tests ${refNote}" --outputs apps/qz-assistant`);
console.log('\n== checks (command)'); run('node harness/run.js stage checks');
console.log('\n== test-scripts (command)'); run('node harness/run.js stage test-scripts');
console.log('\n== test-finish (model stage: completed specs are apps/qz-assistant/e2e/tests, reference)');
run(`node harness/run.js done test-finish "9 end-to-end tests completed from the skeletons, spec-lint clean ${refNote}" --outputs apps/qz-assistant/e2e/tests`);
console.log('\n== test-run (command)'); run('node harness/run.js stage test-run');
console.log('\n== review (model stage: reference artifact)');
run(`node harness/run.js done review "0 critical, 0 major, 2 minor ${refNote}" --outputs ${copy('review.md')}`);
console.log('\n== compliance (command)'); run('node harness/run.js stage compliance');
console.log('== gate G2 (Engineering Lead)');
run('node harness/run.js gate approve G2 --by "Engineering Lead"', as('Engineering Lead'));
console.log('\n== handoff (command)'); run('node harness/run.js stage handoff');
console.log(`\nDone. Evidence: observability/${state.runId}/   Deliverables: results/${state.runId}/`);
