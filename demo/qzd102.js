#!/usr/bin/env node
'use strict';

/*
 * Demo helper for QZD-102 (no model, no credits).
 *
 *   node demo/qzd102.js apply    drop the reference implementation of QZD-102 into apps/defect-intake
 *   node demo/qzd102.js reset    put apps/defect-intake back to the baseline (before QZD-102)
 *   node demo/qzd102.js status   say which state the app is in
 *
 * Use "apply" when the live run is too slow or out of credits; use "reset" before each demo.
 */

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const EX = path.join(ROOT, 'examples', 'QZD-102');
const APP = path.join(ROOT, 'apps', 'defect-intake');
const FEATURE_ONLY = ['src/defects/sla.js', 'test/sla.test.js'];

function copyTree(from, to) {
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const src = path.join(from, entry.name);
    const dst = path.join(to, entry.name);
    if (entry.isDirectory()) { fs.mkdirSync(dst, { recursive: true }); copyTree(src, dst); }
    else { fs.copyFileSync(src, dst); console.log(`  ${path.relative(ROOT, dst)}`); }
  }
}

const isApplied = () => fs.existsSync(path.join(APP, 'src', 'defects', 'sla.js'));

const cmd = process.argv[2];
if (cmd === 'apply') {
  console.log('Applying the QZD-102 reference implementation:');
  copyTree(path.join(EX, 'prerun', 'code'), ROOT);
  console.log('Done. Run: cd apps/defect-intake && npm test && npm start');
} else if (cmd === 'reset') {
  console.log('Restoring the baseline (before QZD-102):');
  for (const rel of FEATURE_ONLY) {
    const f = path.join(APP, rel);
    if (fs.existsSync(f)) { fs.rmSync(f); console.log(`  removed apps/defect-intake/${rel}`); }
  }
  copyTree(path.join(EX, 'baseline'), ROOT);
  fs.rmSync(path.join(APP, 'data', 'defects.json'), { force: true });
  console.log('Done. Fresh seed data is created on the next npm start.');
} else if (cmd === 'status') {
  console.log(isApplied() ? 'QZD-102 is applied (SLA flags present).' : 'Baseline (QZD-102 not applied).');
} else {
  console.log('Usage: node demo/qzd102.js apply | reset | status');
  process.exit(2);
}
