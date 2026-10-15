'use strict';

// Knowledge adapter (deck slide 5). Records are markdown files with fixed frontmatter under
// knowledge/records/. Agents find by id, tag or scope, and can only PROPOSE new records
// (written to knowledge/proposals/, accepted by a person moving them). The index is generated.

const fs = require('node:fs');
const path = require('node:path');
const { ROOT, writeJson, writeText, now } = require('./common');

const RECORDS = path.join(ROOT, 'knowledge', 'records');
const PROPOSALS = path.join(ROOT, 'knowledge', 'proposals');
const INDEX = path.join(ROOT, 'knowledge', 'index.json');
const REQUIRED = ['id', 'type', 'scope', 'tags', 'owner', 'status'];

function parse(file) {
  const text = fs.readFileSync(file, 'utf8');
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!m) return { file, errors: ['missing frontmatter'] };
  const meta = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([a-zA-Z]+):\s*(.*)$/);
    if (kv) meta[kv[1]] = kv[2].startsWith('[') ? kv[2].slice(1, -1).split(',').map((s) => s.trim()).filter(Boolean) : kv[2].trim();
  }
  const errors = REQUIRED.filter((k) => !(k in meta)).map((k) => `missing ${k}`);
  const title = (m[2].match(/^#\s+(.+)$/m) || [])[1] || meta.id;
  return { file: path.relative(ROOT, file).split(path.sep).join('/'), ...meta, title, body: m[2].trim(), errors };
}

function all() {
  if (!fs.existsSync(RECORDS)) return [];
  return fs.readdirSync(RECORDS).filter((f) => f.endsWith('.md')).map((f) => parse(path.join(RECORDS, f)));
}

function rebuildIndex() {
  const records = all();
  const bad = records.filter((r) => r.errors.length);
  const index = { generatedAt: now(), count: records.length, records: records.map(({ body, errors, ...r }) => r) };
  writeJson(INDEX, index);
  return { index, lint: bad.map((r) => `${r.file}: ${r.errors.join(', ')}`) };
}

const findById = (id) => all().find((r) => r.id === id) || null;
const findByTag = (tag) => all().filter((r) => (r.tags || []).includes(tag));
const findByScope = (scope) => all().filter((r) => r.scope === scope || r.scope === 'global');

function propose({ id, type, scope, tags, owner, title, body, proposedBy }) {
  const file = path.join(PROPOSALS, `${id}.md`);
  const text = `---\nid: ${id}\ntype: ${type}\nscope: ${scope}\ntags: [${(tags || []).join(', ')}]\nowner: ${owner}\nstatus: proposed\nproposedBy: ${proposedBy}\nproposedAt: ${now()}\n---\n\n# ${title}\n\n${body}\n`;
  writeText(file, text);
  return path.relative(ROOT, file).split(path.sep).join('/');
}

module.exports = { RECORDS, PROPOSALS, INDEX, all, rebuildIndex, findById, findByTag, findByScope, propose };
