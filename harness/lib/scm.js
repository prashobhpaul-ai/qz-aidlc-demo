'use strict';

/*
 * Source-control adapter. Same interface whatever sits behind it:
 *   startBranch · openMergeRequest · diff · approve · merge · release
 *
 * Here: real git on this laptop (branch, commit, merge --no-ff, annotated tag) with the merge-request
 * records kept locally (integrations/scm-local/merge-requests.json), so the demo needs no GitHub/GitLab
 * connection. In a client environment openMergeRequest/approve/merge go to GitHub, GitLab or Bitbucket
 * through their API with the harness's service account; branch, commit and tag stay plain git.
 *
 * Who does what (deck slide 4, tool tiers):
 *   - the harness commits the agents' work to a feature branch and opens the merge request (tier 2, logged)
 *   - only a person approves and merges (tier 3); the guard blocks agents from git merge/tag and from the
 *     console's approve/merge endpoints
 */

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const c = require('./common');

const FILE = path.join(c.ROOT, 'integrations', 'scm-local', 'merge-requests.json');
const BOT = { name: 'qualizeal-harness[bot]', email: 'harness@qualizeal.local' };

function git(args, opts = {}) {
  const r = spawnSync('git', args, { cwd: c.ROOT, encoding: 'utf8', maxBuffer: 20 * 1024 * 1024, ...opts });
  return { ok: r.status === 0, out: (r.stdout || '').trim(), err: (r.stderr || '').trim() };
}
const as = (who) => ['-c', `user.name=${who.name}`, '-c', `user.email=${who.email}`];
const person = (name) => ({ name, email: `${String(name).toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.|\.$/g, '') || 'person'}@qualizeal.local` });

function load() { return c.readJson(FILE, { adapter: 'scm-local (git)', repository: 'qualizeal/qz-assistant', mergeRequests: [], releases: [] }); }
function save(db) { c.writeJson(FILE, db); }
function find(id) { return load().mergeRequests.find((m) => m.id === id) || null; }
function forRun(runId) { return load().mergeRequests.find((m) => m.run === runId) || null; }
function update(id, fn) { const db = load(); const m = db.mergeRequests.find((x) => x.id === id); if (!m) throw new Error(`No merge request ${id}`); fn(m, db); save(db); return m; }

function currentBranch() { return git(['rev-parse', '--abbrev-ref', 'HEAD']).out; }
function slug(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40); }

function startBranch(key, summary) {
  if (!git(['rev-parse', '--is-inside-work-tree']).ok) return { ok: false, reason: 'not a git repository' };
  let base = currentBranch();
  if (base.startsWith('feature/')) { git(['checkout', 'main']); base = currentBranch(); }
  const baseSha = git(['rev-parse', 'HEAD']).out;
  const branch = `feature/${key}-${slug(summary)}`;
  const exists = git(['rev-parse', '--verify', '--quiet', `refs/heads/${branch}`]).ok;
  const r = exists ? git(['checkout', branch]) : git(['checkout', '-b', branch]);
  return { ok: r.ok, branch, base, baseSha, reason: r.ok ? '' : r.err };
}

function commitWork(appRel, message) {
  git(['add', '-A', '--', appRel]);
  if (git(['diff', '--cached', '--quiet', '--', appRel]).ok) return null; // nothing staged
  const r = git([...as(BOT), 'commit', '-q', '-m', message, '--', appRel]);
  if (!r.ok) throw new Error(`commit failed: ${r.err}`);
  return git(['rev-parse', '--short', 'HEAD']).out;
}

function stats(from, to) {
  const files = git(['diff', '--numstat', `${from}..${to}`]).out.split('\n').filter(Boolean).map((l) => {
    const [a, d, p] = l.split('\t');
    return { path: p, additions: Number(a) || 0, deletions: Number(d) || 0 };
  });
  const commits = git(['log', '--format=%h%x09%an%x09%s', `${from}..${to}`]).out.split('\n').filter(Boolean).map((l) => { const [sha, author, subject] = l.split('\t'); return { sha, author, subject }; });
  return { files, commits, additions: files.reduce((a, f) => a + f.additions, 0), deletions: files.reduce((a, f) => a + f.deletions, 0) };
}

