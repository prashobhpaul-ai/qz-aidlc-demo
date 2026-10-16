'use strict';

/*
 * Jira Cloud backend for the work-tracker adapter (REST API v3, basic auth with an API token).
 *
 * Credentials live in .env.jira at the repository root (never committed; the qz-platform guard blocks agents
 * from reading any .env* file):
 *   JIRA_BASE_URL=https://<site>.atlassian.net
 *   JIRA_EMAIL=<the token owner's email>
 *   JIRA_API_TOKEN=<token from id.atlassian.com>
 *   JIRA_PROJECT=AID
 *
 * The harness is synchronous, so each call runs in a short child process (fetch) and returns JSON.
 * Local bookkeeping (demo key map, ids of comments and links the harness created) is kept in
 * integrations/jira-cloud/state.json so a demo reset can remove exactly what the harness added.
 */

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const c = require('./common');

const ENV_FILE = path.join(c.ROOT, '.env.jira');
const STATE_FILE = path.join(c.ROOT, 'integrations', 'jira-cloud', 'state.json');

function env() {
  if (!fs.existsSync(ENV_FILE)) return null;
  const out = {};
  for (const line of fs.readFileSync(ENV_FILE, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  if (!out.JIRA_BASE_URL || !out.JIRA_EMAIL || !out.JIRA_API_TOKEN) return null;
  out.JIRA_BASE_URL = out.JIRA_BASE_URL.replace(/\/+$/, '').replace(/\/jira\/.*$/, '');
  out.JIRA_PROJECT = out.JIRA_PROJECT || 'AID';
  return out;
}

function enabled() { return process.env.QZ_TRACKER !== 'local' && !!env(); }

const CHILD = `
const [method, url, body] = [process.env.QZJ_METHOD, process.env.QZJ_URL, process.env.QZJ_BODY];
const auth = 'Basic ' + Buffer.from(process.env.QZJ_USER + ':' + process.env.QZJ_TOKEN).toString('base64');
fetch(url, { method, headers: { Authorization: auth, Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body || undefined, signal: AbortSignal.timeout(15000) })
  .then(async (r) => { const t = await r.text(); process.stdout.write(JSON.stringify({ status: r.status, ok: r.ok, text: t })); })
  .catch((e) => { process.stdout.write(JSON.stringify({ status: 0, ok: false, text: String(e && e.message || e) })); });
`;

function call(method, apiPath, body) {
  const e = env();
  if (!e) throw new Error('Jira is not configured (.env.jira missing)');
  const r = spawnSync(process.execPath, ['-e', CHILD], {
    encoding: 'utf8', timeout: 20000,
    env: { ...process.env, QZJ_METHOD: method, QZJ_URL: `${e.JIRA_BASE_URL}${apiPath}`, QZJ_BODY: body ? JSON.stringify(body) : '', QZJ_USER: e.JIRA_EMAIL, QZJ_TOKEN: e.JIRA_API_TOKEN },
  });
  let res;
  try { res = JSON.parse(r.stdout || '{}'); } catch { res = { ok: false, status: 0, text: r.stderr || 'no response' }; }
  if (!res.ok) {
    const detail = (() => { try { const j = JSON.parse(res.text); return [...(j.errorMessages || []), ...Object.values(j.errors || {})].join('; ') || res.text; } catch { return res.text; } })();
    const err = new Error(`Jira ${method} ${apiPath} -> ${res.status || 'no connection'}: ${String(detail).slice(0, 300)}`);
    err.status = res.status;
    throw err;
  }
  if (!res.text) return {};
  try { return JSON.parse(res.text); } catch { return {}; }
}

// ---------- local bookkeeping ----------
function loadState() { return c.readJson(STATE_FILE, { map: {}, created: {}, comments: {}, links: {}, remoteLinks: {} }); }
function saveState(s) { c.writeJson(STATE_FILE, s); }
const demoKeyFor = (key) => { const m = loadState().map; return Object.keys(m).find((k) => m[k] === key) || null; };
const resolve = (key) => loadState().map[key] || key;

// ---------- ADF <-> text ----------
function adfToText(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (node.type === 'text') return node.text || '';
  if (node.type === 'hardBreak') return '\n';
  const inner = (node.content || []).map(adfToText).join('');
  if (['paragraph', 'heading'].includes(node.type)) return `${node.type === 'heading' ? '## ' : ''}${inner}\n\n`;
  if (node.type === 'listItem') return `- ${inner.trim()}\n`;
  if (['bulletList', 'orderedList'].includes(node.type)) return `${inner}\n`;
  return inner;
}
function textToAdf(text) {
  const content = [];
  for (const block of String(text).split(/\n{2,}/)) {
    const b = block.trim();
    if (!b) continue;
    if (b.startsWith('## ')) { content.push({ type: 'heading', attrs: { level: 3 }, content: [{ type: 'text', text: b.slice(3) }] }); continue; }
    const lines = b.split('\n');
    if (lines.every((l) => l.startsWith('- '))) { content.push({ type: 'bulletList', content: lines.map((l) => ({ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: l.slice(2) }] }] })) }); continue; }
    const parts = [];
    lines.forEach((l, i) => { if (i) parts.push({ type: 'hardBreak' }); if (l) parts.push({ type: 'text', text: l }); });
    content.push({ type: 'paragraph', content: parts });
  }
  return { type: 'doc', version: 1, content: content.length ? content : [{ type: 'paragraph', content: [] }] };
}

