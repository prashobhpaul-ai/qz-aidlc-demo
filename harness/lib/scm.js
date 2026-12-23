'use strict';

// Source-control adapter: real git on this machine, pull requests on GitHub.
//   - branches, commits and tags are git, made by the harness under its own identity (qualizeal-harness)
//   - the feature branch is pushed and the pull request opened through GitHub, with the token in .env.github
//   - comments on the pull request come from the harness (the agents' write-ups, the approval, the run summary)
//   - only feature/* branches are ever pushed; main is published once by a person and merged only by people
// .env.github: QZ_GITHUB_TOKEN=<fine-grained token, owner's repositories: Administration RW (creates the repo once),
//                                Contents RW, Pull requests RW>
//              QZ_GITHUB_REPO=<owner>/<name>      (optional for GitHub Enterprise: QZ_GITHUB_API, QZ_GITHUB_GIT)

const c = require('./common');

let secrets = [];
const mask = (s) => secrets.reduce((t, x) => (x ? t.split(x).join('***') : t), String(s || ''));

function gh() {
  const e = { ...c.loadEnvFile('.env.github'), ...Object.fromEntries(Object.entries(process.env).filter(([k]) => k.startsWith('QZ_GITHUB_'))) };
  if (!e.QZ_GITHUB_TOKEN || !e.QZ_GITHUB_REPO) return null;
  const cfg = {
    token: e.QZ_GITHUB_TOKEN, repo: e.QZ_GITHUB_REPO,
    api: (e.QZ_GITHUB_API || 'https://api.github.com').replace(/\/$/, ''),
    gitBase: (e.QZ_GITHUB_GIT || 'https://github.com').replace(/\/$/, ''),
    // One GitHub account for the demo: the harness opens the PR with it and the person merges with it. The human
    // decision is still Gate 2; the release records that GitHub-level separation was not available.
    // Default for the demo: one account. Set QZ_GITHUB_SINGLE_ACCOUNT=false when a separate reviewer account merges.
    singleAccount: !/^(0|false|no)$/i.test(e.QZ_GITHUB_SINGLE_ACCOUNT || 'true'),
  };
  cfg.basic = Buffer.from(`x-access-token:${cfg.token}`).toString('base64');
  cfg.owner = cfg.repo.split('/')[0];
  cfg.remote = `${cfg.gitBase}/${cfg.repo}.git`;
  secrets = [cfg.token, cfg.basic];
  return cfg;
}

function git(args) { const r = c.git(args); return { ...r, err: mask(r.err) }; }
const asBot = ['-c', `user.name=${c.BOT.name}`, '-c', `user.email=${c.BOT.email}`];
function authGit(cfg, args) { return git(['-c', 'credential.helper=', '-c', `http.extraheader=AUTHORIZATION: basic ${cfg.basic}`, ...args]); }

