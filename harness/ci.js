'use strict';

// GitHub Actions re-check of a pull request (.github/workflows/qz-governance.yml): the change has no secrets or code
// policy hits, the pull request carries the description and evidence the harness writes, and AWS AI-DLC's files and
// the harness are unchanged. Writes GitHub annotations; exits 1 on any failure.

const c = require('./lib/common');
const extensions = require('./lib/extensions');
const integrity = require('./lib/integrity');
const authorship = require('./lib/authorship');

const base = process.env.BASE_SHA || 'origin/main';
const body = process.env.PR_BODY || '';
const pol = c.config('policy.json');
const rules = extensions.codePolicy(pol.codePolicy);
const results = [];
const add = (name, ok, detail) => { results.push({ name, ok, detail }); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${detail}`); if (!ok) console.log(`::error title=${name}::${detail}`); };

const added = c.git(['diff', '-U0', `${base}...HEAD`, '--', 'apps']).out.split('\n').filter((l) => l.startsWith('+') && !l.startsWith('+++')).map((l) => l.slice(1));
const secrets = pol.secrets.filter((s) => added.some((l) => new RegExp(s.match).test(l))).map((s) => s.id);
add('secrets', !secrets.length, secrets.length ? secrets.join(', ') : `${added.length} added lines, none look like a secret`);
const policy = rules.filter((r) => added.some((l) => new RegExp(r.match).test(l))).map((r) => r.id);
add('code policy', !policy.length, policy.length ? policy.join(', ') : 'no eval, process spawning, skipped tests or external calls');

const changed = c.git(['diff', '--name-only', '--diff-filter=d', `${base}...HEAD`, '--', 'apps']).out.split('\n').filter(Boolean);
const unsigned = authorship.problems(changed);
add('owner line', !unsigned.length, unsigned.length ? unsigned.join('; ') : `every changed script names its owner on line 1 (${changed.length} files)`);

const sections = ['## Summary', '## What changed', '## How I tested'].filter((h) => !body.includes(h));
add('pull request description', !sections.length, sections.length ? `missing ${sections.join(', ')}` : 'summary, changes and testing described');
add('harness evidence', /QZ-Run:\s*\S+/.test(body) && /Gate 1/.test(body), /QZ-Run:/.test(body) ? 'run id, gate and checks recorded in the PR' : 'no QZ-Run evidence block: was this PR opened by the harness?');

const integ = integrity.check();
add('framework integrity', integ.ok, integ.detail);

process.exitCode = results.every((r) => r.ok) ? 0 : 1;
