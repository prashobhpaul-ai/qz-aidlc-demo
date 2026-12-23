'use strict';

// Framework integrity: a manifest of hashes for AWS AI-DLC's vendored files and for the QualiZeal harness, its policy,
// hooks, agents, commands and plugins. Compliance fails if any of them changed. Line endings are left out of the hash, so
// Git for Windows does not look like a change.

const fs = require('node:fs');
const path = require('node:path');
const c = require('./common');

const MANIFEST = path.join(c.GOV, 'integrity.json');

function list(dir, filter) {
  const out = [];
  const d = c.abs(dir);
  if (!fs.existsSync(d)) return out;
  (function walk(p) {
    for (const n of fs.readdirSync(p)) {
      const f = path.join(p, n);
      if (fs.statSync(f).isDirectory()) { if (n !== 'node_modules') walk(f); } else if (filter(c.rel(f))) out.push(c.rel(f));
    }
  })(d);
  return out.sort();
}

const normalized = (file) => c.readText(file).replace(/\r\n/g, '\n');

function sets() {
  return {
    aws: [...list('.claude/aidlc-common', () => true), ...list('.claude/tools', () => true)],
    qz: [
      ...list('.claude/agents', () => true), ...list('.claude/skills', () => true),
      ...list('harness', (f) => /\.(js|html)$/.test(f)),
      ...list('plugins', () => true),
      '.claude/settings.json', 'CLAUDE.md',
      ...['policy', 'definition-of-ready', 'redteam', 'roles', 'flows', 'plugins', 'languages', 'model-routing', 'model-prices'].map((f) => `governance/${f}.json`),
    ].filter((f) => c.exists(f)),
  };
}

function write() {
  const s = sets();
  const m = { $comment: 'Written by `node harness/run.js integrity write`. Checked by the compliance stage.', at: c.now(), aws: {}, qz: {} };
  for (const k of ['aws', 'qz']) for (const f of s[k]) m[k][f] = c.sha256(normalized(f));
  c.writeJson(MANIFEST, m);
  return { aws: s.aws.length, qz: s.qz.length };
}

function check() {
  const m = c.readJson(MANIFEST);
  if (!m) return { ok: false, detail: 'no integrity manifest (governance/integrity.json)' };
  const changed = []; const missing = [];
  for (const k of ['aws', 'qz']) {
    for (const [f, h] of Object.entries(m[k])) {
      if (!c.exists(f)) missing.push(f); else if (c.sha256(normalized(f)) !== h) changed.push(f);
    }
  }
  const n = Object.keys(m.aws).length + Object.keys(m.qz).length;
  return { ok: !changed.length && !missing.length, detail: changed.length || missing.length ? `changed: ${changed.slice(0, 5).join(', ') || '-'}; missing: ${missing.slice(0, 5).join(', ') || '-'}` : `${Object.keys(m.aws).length} AWS AI-DLC files and ${Object.keys(m.qz).length} QualiZeal files unchanged (${n} hashes)`, changed, missing };
}

module.exports = { write, check, MANIFEST };
