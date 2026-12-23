'use strict';

// Token meter. Claude Code keeps a record of every session and every sub-agent, with the token counts the API returned
// for each request. The harness reads those records; it does not estimate.
//   which records   the sub-agent hooks give each agent's id; the main chat's record comes with every hook call
//   what is kept    per stage: the agent, the model that really ran, requests, and tokens in, out, written to and read from
//                   the prompt cache; and the same for the conductor (the main chat) between the story's start and its end
//   cost            those counts at the public API list prices in governance/model-prices.json. A team or enterprise seat is
//                   not billed per token, so this is a way to compare, not an invoice.

const fs = require('node:fs');
const path = require('node:path');
const c = require('./common');

const KEYS = ['input', 'cacheWrite', 'cacheRead', 'output'];
const zero = () => ({ requests: 0, input: 0, cacheWrite: 0, cacheRead: 0, output: 0, cost: 0 });
const addTo = (sum, x) => { for (const k of ['requests', ...KEYS, 'cost']) sum[k] += x[k] || 0; return sum; };
const all = (x) => KEYS.reduce((n, k) => n + (x[k] || 0), 0);

function file(runId) { return path.join(c.runDir(runId), 'tokens.json'); }
function load(runId) { return c.readJson(file(runId), { agents: [], chats: [], scripted: [] }); }
function update(runId, fn) { return c.withLock(`tokens-${runId}`, () => { const t = load(runId); fn(t); c.writeJson(file(runId), t); return t; }); }

// ---------- prices ----------
const prices = () => c.config('model-prices.json').models || [];
const priceOf = (model) => prices().find((p) => String(model).startsWith(p.id)) || null;
const nameOf = (model) => (priceOf(model) || { name: String(model || '').replace(/^claude-/, 'Claude ') }).name;
function costOf(u, model) {
  const p = priceOf(model);
  if (!p) return 0;
  const long = p.over && u.input + u.cacheWrite + u.cacheRead > p.over.tokens ? p.over : p;
  return (u.input * long.input + u.cacheWrite * long.cacheWrite + u.cacheRead * long.cacheRead + u.output * long.output) / 1e6;
}

// ---------- reading Claude Code's own records ----------
// One line per message part; parts of one reply share its id and repeat its counts, so each id counts once (its last line).
function usage(transcript, { from = 0, to = Infinity, mainOnly = false } = {}) {
  let text = '';
  try { text = fs.readFileSync(transcript, 'utf8'); } catch { return {}; }
  const replies = new Map();
  for (const line of text.split('\n')) {
    if (!line.includes('"usage"')) continue;
    let e; try { e = JSON.parse(line); } catch { continue; }
    const m = e.message;
    if (e.type !== 'assistant' || !m || !m.usage || !m.model || m.model === '<synthetic>') continue;
    if (mainOnly && e.isSidechain) continue;
    const at = Date.parse(e.timestamp || '') || 0;
    if (at && (at < from || at > to)) continue;
    const u = m.usage;
    replies.set(m.id || e.uuid, { model: m.model, input: u.input_tokens || 0, cacheWrite: u.cache_creation_input_tokens || 0, cacheRead: u.cache_read_input_tokens || 0, output: u.output_tokens || 0 });
  }
  const models = {};
  for (const r of replies.values()) addTo(models[r.model] = models[r.model] || zero(), { ...r, requests: 1, cost: costOf(r, r.model) });
  return models;
}

// Where Claude Code keeps a sub-agent's record, next to its chat's own.
const agentRecord = (chat, id) => (chat && id ? path.join(chat.replace(/\.jsonl$/, ''), 'subagents', `agent-${id}.jsonl`) : '');

