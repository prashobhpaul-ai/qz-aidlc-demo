'use strict';

// The seal: what a person approved is what gets released. At Gate 2 the harness records the commit and git's own content
// id for every file in the change. After the merge it compares main with that record. A file that was changed, added or
// dropped after the approval stops the release, and the person is told which one.

const path = require('node:path');
const c = require('./common');
const audit = require('./audit');

const file = (runId) => path.join(c.runDir(runId), 'seal.json');
const git = (args) => c.git(args).out;

// path -> content id at a commit; a deleted file is recorded as deleted.
function contents(base, commit) {
  const out = {};
  for (const f of git(['diff', '--name-only', '--no-renames', base, commit]).split('\n').filter(Boolean)) out[f] = idOf(commit, f);
  return out;
}
function idOf(commit, f) { const r = c.git(['rev-parse', '--verify', '--quiet', `${commit}:${f}`]); return r.ok ? r.out : 'deleted'; }
const digestOf = (files) => c.sha256(Object.keys(files).sort().map((f) => `${f}\0${files[f]}\n`).join(''));

function make(run, by) {
  const commit = git(['rev-parse', run.branch]);
  const files = contents(run.baseSha, commit);
  const s = { run: run.runId, at: c.now(), by, base: run.baseSha, commit, short: commit.slice(0, 7), count: Object.keys(files).length, digest: digestOf(files), files };
  c.writeJson(file(run.runId), s);
  audit.append('change.sealed', { run: run.runId, by, commit, files: s.count, digest: s.digest });
  return s;
}

// merged: a commit on main that contains the merge. Works for a merge commit, a squash or a rebase, because it compares
// contents and not commit ids.
function verify(run, merged) {
  const s = c.readJson(file(run.runId));
  if (!s) return { ok: false, detail: 'no seal was made at Gate 2', changed: [] };
  if (digestOf(s.files) !== s.digest) return { ok: false, detail: 'the seal itself was altered', changed: [] };
  const now = contents(run.baseSha, merged);
  const changed = [...new Set([...Object.keys(s.files), ...Object.keys(now)])].filter((f) => idOf(merged, f) !== (s.files[f] || idOf(run.baseSha, f)));
  const ok = !changed.length;
  audit.append(ok ? 'seal.verified' : 'seal.broken', { run: run.runId, merged, digest: s.digest, changed: changed.slice(0, 20) });
  return { ok, seal: s, changed, detail: ok ? `${s.count} of ${s.count} files are exactly what was approved (digest ${s.digest.slice(0, 12)})` : `changed after the approval: ${changed.slice(0, 5).join(', ')}` };
}

module.exports = { make, verify, load: (runId) => c.readJson(file(runId)) };
