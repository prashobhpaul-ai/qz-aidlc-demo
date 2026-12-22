'use strict';

// Work-tracker adapter. One interface, two backends:
//   jira-cloud  your Jira, through its REST API, when .env.jira exists (JIRA_BASE_URL, JIRA_EMAIL, JIRA_API_TOKEN, JIRA_PROJECT)
//   jira-local  a stand-in file (integrations/jira-local/issues.json), so the demo runs with no connection
// Interface: info() · get(key) · transition(key, status) · comment(key, text) · link(key, url, title) · ensure(workItem)
// Every comment and link the harness creates is noted in observability/jira-ledger.json, so `demo/reset.js` can take
// exactly those back out and nothing a person wrote.

const path = require('node:path');
const c = require('./common');

// The tracked file is the seed; the live board is a copy under observability/ (git-ignored), so a run never dirties git.
const SEED = path.join(c.ROOT, 'integrations', 'jira-local', 'issues.json');
const LOCAL = path.join(c.OBS, 'jira-local.json');
const LEDGER = path.join(c.OBS, 'jira-ledger.json');

// .env.jira: JIRA_BASE_URL, JIRA_EMAIL, JIRA_API_TOKEN, JIRA_PROJECT. Earlier and common names are accepted too.
const ALIASES = {
  JIRA_BASE_URL: ['JIRA_BASE_URL', 'JIRA_URL', 'JIRA_SITE', 'JIRA_HOST', 'JIRA_DOMAIN', 'ATLASSIAN_URL', 'ATLASSIAN_SITE'],
  JIRA_EMAIL: ['JIRA_EMAIL', 'JIRA_USER', 'JIRA_USERNAME', 'JIRA_USER_EMAIL', 'ATLASSIAN_EMAIL', 'ATLASSIAN_USER'],
  JIRA_API_TOKEN: ['JIRA_API_TOKEN', 'JIRA_TOKEN', 'JIRA_API_KEY', 'JIRA_PAT', 'ATLASSIAN_API_TOKEN', 'ATLASSIAN_TOKEN'],
  JIRA_PROJECT: ['JIRA_PROJECT', 'JIRA_PROJECT_KEY', 'JIRA_KEY'],
};
function env() {
  const raw = c.loadEnvFile('.env.jira');
  const e = {};
  for (const [k, names] of Object.entries(ALIASES)) { const hit = names.find((n) => raw[n]); if (hit) e[k] = raw[hit]; }
  if (e.JIRA_BASE_URL) {
    let u = e.JIRA_BASE_URL.trim();
    if (!/^https?:\/\//i.test(u)) u = `https://${u}`;
    const m = u.match(/^(https?:\/\/[^/]+)/i); if (m) u = m[1];   // a pasted board URL becomes the site URL
    e.JIRA_BASE_URL = u;
  }
  return e;
}
// Why the harness is not using real Jira, in names only (never values).
function whyLocal() {
  if (!c.exists('.env.jira')) return 'no .env.jira file';
  const raw = c.loadEnvFile('.env.jira'); const e = env();
  const missing = ['JIRA_BASE_URL', 'JIRA_EMAIL', 'JIRA_API_TOKEN'].filter((k) => !filled(e[k]));
  return missing.length ? `.env.jira has no usable ${missing.join(', ')} (names found: ${Object.keys(raw).join(', ') || 'none'})` : '';
}
// Real Jira only when all three values are filled in; the example placeholders count as not filled in.
const filled = (v) => !!v && !/your-site|paste-the-token-here|you@qualizeal\.com/i.test(v);
function mode() { const e = env(); return filled(e.JIRA_BASE_URL) && filled(e.JIRA_EMAIL) && filled(e.JIRA_API_TOKEN) ? 'jira-cloud' : 'jira-local'; }
function info() { const e = env(); return mode() === 'jira-cloud' ? { mode: 'jira-cloud', base: e.JIRA_BASE_URL.replace(/\/$/, ''), project: e.JIRA_PROJECT || 'AID' } : { mode: 'jira-local', base: 'observability/jira-local.json', project: 'AID' }; }
function browseUrl(key) { const i = info(); return i.mode === 'jira-cloud' ? `${i.base}/browse/${key}` : `jira-local:${key}`; }
function note(entry) { const l = c.readJson(LEDGER, []); l.push({ ...entry, at: c.now() }); c.writeJson(LEDGER, l); }

// ---------- Atlassian Document Format (Jira Cloud's rich text) ----------
function adf(text) {
  const content = [];
  const blocks = String(text).split(/\n{2,}/);
  for (const b of blocks) {
    const lines = b.split('\n').filter((l) => l.trim());
    if (!lines.length) continue;
    if (lines.every((l) => /^\s*[-*]\s+/.test(l))) {
      content.push({ type: 'bulletList', content: lines.map((l) => ({ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: l.replace(/^\s*[-*]\s+/, '') }] }] })) });
    } else if (/^#{1,3}\s/.test(lines[0]) && lines.length === 1) {
      content.push({ type: 'heading', attrs: { level: Math.min(3, lines[0].match(/^#+/)[0].length + 1) }, content: [{ type: 'text', text: lines[0].replace(/^#+\s*/, '') }] });
    } else {
      const inl = [];
      lines.forEach((l, i) => { if (i) inl.push({ type: 'hardBreak' }); inl.push({ type: 'text', text: l }); });
      content.push({ type: 'paragraph', content: inl });
    }
  }
  return { type: 'doc', version: 1, content: content.length ? content : [{ type: 'paragraph', content: [{ type: 'text', text: ' ' }] }] };
}
function adfText(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (node.type === 'text') return node.text || '';
  if (node.type === 'hardBreak') return '\n';
  const inner = (node.content || []).map(adfText).join(node.type === 'doc' || node.type === 'bulletList' ? '\n' : '');
  return node.type === 'paragraph' || node.type === 'heading' || node.type === 'listItem' ? `${inner}\n` : inner;
}

// ---------- jira-cloud ----------
async function api(method, p, body) {
  const e = env();
  const res = await fetch(`${e.JIRA_BASE_URL.replace(/\/$/, '')}${p}`, {
    method,
    headers: { Authorization: `Basic ${Buffer.from(`${e.JIRA_EMAIL}:${e.JIRA_API_TOKEN}`).toString('base64')}`, Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null; try { data = text ? JSON.parse(text) : null; } catch { data = { message: text.slice(0, 300) }; }
  if (!res.ok) throw new Error(`Jira ${method} ${p}: ${res.status} ${(data && (data.errorMessages || []).join('; ')) || (data && data.message) || ''}`);
  return data;
}

// ---------- jira-local ----------
function localDb() { return c.readJson(LOCAL, null) || c.readJson(SEED, { project: { key: 'AID' }, issues: [] }); }
function localSave(db) { c.writeJson(LOCAL, db); }
function localIssue(db, key) { return db.issues.find((i) => i.key === key); }

// ---------- interface ----------
async function get(key) {
  if (mode() === 'jira-cloud') {
    const d = await api('GET', `/rest/api/3/issue/${encodeURIComponent(key)}?fields=summary,status,description,reporter`);
    return { key: d.key, summary: d.fields.summary, status: d.fields.status && d.fields.status.name, reporter: d.fields.reporter && d.fields.reporter.displayName, description: adfText(d.fields.description).trim(), url: browseUrl(key) };
  }
  const i = localIssue(localDb(), key);
  if (!i) return null;
  return { key: i.key, summary: i.summary, status: i.status, reporter: i.reporter, description: i.description || '', url: browseUrl(key) };
}

async function transition(key, status) {
  if (mode() === 'jira-cloud') {
    const cur = await get(key);
    if (cur && cur.status && cur.status.toLowerCase() === status.toLowerCase()) return { ok: true, from: cur.status, to: status, already: true };
    const t = await api('GET', `/rest/api/3/issue/${encodeURIComponent(key)}/transitions`);
    const hit = (t.transitions || []).find((x) => (x.to && x.to.name.toLowerCase() === status.toLowerCase()) || x.name.toLowerCase() === status.toLowerCase());
    if (!hit) return { ok: false, from: cur && cur.status, to: status, reason: `no "${status}" transition on this board (columns: ${(t.transitions || []).map((x) => x.to.name).join(', ')})` };
    await api('POST', `/rest/api/3/issue/${encodeURIComponent(key)}/transitions`, { transition: { id: hit.id } });
    return { ok: true, from: cur && cur.status, to: hit.to.name };
  }
  const db = localDb(); const i = localIssue(db, key);
  if (!i) return { ok: false, reason: `no issue ${key}` };
  if (i.status === status) return { ok: true, from: status, to: status, already: true };
  const from = i.status; i.status = status; (i.history = i.history || []).push({ from, to: status, at: c.now(), by: c.HARNESS_ID }); localSave(db);
  return { ok: true, from, to: status };
}

async function comment(key, text) {
  if (mode() === 'jira-cloud') {
    const d = await api('POST', `/rest/api/3/issue/${encodeURIComponent(key)}/comment`, { body: adf(text) });
    note({ key, comment: d.id });
    return d.id;
  }
  const db = localDb(); const i = localIssue(db, key);
  if (!i) return null;
  const id = `c${Date.now()}${Math.floor(Math.random() * 1000)}`;
  (i.comments = i.comments || []).push({ id, author: c.HARNESS_ID, body: text, at: c.now() }); localSave(db);
  note({ key, comment: id });
  return id;
}

async function link(key, url, title) {
  if (mode() === 'jira-cloud') {
    const d = await api('POST', `/rest/api/3/issue/${encodeURIComponent(key)}/remotelink`, { object: { url, title } });
    note({ key, link: d.id });
    return d.id;
  }
  const db = localDb(); const i = localIssue(db, key);
  if (!i) return null;
  const id = `l${Date.now()}`;
  (i.links = i.links || []).push({ id, url, title }); localSave(db);
  note({ key, link: id });
  return id;
}

// Make sure the Jira issue exists and carries the work item's text (used by `jira seed`).
async function ensure(wi) {
  const description = wi.raw.replace(/^---\n[\s\S]*?\n---\n?/, '').trim();
  if (mode() === 'jira-cloud') {
    let cur = null;
    try { cur = await get(wi.key); } catch (e) { if (!/404/.test(e.message)) throw e; }
    if (cur) {
      const sameText = cur.description && cur.description.replace(/\s+/g, ' ').trim() === adfText(adf(description)).replace(/\s+/g, ' ').trim();
      if (!sameText || cur.summary !== wi.summary) {
        await api('PUT', `/rest/api/3/issue/${encodeURIComponent(wi.key)}`, { fields: { summary: wi.summary, description: adf(description) } });
        return { key: wi.key, action: 'updated', status: cur.status };
      }
      return { key: wi.key, action: 'up to date', status: cur.status };
    }
    // Missing: create it. Jira numbers new issues itself, so the key matches only if the project's counter is there.
    const fields = { project: { key: info().project }, summary: wi.summary, description: adf(description) };
    let made = null;
    for (const type of ['Story', 'Task']) {
      try { made = await api('POST', '/rest/api/3/issue', { fields: { ...fields, issuetype: { name: type } } }); break; } catch (e) { if (type === 'Task') throw e; }
    }
    if (made.key !== wi.key) return { key: wi.key, action: `created as ${made.key}, not ${wi.key}: rename work-items/${wi.key}-*.md to ${made.key} or create ${wi.key} in Jira`, status: 'To Do' };
    return { key: wi.key, action: 'created', status: 'To Do' };
  }
  const db = localDb();
  let i = localIssue(db, wi.key);
  if (!i) { i = { key: wi.key, summary: wi.summary, status: wi.labels.includes('done') ? 'Done' : 'To Do', reporter: wi.requester, description, comments: [], links: [], history: [] }; db.issues.push(i); localSave(db); return { key: wi.key, action: 'created (local)', status: i.status }; }
  i.summary = wi.summary; i.description = description; localSave(db);
  return { key: wi.key, action: 'up to date (local)', status: i.status };
}

// Creates a new issue from a story and puts it in the running sprint, so it shows on the board (used by `jira new`).
async function create(story) {
  if (mode() === 'jira-cloud') {
    const fields = { project: { key: info().project }, summary: story.summary, description: adf(story.description) };
    let made = null;
    for (const type of ['Story', 'Task']) {
      try { made = await api('POST', '/rest/api/3/issue', { fields: { ...fields, issuetype: { name: type } } }); break; } catch (e) { if (type === 'Task') throw e; }
    }
    let sprint = '';
    try {
      const boards = (await api('GET', `/rest/agile/1.0/board?projectKeyOrId=${encodeURIComponent(info().project)}`)).values || [];
      for (const b of boards) {
        if (b.type === 'kanban') continue; // no sprints there; team-managed boards report "simple"
        const s = ((await api('GET', `/rest/agile/1.0/board/${b.id}/sprint?state=active`).catch(() => ({}))).values || [])[0];
        if (s) { await api('POST', `/rest/agile/1.0/sprint/${s.id}/issue`, { issues: [made.key] }); sprint = s.name; break; }
      }
    } catch (e) { sprint = `not added to a sprint (${e.message.slice(0, 80)})`; }
    return { key: made.key, status: 'To Do', sprint, url: browseUrl(made.key) };
  }
  const db = localDb();
  const key = `${info().project}-${Math.max(0, ...db.issues.map((i) => Number(i.key.split('-')[1]) || 0)) + 1}`;
  db.issues.push({ key, summary: story.summary, status: 'To Do', reporter: story.requester, description: story.description, comments: [], links: [], history: [] });
  localSave(db);
  return { key, status: 'To Do', sprint: 'local board', url: browseUrl(key) };
}

// Before a take: removes every comment the Jira account behind .env.jira wrote on the story (the harness posts as that
// account, so this includes comments from earlier takes and earlier versions of the demo) and every web link on it.
// Comments by other people are left alone. Used by demo/jira-ready.js for the stories that are shown live.
async function cleanStory(key) {
  if (mode() === 'jira-cloud') {
    const me = await api('GET', '/rest/api/3/myself');
    let comments = 0; let links = 0;
    const list = await api('GET', `/rest/api/3/issue/${encodeURIComponent(key)}/comment?maxResults=100`);
    for (const cm of list.comments || []) {
      if (cm.author && cm.author.accountId === me.accountId) { try { await api('DELETE', `/rest/api/3/issue/${encodeURIComponent(key)}/comment/${cm.id}`); comments++; } catch { /* no permission: left */ } }
    }
    const rl = await api('GET', `/rest/api/3/issue/${encodeURIComponent(key)}/remotelink`);
    for (const l of rl || []) { try { await api('DELETE', `/rest/api/3/issue/${encodeURIComponent(key)}/remotelink/${l.id}`); links++; } catch { /* left */ } }
    c.writeJson(LEDGER, c.readJson(LEDGER, []).filter((x) => x.key !== key));
    return { comments, links };
  }
  const db = localDb(); const i = localIssue(db, key);
  if (!i) return { comments: 0, links: 0 };
  const r = { comments: (i.comments || []).length, links: (i.links || []).length };
  i.comments = []; i.links = []; localSave(db);
  c.writeJson(LEDGER, c.readJson(LEDGER, []).filter((x) => x.key !== key));
  return r;
}

// Take back what the harness added to an issue (used by demo/reset.js).
async function undo(key) {
  const l = c.readJson(LEDGER, []);
  const mine = l.filter((x) => x.key === key);
  let removed = 0;
  for (const x of mine) {
    try {
      if (mode() === 'jira-cloud') {
        if (x.comment) await api('DELETE', `/rest/api/3/issue/${encodeURIComponent(key)}/comment/${x.comment}`);
        if (x.link) await api('DELETE', `/rest/api/3/issue/${encodeURIComponent(key)}/remotelink/${x.link}`);
      } else {
        const db = localDb(); const i = localIssue(db, key);
        if (i) { i.comments = (i.comments || []).filter((m) => m.id !== x.comment); i.links = (i.links || []).filter((m) => m.id !== x.link); localSave(db); }
      }
      removed++;
    } catch { /* already gone */ }
  }
  c.writeJson(LEDGER, l.filter((x) => x.key !== key));
  return removed;
}

module.exports = { whyLocal, info, mode, get, transition, comment, link, create, ensure, undo, cleanStory, browseUrl, adf };