// ---------- issues ----------
const FIELDS = 'summary,description,status,issuetype,priority,reporter,assignee,labels,comment,created,updated';
function shape(raw) {
  const f = raw.fields || {};
  const e = env();
  const st = loadState();
  const text = adfToText(f.description).replace(/\n{3,}/g, '\n\n').trim();
  const ac = [...text.matchAll(/^(AC\d+):\s*(.+)$/gm)].map((m) => ({ id: m[1], text: m[2].trim() }));
  const story = text.split(/^##\s/m)[0].split('\n').filter((l) => l.trim() && !/^(Requested by|App):/i.test(l)).join(' ').trim();
  const section = (name) => { const m = text.match(new RegExp(`^##\\s+${name}\\s*\\n([\\s\\S]*?)(?=^##\\s|$(?![\\s\\S]))`, 'mi')); return m ? m[1].trim() : ''; };
  const comments = ((f.comment && f.comment.comments) || []).map((cm) => {
    const body = adfToText(cm.body).trim();
    const m = body.match(/^(QualiZeal harness|[^\n—]{2,40}) — ([\s\S]*)$/);
    return { at: cm.created, by: m ? (m[1] === 'QualiZeal harness' ? 'qualizeal-harness' : m[1]) : (cm.author && cm.author.displayName) || 'unknown', text: m ? m[2] : body };
  });
  return {
    key: raw.key, demoKey: demoKeyFor(raw.key), type: f.issuetype ? f.issuetype.name : 'Story', priority: f.priority ? f.priority.name : 'Medium',
    status: f.status ? f.status.name : 'To Do', statusCategory: f.status && f.status.statusCategory ? f.status.statusCategory.key : null,
    reporter: (text.match(/^Requested by:\s*(.+)$/mi) || [])[1] || (f.reporter && f.reporter.displayName) || '-',
    assignee: f.assignee ? f.assignee.displayName : 'qualizeal-harness', labels: f.labels || [], created: f.created, updated: f.updated,
    summary: f.summary || '', description: story, acceptanceCriteria: ac, scope: section('Scope'), interfaces: section('Interfaces'), openQuestions: section('Open questions'),
    app: (text.match(/^App:\s*(\S+)/mi) || [])[1] || 'apps/qz-assistant',
    comments, links: st.links[raw.key] || {}, adapter: 'jira-cloud', url: `${e.JIRA_BASE_URL}/browse/${raw.key}`, rawText: text,
  };
}

const getCache = {};
function get(key, { fresh = false } = {}) {
  const k = resolve(key);
  const hit = getCache[k];
  if (!fresh && hit && Date.now() - hit.at < 4000) return hit.issue;
  const issue = shape(call('GET', `/rest/api/3/issue/${encodeURIComponent(k)}?fields=${FIELDS}`));
  getCache[k] = { at: Date.now(), issue };
  return issue;
}

let cache = { at: 0, issues: null };
function list() {
  if (cache.issues && Date.now() - cache.at < 4000) return cache.issues;
  const e = env();
  const keys = Object.values(loadState().map);
  const jql = keys.length ? `key in (${keys.join(',')}) ORDER BY key ASC` : `project = "${e.JIRA_PROJECT}" AND labels = qz-demo ORDER BY key ASC`;
  const r = call('POST', '/rest/api/3/search/jql', { jql, fields: FIELDS.split(','), maxResults: 50 });
  cache = { at: Date.now(), issues: (r.issues || []).map(shape) };
  return cache.issues;
}

// Writes the Jira story as the work-item file the readiness check and router read.
function toWorkItem(issue) {
  const rel = `work-items/${issue.key}.md`;
  const sections = issue.rawText.split(/^##\s/m).slice(1).map((s) => `## ${s.trim()}`).join('\n\n');
  const md = [`# ${issue.key} ${issue.summary}`, '', `- app: ${issue.app}`, `- requester: ${issue.reporter}`, `- source: Jira ${issue.key} (${issue.url})`, '', issue.description, '', sections, ''].join('\n');
  c.writeText(path.join(c.ROOT, rel), md);
  return rel;
}

function signed(by, text) { return `${by === 'qualizeal-harness' ? 'QualiZeal harness' : by} — ${text}`; }

function comment(key, by, text) {
  const k = resolve(key);
  const r = call('POST', `/rest/api/3/issue/${encodeURIComponent(k)}/comment`, { body: textToAdf(signed(by, text)) });
  const st = loadState(); (st.comments[k] = st.comments[k] || []).push(r.id); saveState(st);
  cache.at = 0; delete getCache[k];
  return r;
}

const SYNONYMS = { 'to do': ['to do', 'todo', 'backlog', 'open', 'selected for development'], 'in progress': ['in progress', 'in development', 'doing'], 'in review': ['in review', 'code review', 'review', 'in qa', 'testing', 'ready for review'], done: ['done', 'closed', 'resolved', 'complete', 'completed'] };
function transition(key, status, by, note) {
  const k = resolve(key);
  const wanted = SYNONYMS[status.toLowerCase()] || [status.toLowerCase()];
  const ts = call('GET', `/rest/api/3/issue/${encodeURIComponent(k)}/transitions`).transitions || [];
  const t = wanted.map((w) => ts.find((x) => (x.to && x.to.name.toLowerCase() === w) || x.name.toLowerCase() === w)).find(Boolean);
  let moved = null;
  if (t) { call('POST', `/rest/api/3/issue/${encodeURIComponent(k)}/transitions`, { transition: { id: t.id } }); moved = t.to ? t.to.name : t.name; }
  if (note) comment(k, by, moved ? note : `${note} (Jira has no "${status}" step from the current status; status left as is.)`);
  cache.at = 0; delete getCache[k];
  return { key: k, status: moved };
}

function link(key, field, value) {
  const k = resolve(key);
  const st = loadState();
  st.links[k] = { ...(st.links[k] || {}), [field]: value };
  if (['mergeRequest', 'release'].includes(field)) {
    try {
      const url = field === 'mergeRequest' ? `http://localhost:3300/#mr=${value}` : `http://localhost:3300/#release=${value}`;
      const r = call('POST', `/rest/api/3/issue/${encodeURIComponent(k)}/remotelink`, { object: { url, title: field === 'mergeRequest' ? `Merge request ${value} (QualiZeal console)` : `Release ${value} (QualiZeal console)` } });
      (st.remoteLinks[k] = st.remoteLinks[k] || []).push(r.id);
    } catch { /* links are a nicety; comments carry the same information */ }
  }
  saveState(st);
  cache.at = 0;
}

// Demo reset: delete what the harness added and move the story back to the start.
function reset(key) {
  const k = resolve(key);
  const st = loadState();
  for (const id of st.comments[k] || []) { try { call('DELETE', `/rest/api/3/issue/${encodeURIComponent(k)}/comment/${id}`); } catch { /* already gone */ } }
  for (const id of st.remoteLinks[k] || []) { try { call('DELETE', `/rest/api/3/issue/${encodeURIComponent(k)}/remotelink/${id}`); } catch { /* already gone */ } }
  st.comments[k] = []; st.remoteLinks[k] = []; st.links[k] = {}; saveState(st);
  try { transition(k, 'To Do', 'qualizeal-harness', null); } catch { /* best effort */ }
  cache.at = 0;
}

// ---------- setup commands ----------
function check() {
  const e = env();
  const me = call('GET', '/rest/api/3/myself');
  const proj = call('GET', `/rest/api/3/project/${encodeURIComponent(e.JIRA_PROJECT)}`);
  let statuses = [];
  try { statuses = [...new Set((call('GET', `/rest/api/3/project/${encodeURIComponent(e.JIRA_PROJECT)}/statuses`) || []).flatMap((t) => t.statuses.map((s) => s.name)))]; } catch { /* optional */ }
  return { user: me.displayName, email: me.emailAddress, project: `${proj.key} ${proj.name}`, style: proj.style, issueTypes: (proj.issueTypes || []).map((t) => t.name), statuses };
}

function seed(stories) {
  const e = env();
  const st = loadState();
  const proj = call('GET', `/rest/api/3/project/${encodeURIComponent(e.JIRA_PROJECT)}`);
  const types = (proj.issueTypes || []).filter((t) => !t.subtask).map((t) => t.name);
  const type = types.find((t) => /^story$/i.test(t)) || types.find((t) => /^task$/i.test(t)) || types[0];
  const out = [];
  for (const s of stories) {
    if (st.map[s.demoKey]) { try { call('GET', `/rest/api/3/issue/${st.map[s.demoKey]}?fields=summary`); out.push(`${s.demoKey} -> ${st.map[s.demoKey]} (exists)`); continue; } catch { /* recreate */ } }
    const fields = { project: { key: e.JIRA_PROJECT }, issuetype: { name: type }, summary: s.summary, description: textToAdf(s.body), labels: ['qz-demo', 'ai-dlc'] };
    let r;
    try { r = call('POST', '/rest/api/3/issue', { fields }); } catch (err) {
      if (err.status !== 400) throw err;
      delete fields.labels; // some create screens do not offer labels
      r = call('POST', '/rest/api/3/issue', { fields });
    }
    st.map[s.demoKey] = r.key; st.created[r.key] = s.demoKey; saveState(st);
    if (s.done) { try { transition(r.key, 'Done', 'qualizeal-harness', s.doneNote); } catch { /* best effort */ } }
    out.push(`${s.demoKey} -> ${r.key} created (${type})`);
  }
  cache.at = 0;
  return out;
}

module.exports = { ENV_FILE, STATE_FILE, enabled, env, call, get, list, toWorkItem, comment, transition, link, reset, check, seed, resolve, demoKeyFor, loadState };
