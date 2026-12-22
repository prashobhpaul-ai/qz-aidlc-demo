'use strict';

// Hash-chained audit log. Every record carries the hash of the record before it, so a record that is removed,
// edited or reordered breaks the chain, and `verify` says exactly where. Appends happen under a lock, so two hooks
// firing at the same moment cannot both chain onto the same parent.

const fs = require('node:fs');
const path = require('node:path');
const c = require('./common');

const FILE = path.join(c.OBS, 'audit', 'chain.jsonl');
const GENESIS = 'genesis';

function lastLine() {
  if (!fs.existsSync(FILE)) return null;
  const size = fs.statSync(FILE).size;
  if (!size) return null;
  const fd = fs.openSync(FILE, 'r');
  try {
    const len = Math.min(size, 65536);
    const buf = Buffer.alloc(len);
    fs.readSync(fd, buf, 0, len, size - len);
    const lines = buf.toString('utf8').split('\n').filter(Boolean);
    return lines.length ? JSON.parse(lines[lines.length - 1]) : null;
  } finally { fs.closeSync(fd); }
}

function append(kind, data = {}) {
  return c.withLock('audit', () => {
    const last = lastLine();
    const body = { seq: last ? last.seq + 1 : 1, at: c.now(), kind, ...data, prev: last ? last.hash : GENESIS };
    body.hash = c.sha256(JSON.stringify(body));
    c.ensureDir(path.dirname(FILE));
    fs.appendFileSync(FILE, `${JSON.stringify(body)}\n`);
    return body;
  });
}

function verify() {
  if (!fs.existsSync(FILE)) return { ok: true, records: 0, detail: 'no records yet' };
  return verifyText(fs.readFileSync(FILE, 'utf8'));
}

// The same check on any copy of the log (the red-team tamper test alters a copy in memory, never the file).
function verifyText(text) {
  const lines = text.split('\n').filter(Boolean);
  let prev = GENESIS;
  for (let i = 0; i < lines.length; i++) {
    let rec;
    try { rec = JSON.parse(lines[i]); } catch { return { ok: false, records: lines.length, detail: `line ${i + 1} is not valid JSON` }; }
    const { hash, ...body } = rec;
    if (rec.prev !== prev) return { ok: false, records: lines.length, detail: `chain broken at record ${rec.seq} (line ${i + 1}): it does not point at the record before it` };
    if (c.sha256(JSON.stringify(body)) !== hash) return { ok: false, records: lines.length, detail: `record ${rec.seq} (line ${i + 1}) was changed after it was written` };
    prev = hash;
  }
  return { ok: true, records: lines.length, detail: `${lines.length} records, every one chained to the one before` };
}

// A small valid chain in memory, for testing the check itself.
function sample(n) {
  const out = []; let prev = GENESIS;
  for (let i = 1; i <= n; i++) { const body = { seq: i, at: c.now(), kind: 'sample', prev }; body.hash = c.sha256(JSON.stringify(body)); prev = body.hash; out.push(JSON.stringify(body)); }
  return out;
}

function count(filter) { return c.readJsonl(FILE).filter(filter).length; }

module.exports = { FILE, append, verify, verifyText, sample, count };
