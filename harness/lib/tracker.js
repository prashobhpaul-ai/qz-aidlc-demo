'use strict';

/*
 * Work-tracker adapter. Same interface whatever sits behind it:
 *   get(key) · list() · transition(key, status, by, note) · comment(key, by, text) · link(key, field, value)
 *
 * Here it is the LOCAL stand-in (integrations/jira-local/issues.json), so the demo needs no Jira connection.
 * In a client environment the same five calls go to Jira through its REST API or the Atlassian MCP server,
 * with the harness's service account. Nothing else in the harness changes.
 *
 * Story text (summary, description, acceptance criteria) is read from the work item the issue points at,
 * so there is one source of truth for what was asked.
 */

const fs = require('node:fs');
const path = require('node:path');
const c = require('./common');

const cloud = require('./jira-cloud');

const FILE = path.join(c.ROOT, 'integrations', 'jira-local', 'issues.json');
const STATUSES = ['To Do', 'In Progress', 'In Review', 'Done'];

function load() { return c.readJson(FILE, { project: { key: 'WI', name: 'AI-DLC demo' }, adapter: 'jira-local', issues: [] }); }
function save(db) { c.writeJson(FILE, db); }

function parseWorkItem(rel) {
  const p = path.join(c.ROOT, rel || '');
  if (!rel || !fs.existsSync(p)) return {};
  const text = fs.readFileSync(p, 'utf8');
  const title = (text.match(/^#\s+[A-Z][A-Z0-9]+-\d+\s+(.+)$/m) || [])[1] || '';
  const body = text.split(/^##\s+/m)[0].split('\n').filter((l) => l && !l.startsWith('#') && !l.startsWith('- ')).join(' ').trim();
  const ac = [...text.matchAll(/^(AC\d+):\s*(.+)$/gm)].map((m) => ({ id: m[1], text: m[2].trim() }));
  const section = (name) => { const m = text.match(new RegExp(`^##\\s+${name}\\s*\\n([\\s\\S]*?)(?=^##\\s|$(?![\\s\\S]))`, 'm')); return m ? m[1].trim() : ''; };
  return { summary: title, description: body, acceptanceCriteria: ac, scope: section('Scope'), interfaces: section('Interfaces'), openQuestions: section('Open questions') };
}

function enrich(issue) { return issue ? { ...issue, ...parseWorkItem(issue.workItem), adapter: 'jira-local' } : null; }

// Jira Cloud when .env.jira is present (and QZ_TRACKER is not "local"); the local stand-in otherwise.
// A demo key (WI-202) maps to the real Jira key created by "node harness/run.js jira seed".
function isCloud(key) {
  if (!cloud.enabled() || !key) return false;
  const st = cloud.loadState();
  return !!st.map[key] || Object.values(st.map).includes(key) || key.startsWith(`${cloud.env().JIRA_PROJECT}-`);
}
const warn = (e) => process.stderr.write(`Jira (cloud) call failed, the run continues: ${e.message}\n`);
const safe = (fn, fallback) => { try { return fn(); } catch (e) { warn(e); return fallback(); } };
function localGet(key) { return enrich(load().issues.find((i) => i.key === key)); }

function get(key) { return isCloud(key) ? safe(() => cloud.get(key), () => localGet(key)) : localGet(key); }
function byWorkItem(rel) {
  const k = (String(rel).match(/work-items\/([A-Z][A-Z0-9]+-\d+)\.md$/) || [])[1];
  if (k && isCloud(k)) return get(k);
  return enrich(load().issues.find((i) => i.workItem === rel));
}
function list() { return cloud.enabled() ? safe(() => cloud.list(), () => load().issues.map(enrich)) : load().issues.map(enrich); }
// The work-item file the readiness check reads: the local item's own file, or the Jira story written out.
function workItemFor(issue) { return issue.adapter === 'jira-cloud' ? cloud.toWorkItem(issue) : issue.workItem; }
function mode() { return cloud.enabled() ? `jira-cloud (${cloud.env().JIRA_BASE_URL}, project ${cloud.env().JIRA_PROJECT})` : 'jira-local'; }

function mutate(key, fn) {
  const db = load();
  const issue = db.issues.find((i) => i.key === key);
  if (!issue) return null;
  fn(issue);
  issue.updated = c.now();
  save(db);
  return issue;
}

function comment(key, by, text) {
  if (isCloud(key)) return safe(() => cloud.comment(key, by, text), () => null);
  return mutate(key, (i) => { (i.comments = i.comments || []).push({ at: c.now(), by, text }); });
}

function transition(key, status, by, note) {
  if (!STATUSES.includes(status)) throw new Error(`Unknown status ${status}`);
  if (isCloud(key)) return safe(() => cloud.transition(key, status, by, note), () => null);
  return mutate(key, (i) => {
    if (i.status === status) return;
    (i.history = i.history || []).push({ at: c.now(), by, from: i.status, to: status });
    i.status = status;
    if (note) (i.comments = i.comments || []).push({ at: c.now(), by, text: note });
  });
}

function reset(key) { if (isCloud(key)) return safe(() => cloud.reset(key), () => null); return mutate(key, (i) => { i.status = 'To Do'; i.comments = []; i.history = []; i.links = {}; }); }

function link(key, field, value) { if (isCloud(key)) return safe(() => cloud.link(key, field, value), () => null); return mutate(key, (i) => { i.links = { ...(i.links || {}), [field]: value }; }); }

module.exports = { FILE, STATUSES, get, byWorkItem, list, comment, transition, link, reset, workItemFor, mode, isCloud, cloud };
