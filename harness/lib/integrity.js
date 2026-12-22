'use strict';

// Framework integrity: a manifest of hashes for AWS AI-DLC's vendored files and for the QualiZeal harness, its policy,
// hooks, agents and plugins. Compliance fails if any of them changed. The few lines the harness itself is allowed to
// switch (a hook's "enabled", a steering file's "inclusion", an agent's "model") are left out of the hash, and so is
// the reason on an approval or answer button, which each person writes in their own words.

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

function normalized(file) {
  let s = c.readText(file).replace(/\r\n/g, '\n');
  if (/\.kiro\/hooks\/.*\.json$/.test(file)) { try { const j = JSON.parse(s); (j.hooks || []).forEach((h) => delete h.enabled); s = JSON.stringify(j); } catch { /* keep text */ } }
  if (/\.kiro\/hooks\/qz-.*\.kiro\.hook$/.test(file)) { try { const j = JSON.parse(s); j.then.prompt = j.then.prompt.replace(/^(approve g[12]|[a-d])\s+because\b[\s\S]*$/i, '$1'); s = JSON.stringify(j); } catch { /* keep text */ } }
  if (/\.kiro\/steering\//.test(file)) s = s.replace(/^inclusion:\s*\w+\s*$/m, 'inclusion: *');
  if (/\.kiro\/agents\/qz-.*\.md$/.test(file)) s = s.replace(/^model:.*$/m, 'model: *');
  return s;
}

function sets() {
  return {
    aws: list('.kiro', (f) => !/\/qz-/.test(f) && !f.endsWith('aidlc-active-memory.md') && !f.includes('/settings/')),
    qz: [
      ...list('.kiro', (f) => /\/qz-/.test(f)),
      ...list('harness', (f) => /\.(js|html)$/.test(f)),
      ...list('plugins', () => true),
      'governance/policy.json', 'governance/definition-of-ready.json', 'governance/redteam.json', 'governance/roles.json', 'governance/flows.json', 'governance/plugins.json', 'governance/languages.json',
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
