'use strict';

// Work items: the story text the harness works from. The Jira key is the address; the text lives in
// work-items/<KEY>-*.md (seeded into the Jira description by `node harness/run.js jira seed`), so the story the
// agents read and the story people see in Jira are the same words.

const fs = require('node:fs');
const path = require('node:path');
const c = require('./common');

const DIR = path.join(c.ROOT, 'work-items');

function fileFor(key) {
  if (!fs.existsSync(DIR)) return null;
  const f = fs.readdirSync(DIR).find((n) => n.toUpperCase().startsWith(`${String(key).toUpperCase()}-`) && n.endsWith('.md'));
  return f ? path.join(DIR, f) : null;
}

function section(md, name) {
  const re = new RegExp(`^##\\s+${name}\\s*$([\\s\\S]*?)(?=^##\\s|(?![\\s\\S]))`, 'im');
  const m = md.match(re);
  return m ? m[1].trim() : '';
}
const bullets = (s) => s.split('\n').map((l) => l.trim()).filter((l) => /^[-*]\s+/.test(l)).map((l) => l.replace(/^[-*]\s+/, '').trim());

function parse(md, file = '') {
  const fm = (md.match(/^---\n([\s\S]*?)\n---/) || [])[1] || '';
  const field = (k) => ((fm.match(new RegExp(`^${k}:\\s*(.*)$`, 'm')) || [])[1] || '').trim();
  const body = md.replace(/^---\n[\s\S]*?\n---\n?/, '');
  const story = section(body, 'Story');
  const acLines = bullets(section(body, 'Acceptance criteria'));
  const criteria = acLines.map((l, i) => {
    const m = l.match(/^(AC\d+)\s*[:.-]\s*(.*)$/i);
    const id = m ? m[1].toUpperCase() : `AC${i + 1}`;
    const text = m ? m[2] : l;
    const gwt = text.match(/given\s+(.+?),?\s+when\s+(.+?),?\s+then\s+(.+)$/i);
    return { id, text, given: gwt ? gwt[1].trim() : '', when: gwt ? gwt[2].trim() : '', then: gwt ? gwt[3].trim().replace(/\.$/, '') : '' };
  });
  const scope = section(body, 'Scope');
  const inScope = bullets((scope.match(/In:([\s\S]*?)(?=Out:|$)/i) || [])[1] || '');
  const outScope = bullets((scope.match(/Out:([\s\S]*)$/i) || [])[1] || '');
  const openQuestions = bullets(section(body, 'Open questions')).map((q) => {
    const m = q.match(/\(owner:\s*([^)]+)\)\s*$/i);
    return { text: q.replace(/\(owner:[^)]*\)\s*$/i, '').trim(), owner: m ? m[1].trim() : '' };
  });
  return {
    key: field('key'), summary: field('summary'), type: field('type') || 'Story', priority: field('priority') || 'Medium',
    flow: field('flow') || '', alias: field('alias'),
    requester: field('requester') || 'Delivery manager', labels: field('labels').split(',').map((s) => s.trim()).filter(Boolean),
    file: file ? c.rel(file) : '', story, criteria, inScope, outScope, openQuestions, notes: section(body, 'Notes'), raw: md,
  };
}

function load(key) {
  const f = fileFor(key);
  return f ? parse(c.readText(f), f) : null;
}

function all() {
  if (!fs.existsSync(DIR)) return [];
  return fs.readdirSync(DIR).filter((n) => n.endsWith('.md')).map((n) => parse(c.readText(path.join(DIR, n)), path.join(DIR, n)));
}

// The Definition of Ready sensor. Pure: same story, same answer, no model.
function readiness(wi) {
  const dor = c.config('definition-of-ready.json');
  const vague = (dor.checks.find((k) => k.id === 'DOR-VAGUE') || {}).words || [];
  const minAc = (dor.checks.find((k) => k.id === 'DOR-AC') || {}).min || 2;
  const acText = wi.criteria.map((a) => a.text).join(' ').toLowerCase();
  const vagueHits = vague.filter((w) => new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(`${acText} ${wi.summary.toLowerCase()}`));
  const results = {
    'DOR-STORY': /\bas an?\b[\s\S]*\bi want\b[\s\S]*\bso that\b/i.test(wi.story),
    'DOR-AC': wi.criteria.length >= minAc,
    'DOR-TESTABLE': wi.criteria.length > 0 && wi.criteria.every((a) => a.given && a.when && a.then),
    'DOR-VAGUE': vagueHits.length === 0,
    'DOR-SCOPE': wi.inScope.length > 0 && wi.outScope.length > 0,
    'DOR-OWNER': wi.openQuestions.every((q) => q.owner),
  };
  const checks = dor.checks.map((k) => ({ id: k.id, name: k.name, ok: results[k.id], question: k.question, detail: k.id === 'DOR-VAGUE' && vagueHits.length ? `vague: ${vagueHits.join(', ')}` : '' }));
  return { ready: checks.every((k) => k.ok), checks };
}

// A story by its short name (alias: handover) or its Jira key. The newest story wins when a name was used before.
function resolve(word) {
  const w = String(word || '').trim();
  if (/^[A-Za-z][A-Za-z0-9]+-\d+$/.test(w)) return w.toUpperCase();
  const n = (k) => Number(k.split('-')[1]);
  const hit = all().filter((x) => x.alias && x.alias.toLowerCase() === w.toLowerCase()).sort((a, b) => n(b.key) - n(a.key))[0];
  return hit ? hit.key : '';
}

module.exports = { DIR, resolve, load, all, parse, readiness, fileFor };