function openMergeRequest({ run, issueKey, title, branch, base, baseSha, appRel, traceId, checks }) {
  if (currentBranch() !== branch) git(['checkout', branch]);
  commitWork(appRel, `${issueKey}: ${title}\n\nRun ${run} · trace ${traceId}\nCommitted by the QualiZeal harness after all checks passed.`);
  const st = stats(baseSha, branch);
  const db = load();
  let mr = db.mergeRequests.find((m) => m.run === run);
  if (!mr) {
    const iid = db.mergeRequests.reduce((a, m) => Math.max(a, m.iid || 0), 0) + 1;
    mr = { id: `MR-${iid}`, iid, run, issue: issueKey, createdAt: c.now(), author: BOT.name, approvals: [], status: 'open' };
    db.mergeRequests.push(mr);
  }
  Object.assign(mr, { title: `${issueKey}: ${title}`, source: branch, target: base, baseSha, appRel, headSha: git(['rev-parse', '--short', branch]).out, traceId, checks, ...st, updatedAt: c.now() });
  save(db);
  return mr;
}

function diff(id) {
  const m = find(id);
  if (!m) return '';
  if (m.replayed) return m.diffNote || '';
  const to = m.mergeSha || m.source;
  return git(['diff', `${m.baseSha}..${to}`]).out.slice(0, 400000);
}

function approve(id, by) {
  return update(id, (m) => { if (!m.approvals.find((a) => a.by === by)) m.approvals.push({ by, at: c.now() }); });
}

function merge(id, by) {
  const m = find(id);
  if (!m) throw new Error(`No merge request ${id}`);
  if (m.status === 'merged') return m;
  if (!m.approvals.length) throw new Error('Not approved yet. A person approves first (gate G2).');
  if (currentBranch() !== m.source) git(['checkout', m.source]);
  commitWork(m.appRel || 'apps', `${m.issue}: final changes before merge`);
  const co = git(['checkout', m.target]);
  if (!co.ok) throw new Error(`checkout ${m.target} failed: ${co.err}`);
  const r = git([...as(person(by)), 'merge', '--no-ff', m.source, '-m', `Merge ${m.id}: ${m.title}\n\nApproved by ${m.approvals.map((a) => a.by).join(', ')}. Merged by ${by}.`]);
  if (!r.ok) { git(['merge', '--abort']); throw new Error(`merge failed: ${r.err || r.out}`); }
  const mergeSha = git(['rev-parse', '--short', 'HEAD']).out;
  return update(id, (x) => { x.status = 'merged'; x.mergedBy = by; x.mergedAt = c.now(); x.mergeSha = mergeSha; Object.assign(x, stats(x.baseSha, mergeSha)); });
}

function nextVersion() {
  const tags = git(['tag', '-l', 'v1.*']).out.split('\n').filter(Boolean);
  const db = load();
  const minors = [...tags, ...db.releases.map((r) => r.version)].map((t) => Number((t.match(/^v1\.(\d+)/) || [])[1] || 0));
  return `v1.${Math.max(0, ...minors) + 1}.0`;
}

function release(id, by, notes) {
  const m = find(id);
  if (!m || m.status !== 'merged') throw new Error('Release needs a merged merge request.');
  if (m.release) return m.release;
  const version = nextVersion();
  const r = git([...as(person(by)), 'tag', '-a', version, m.mergeSha, '-m', `${version}: ${m.title}\n\n${notes || ''}`]);
  if (!r.ok) throw new Error(`tag failed: ${r.err}`);
  const rel = { version, mr: m.id, issue: m.issue, sha: m.mergeSha, at: c.now(), by, environment: 'local (laptop)' };
  update(id, (x, db) => { x.release = rel; db.releases.push(rel); });
  return rel;
}

module.exports = { FILE, BOT, git, load, find, forRun, currentBranch, startBranch, openMergeRequest, diff, approve, merge, release, nextVersion };