async function api(cfg, method, p, body) {
  let res;
  try {
    res = await fetch(cfg.api + p, { method, headers: { Authorization: `Bearer ${cfg.token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': c.HARNESS_ID, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  } catch (e) { return { ok: false, status: 0, data: { message: `cannot reach ${cfg.api}: ${e.cause?.code || e.message}` } }; }
  const text = await res.text();
  let data = null; try { data = text ? JSON.parse(text) : null; } catch { data = { message: text.slice(0, 300) }; }
  return { ok: res.ok, status: res.status, data };
}
const why = (r) => mask(`${r.status} ${(r.data && r.data.message) || ''}${r.data && r.data.errors ? ` (${r.data.errors.map((e) => e.message || e.code).join('; ')})` : ''}`);

const currentBranch = () => git(['rev-parse', '--abbrev-ref', 'HEAD']).out;
const sha = (ref = 'HEAD', short = false) => git(['rev-parse', ...(short ? ['--short'] : []), ref]).out;
function dirty(paths = []) { return git(['status', '--porcelain', '--', ...paths]).out.split('\n').filter(Boolean); }
const slug = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

function featureOnly(branch) {
  if (!/^feature\/[A-Za-z0-9._/-]+$/.test(branch || '')) c.fail(`Refusing to push "${branch}". The harness pushes feature/* branches only; main is published by a person.`);
}

function startBranch(key, summary) {
  if (!git(['rev-parse', '--is-inside-work-tree']).ok) c.fail('This folder is not a git repository yet. Type PREP DEMO: it sets up git and GitHub.');
  const branch = `feature/${key}-${slug(summary)}`;
  let cur = currentBranch();
  if (cur !== 'main' && cur !== branch) {
    const co = git(['checkout', 'main']);
    if (!co.ok) c.fail(`Could not switch to main to start the run: ${co.err}`);
    cur = 'main';
  }
  const baseSha = sha('main');
  const exists = git(['rev-parse', '--verify', '--quiet', `refs/heads/${branch}`]).ok;
  if (cur !== branch) {
    const r = exists ? git(['checkout', branch]) : git(['checkout', '-b', branch]);
    if (!r.ok) c.fail(`Could not create ${branch}: ${r.err}`);
  }
  return { branch, base: 'main', baseSha };
}

function commitWork(paths, message) {
  git(['add', '-A', '--', ...paths]);
  if (git(['diff', '--cached', '--quiet']).ok) return null;
  const r = git([...asBot, 'commit', '-q', '-m', message]);
  if (!r.ok) c.fail(`commit failed: ${r.err}`);
  return sha('HEAD', true);
}

function stats(from, to) {
  const files = git(['diff', '--numstat', `${from}..${to}`]).out.split('\n').filter(Boolean).map((l) => { const [a, d, p] = l.split('\t'); return { path: p, additions: Number(a) || 0, deletions: Number(d) || 0 }; });
  const commits = git(['log', '--format=%h%x09%s', `${from}..${to}`]).out.split('\n').filter(Boolean).map((l) => { const [h, s] = l.split('\t'); return { sha: h, subject: s }; });
  return { files, commits, additions: files.reduce((a, f) => a + f.additions, 0), deletions: files.reduce((a, f) => a + f.deletions, 0) };
}

function pushFeature(cfg, branch) {
  featureOnly(branch);
  // Force is limited to the harness's own feature branch, so a branch left over from a rehearsal cannot block a run.
  const r = authGit(cfg, ['push', cfg.remote, `+refs/heads/${branch}:refs/heads/${branch}`]);
  if (!r.ok) c.fail(`push of ${branch} to ${cfg.repo} failed: ${r.err}`);
}

async function openOrUpdatePR(cfg, { branch, base, title, body }) {
  pushFeature(cfg, branch);
  // The account may have been renamed since .env.github was written; GitHub's search by branch needs today's owner.
  const repo = await api(cfg, 'GET', `/repos/${cfg.repo}`);
  const owner = (repo.ok && repo.data.owner && repo.data.owner.login) || cfg.owner;
  const existing = await api(cfg, 'GET', `/repos/${cfg.repo}/pulls?state=open&head=${encodeURIComponent(`${owner}:${branch}`)}`);
  if (existing.ok && Array.isArray(existing.data) && existing.data.length) {
    const pr = existing.data[0];
    const u = await api(cfg, 'PATCH', `/repos/${cfg.repo}/pulls/${pr.number}`, { title, body });
    if (!u.ok) c.fail(`could not update pull request #${pr.number}: ${why(u)}`);
    return { number: pr.number, url: pr.html_url, author: pr.user && pr.user.login, reused: true };
  }
  const made = await api(cfg, 'POST', `/repos/${cfg.repo}/pulls`, { title, head: branch, base, body, maintainer_can_modify: false });
  if (!made.ok) c.fail(`could not open the pull request: ${why(made)}`);
  return { number: made.data.number, url: made.data.html_url, author: made.data.user && made.data.user.login, reused: false };
}

// The account behind the connection, as GitHub reports it.
async function user(cfg) {
  const r = await api(cfg, 'GET', '/user');
  return r.ok && r.data && r.data.login ? { login: r.data.login } : { login: '', error: why(r) };
}

async function comment(cfg, number, body) {
  const r = await api(cfg, 'POST', `/repos/${cfg.repo}/issues/${number}/comments`, { body });
  if (!r.ok) c.fail(`could not comment on #${number}: ${why(r)}`);
  return r.data.html_url;
}

async function pr(cfg, number) {
  const r = await api(cfg, 'GET', `/repos/${cfg.repo}/pulls/${number}`);
  if (!r.ok) c.fail(`cannot read pull request #${number}: ${why(r)}`);
  const rv = await api(cfg, 'GET', `/repos/${cfg.repo}/pulls/${number}/reviews?per_page=100`);
  const d = r.data;
  return {
    number, url: d.html_url, state: d.state, merged: !!d.merged, author: d.user && d.user.login,
    mergedBy: d.merged_by && d.merged_by.login, mergedAt: d.merged_at, mergeCommit: d.merge_commit_sha, mergeableState: d.mergeable_state,
    approvals: rv.ok ? rv.data.filter((x) => x.state === 'APPROVED').map((x) => ({ by: x.user.login, at: x.submitted_at })) : [],
  };
}

// After a person merged on GitHub: local main follows GitHub main exactly (fast-forward only).
function syncMain(cfg, base = 'main') {
  const f = authGit(cfg, ['fetch', '--no-tags', cfg.remote, `+refs/heads/${base}:refs/remotes/github/${base}`]);
  if (!f.ok) c.fail(`fetch of ${base} from ${cfg.repo} failed: ${f.err}`);
  const co = git(['checkout', base]);
  if (!co.ok) c.fail(`checkout ${base} failed: ${co.err}`);
  const ff = git(['merge', '--ff-only', `refs/remotes/github/${base}`]);
  if (!ff.ok) c.fail(`local ${base} cannot fast-forward to GitHub ${base}: it has commits GitHub does not. ${ff.err}`);
  return sha('HEAD', true);
}

function nextVersion() {
  const tags = git(['tag', '--list', 'v*']).out.split('\n').filter(Boolean).map((t) => t.match(/^v(\d+)\.(\d+)\.(\d+)$/)).filter(Boolean).map((m) => [Number(m[1]), Number(m[2]), Number(m[3])]);
  if (!tags.length) return 'v1.1.0';
  tags.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
  const [M, m] = tags[tags.length - 1];
  return `v${M}.${m + 1}.0`;
}

async function tag(cfg, version, message) {
  const t = git([...asBot, 'tag', '-a', version, '-m', message]);
  if (!t.ok && !/already exists/.test(t.err)) c.fail(`tag ${version} failed: ${t.err}`);
  const full = sha('HEAD');
  if (cfg) {
    const r = await api(cfg, 'POST', `/repos/${cfg.repo}/git/refs`, { ref: `refs/tags/${version}`, sha: full });
    if (!r.ok && r.status !== 422) return { version, sha: full.slice(0, 7), remote: `not created on GitHub (${why(r)})` };
  }
  return { version, sha: full.slice(0, 7), remote: cfg ? 'created on GitHub' : 'local only' };
}

async function close(cfg, number, branch) {
  if (number) await api(cfg, 'PATCH', `/repos/${cfg.repo}/pulls/${number}`, { state: 'closed' });
  featureOnly(branch);
  const d = await api(cfg, 'DELETE', `/repos/${cfg.repo}/git/refs/heads/${branch.split('/').map(encodeURIComponent).join('/')}`);
  return d.ok || d.status === 422;
}

// ---- people-only setup, run from PREP DEMO / RESET DEMO (never from an agent: the guard refuses those scripts) ----

const TOKEN_HELP = 'Token: github.com > Settings > Developer settings > Fine-grained tokens > Generate new token. Resource owner: the account in QZ_GITHUB_REPO. Repository access: All repositories. Permissions: Administration Read and write, Contents Read and write, Pull requests Read and write. Paste it into .env.github as QZ_GITHUB_TOKEN and type PREP DEMO again.';

// Creates the private repository if it does not exist yet. Returns a line for the person.
async function ensureRepo(cfg) {
  const repo = await api(cfg, 'GET', `/repos/${cfg.repo}`);
  if (repo.ok) return `GitHub repository ${cfg.repo} is there (${repo.data.private ? 'private' : 'public'}).`;
  if (repo.status === 0) c.fail(`Cannot reach GitHub (${why(repo)}). Check the internet connection and type PREP DEMO again.`);
  if (repo.status !== 404) c.fail(`Cannot read ${cfg.repo}: ${why(repo)}. ${TOKEN_HELP}`);
  const me = await api(cfg, 'GET', '/user');
  if (!me.ok) c.fail(`The token in .env.github is not accepted (${why(me)}). ${TOKEN_HELP}`);
  const name = cfg.repo.split('/')[1];
  const body = { name, private: true, auto_init: false, has_wiki: false, description: 'QualiZeal AI-DLC on Claude Code: one Jira story to a merged pull request, with agents, gates and a guard' };
  const made = me.data.login.toLowerCase() === cfg.owner.toLowerCase()
    ? await api(cfg, 'POST', '/user/repos', body)
    : await api(cfg, 'POST', `/orgs/${cfg.owner}/repos`, body);
  if (!made.ok) c.fail(`Could not create ${cfg.repo} (${why(made)}). ${TOKEN_HELP}`);
  return `GitHub repository ${cfg.repo} created (private).`;
}

// Publishes local main to GitHub, fast-forward only. Never forced: if GitHub main has commits this folder does not,
// local main follows GitHub instead; if they have diverged, it stops and says so.
async function publishMain(cfg) {
  const br = await api(cfg, 'GET', `/repos/${cfg.repo}/branches/main`);
  const local = sha('main');
  if (br.ok && br.data.commit.sha === local) return `main on GitHub matches this folder (${local.slice(0, 7)}).`;
  let note = '';
  if (br.ok) {
    // Branch only: the release tags already exist on both sides, and git refuses to re-fetch an existing tag.
    const f = authGit(cfg, ['fetch', '--no-tags', cfg.remote, '+refs/heads/main:refs/remotes/github/main']);
    if (!f.ok) c.fail(`fetch of main from ${cfg.repo} failed: ${f.err}`);
    const remote = br.data.commit.sha;
    if (git(['merge-base', '--is-ancestor', local, remote]).ok) return `main brought up to GitHub main (${syncMain(cfg, 'main')}).`;
    if (!git(['merge-base', '--is-ancestor', remote, local]).ok) {
      // The repository already holds an earlier, unrelated history (for example an earlier version of this demo).
      // Keep that history and add this folder's files on top as one commit, so the push is a plain fast-forward.
      if (git(['merge-base', local, remote]).ok) c.fail(`main in this folder and main on GitHub have diverged (${local.slice(0, 7)} vs ${remote.slice(0, 7)}). Nothing was pushed.`);
      git(['reset', '-q', '--soft', remote]);
      const cm = git(['commit', '-q', '--allow-empty', '-m', 'QualiZeal AI-DLC demo: this version replaces the earlier contents', '-m', `Earlier history kept; files are now those of this folder (was ${local.slice(0, 7)} locally).`]);
      if (!cm.ok) c.fail(`could not add this folder on top of GitHub main: ${cm.err}`);
      note = ' on top of the earlier history (nothing was overwritten by force)';
    }
  }
  const p = authGit(cfg, ['push', cfg.remote, 'refs/heads/main:refs/heads/main']);
  if (!p.ok) c.fail(`push of main to ${cfg.repo} failed: ${p.err}`);
  return `main published to GitHub (${sha('main', true)})${note}.`;
}

async function doctor() {
  const cfg = gh();
  const rows = [];
  const row = (status, name, detail) => rows.push({ status, name, detail: mask(detail) });
  if (!cfg) { row('FAIL', 'GitHub connection', '.env.github is missing: QZ_GITHUB_TOKEN and QZ_GITHUB_REPO'); return { rows, cfg: null }; }
  row(git(['check-ignore', '-q', '.env.github']).ok ? 'ok' : 'FAIL', '.env.github git-ignored', git(['check-ignore', '-q', '.env.github']).ok ? 'yes' : 'NOT ignored: add .env.github to .gitignore first');
  const me = await api(cfg, 'GET', '/user');
  row(me.ok ? 'ok' : 'note', 'token owner', me.ok ? `${me.data.login} (pull requests are opened as this account)` : `not readable with this token (${why(me)})`);
  const repo = await api(cfg, 'GET', `/repos/${cfg.repo}`);
  if (!repo.ok) row('FAIL', 'repository', `${cfg.repo}: ${why(repo)}`);
  else row(repo.data.permissions && repo.data.permissions.push ? 'ok' : 'FAIL', 'repository', `${cfg.repo} (${repo.data.private ? 'private' : 'public'}), push ${repo.data.permissions && repo.data.permissions.push ? 'allowed' : 'NOT allowed'}`);
  const br = await api(cfg, 'GET', `/repos/${cfg.repo}/branches/main`);
  if (!br.ok) row('FAIL', 'main on GitHub', br.status === 404 ? 'not there yet: type PREP DEMO (it publishes main)' : why(br));
  else {
    if (cfg.singleAccount) row('ok', 'merge account', 'single account: the person merges with the same account that opens the PR; Gate 2 is the human approval');
    else row(br.data.protected ? 'ok' : 'warn', 'main protected', br.data.protected ? 'yes: GitHub blocks direct pushes and unreviewed merges' : 'no: add a branch rule (pull request + 1 approval) so the PR shows "Review required"');
    const local = git(['rev-parse', 'main']);
    row(local.ok && local.out === br.data.commit.sha ? 'ok' : 'FAIL', 'local main = GitHub main', local.ok && local.out === br.data.commit.sha ? local.out.slice(0, 7) : `local ${local.ok ? local.out.slice(0, 7) : '(none)'} vs GitHub ${br.data.commit.sha.slice(0, 7)}: type PREP DEMO`);
  }
  return { rows, cfg, login: me.ok ? me.data.login : '' };
}

module.exports = { user, ensureRepo, publishMain, TOKEN_HELP, gh, git, currentBranch, sha, dirty, startBranch, commitWork, stats, pushFeature, openOrUpdatePR, comment, pr, syncMain, nextVersion, tag, close, doctor, featureOnly, mask };