function agentStarted(runId, stage, { id, agent, chat, record }) {
  update(runId, (t) => {
    if (t.agents.some((a) => a.id === id)) return;
    t.agents.push({ id, agent, stage, record: record || agentRecord(chat, id), startedAt: c.now(), models: {} });
  });
}
function agentFinished(runId, stage, { id, agent, chat, record }) {
  update(runId, (t) => {
    let a = t.agents.find((x) => x.id === id);
    if (!a) { a = { id, agent, stage, startedAt: c.now(), models: {} }; t.agents.push(a); }
    a.record = record || a.record || agentRecord(chat, id);
    a.finishedAt = c.now();
    a.models = usage(a.record);
  });
}
function chatSeen(runId, chat) {
  if (!chat || load(runId).chats.includes(chat)) return;
  update(runId, (t) => { if (!t.chats.includes(chat)) t.chats.push(chat); });
}
// The last lines of a record can land just after the hook ran, so finished agents are read again when a stage closes.
function refresh(run) {
  return update(run.runId, (t) => {
    for (const a of t.agents) { const u = usage(a.record); if (Object.keys(u).length) a.models = u; }
    const span = { from: Date.parse(run.createdAt), to: run.finishedAt ? Date.parse(run.finishedAt) + 5000 : Infinity, mainOnly: true };
    const chat = {};
    for (const f of t.chats) for (const [m, u] of Object.entries(usage(f, span))) addTo(chat[m] = chat[m] || zero(), u);
    if (Object.keys(chat).length) t.conductor = chat;
  });
}
function scripted(runId, stage) { update(runId, (t) => { if (!t.scripted.includes(stage)) t.scripted.push(stage); }); }

// ---------- the report ----------
const total = (models) => Object.values(models || {}).reduce((s, u) => addTo(s, u), zero());
const names = (models) => Object.keys(models || {}).map(nameOf).join(' + ');

function report(run) {
  const t = load(run.runId);
  const rows = run.plan.stages.map((s) => {
    const base = { id: s.id, phase: s.phase, title: s.title };
    if (s.mode === 'human') return { ...base, mode: 'person', agent: 'a person', model: '-', ...zero() };
    if (s.mode === 'command') return { ...base, mode: 'script', agent: 'script', model: 'none', ...zero() };
    const mine = t.agents.filter((a) => a.stage === s.id);
    const models = {};
    for (const a of mine) for (const [m, u] of Object.entries(a.models || {})) addTo(models[m] = models[m] || zero(), u);
    return { ...base, mode: 'agent', agent: s.agent, model: names(models) || (mine.length ? 'running' : 'not run yet'), runs: mine.length, models, ...total(models) };
  });
  const agents = rows.filter((r) => r.mode === 'agent');
  const conductor = { model: names(t.conductor) || '-', models: t.conductor || {}, ...total(t.conductor) };
  const sum = [...agents, conductor].reduce((s, r) => addTo(s, r), zero());
  // The same requests, priced as if the largest model had answered every one of them.
  const big = prices().find((p) => p.largest);
  const reprice = (models) => Object.values(models || {}).reduce((n, u) => n + (big ? costOf(u, big.id) : 0), 0);
  const onLargest = agents.reduce((n, r) => n + reprice(r.models), 0) + reprice(conductor.models);
  return { rows, conductor, total: { ...sum, tokens: all(sum) }, onLargest: { cost: onLargest, model: big ? big.name : '' }, scripts: rows.filter((r) => r.mode === 'script').length, known: sum.requests > 0 };
}

// The model Claude Code recorded for a stage, for people to read. Empty until the agent has answered once.
function ranOn(run, stage) {
  const models = load(run.runId).agents.filter((a) => a.stage === stage).flatMap((a) => Object.keys(a.models || {}));
  return [...new Set(models)].map(nameOf).join(' + ');
}

function refused(key) {
  const f = path.join(c.OBS, 'refused-stories.json');
  const list = c.readJson(f, []);
  list.push({ key, at: c.now() });
  c.writeJson(f, list);
}

module.exports = { all, load, usage, agentRecord, agentStarted, agentFinished, chatSeen, refresh, scripted, report, ranOn, nameOf, costOf, refused };
