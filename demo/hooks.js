'use strict';

// Demo hook mode. AWS AI-DLC ships its own hooks (its workflow ritual for /aidlc) and two steering files that load
// into every agent's context (about 42 KB). In the demo the QZ harness drives the stages, so:
//   quiet  AWS ritual hooks off, AWS steering loaded on demand only; QZ hooks stay on   (the demo default)
//   full   AWS hooks on and AWS steering always loaded, for running /aidlc in the aidlc agent
//   status show the current mode
// Restart Kiro after a change.

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const HOOKS = path.join(ROOT, '.kiro', 'hooks');
const STEER = path.join(ROOT, '.kiro', 'steering');
const mode = process.argv[2] || 'status';

const awsHooks = fs.readdirSync(HOOKS).filter((f) => /^aidlc-.*\.json$/.test(f));
const awsSteering = fs.readdirSync(STEER).filter((f) => /^aidlc-.*\.md$/.test(f));

function hookState(f) { const j = JSON.parse(fs.readFileSync(path.join(HOOKS, f), 'utf8')); return (j.hooks || []).every((h) => h.enabled === false) ? 'off' : 'on'; }
function steerState(f) { return (fs.readFileSync(path.join(STEER, f), 'utf8').match(/^inclusion:\s*(\w+)/m) || [])[1] || 'always'; }

if (mode === 'status') {
  for (const f of awsHooks) console.log(`AWS hook      ${hookState(f).padEnd(7)} ${f}`);
  for (const f of awsSteering) console.log(`AWS steering  ${steerState(f).padEnd(7)} ${f}`);
  for (const f of fs.readdirSync(HOOKS).filter((x) => /^qz-.*\.json$/.test(x))) console.log(`QZ hook       on      ${f}`);
  process.exit(0);
}
if (!['quiet', 'full'].includes(mode)) { console.error('Usage: node demo/hooks.js quiet | full | status'); process.exit(1); }

let changed = 0;
for (const f of awsHooks) {
  const p = path.join(HOOKS, f);
  const j = JSON.parse(fs.readFileSync(p, 'utf8'));
  for (const h of j.hooks || []) {
    const want = mode === 'full';
    if ((h.enabled !== false) !== want) { if (want) delete h.enabled; else h.enabled = false; changed++; }
  }
  fs.writeFileSync(p, `${JSON.stringify(j, null, 2)}\n`);
}
for (const f of awsSteering) {
  const p = path.join(STEER, f);
  const t = fs.readFileSync(p, 'utf8');
  const want = mode === 'full' ? 'always' : 'manual';
  const next = t.replace(/^inclusion:\s*\w+/m, `inclusion: ${want}`);
  if (next !== t) { fs.writeFileSync(p, next); changed++; }
}
console.log(`${mode}: ${changed} change(s). ${mode === 'quiet' ? 'AWS ritual hooks off and AWS steering on demand; QZ guard, human turn, session and agent-log hooks on.' : 'AWS hooks and steering on (use the aidlc agent and /aidlc).'} Restart Kiro for the change to take effect.`);
