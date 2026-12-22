'use strict';

// The owner line: line 1 of every code file a run writes or changes is a comment that names the owner and the time,
// in that language's own comment style (governance/languages.json). The harness writes it, not the agent, so it is
// always there and always in the same form. The time moves only when the file's own content moves.

const path = require('node:path');
const c = require('./common');

const cfg = () => c.config('languages.json');
const owner = () => `${cfg().owner} using ${cfg().system}`;
const ext = (f) => path.extname(f).toLowerCase();
const language = (f) => (cfg().languages || []).find((l) => l.ext.includes(ext(f))) || null;
const isData = (f) => (cfg().notCode || []).includes(ext(f));
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Local time with its offset, so the line reads right for the person and is still exact.
function stampTime(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  const off = -d.getTimezoneOffset();
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())} ${off < 0 ? '-' : '+'}${p(Math.floor(Math.abs(off) / 60))}:${p(Math.abs(off) % 60)}`;
}

function line(lang, at = stampTime()) {
  const [open, close] = lang.comment;
  return `${open} Owner: ${owner()} | Timestamp: ${at}${close ? ` ${close}` : ''}`;
}

function pattern(lang) {
  const [open, close] = lang.comment;
  return new RegExp(`^${escapeRe(open)} Owner: ${escapeRe(owner())} \\| Timestamp: \\d{4}-\\d\\d-\\d\\d \\d\\d:\\d\\d:\\d\\d [+-]\\d\\d:\\d\\d${close ? ` ${escapeRe(close)}` : ''}$`);
}

// A few files only work when a certain line comes first (a #! line, <?php, <?xml, @charset). The owner line goes right under it.
function place(lines) {
  let i = /^(#!|<\?php\b|<\?xml\b|@charset\b|# syntax=)/.test(lines[0] || '') ? 1 : 0;
  if (/^#.*coding[:=]/.test(lines[i] || '')) i += 1;
  return i;
}

function split(src) {
  const bom = src.startsWith('\uFEFF') ? '\uFEFF' : '';
  const eol = /\r\n/.test(src) ? '\r\n' : '\n';
  return { bom, eol, lines: src.slice(bom.length).split(/\r?\n/) };
}

// The text without its owner line(s), wherever an agent may have moved or copied them near the top.
function parts(src, lang) {
  const { bom, eol, lines } = split(src);
  const re = pattern(lang);
  const at = lines.findIndex((l) => re.test(l));
  const body = lines.filter((l, i) => i > 4 || !re.test(l));
  return { bom, eol, body, ok: at === place(body) && lines.filter((l, i) => i <= 4 && re.test(l)).length === 1 };
}

function apply(src, lang, at) {
  const p = parts(src, lang);
  const lines = [...p.body];
  lines.splice(place(lines), 0, line(lang, at));
  return p.bom + lines.join(p.eol);
}

// Sign the given files. `known` maps a file to the hash of its content when it was last signed.
function sign(files, known = {}) {
  const signed = [];
  for (const f of files) {
    const lang = language(f);
    if (!lang || !c.exists(f)) continue;
    const src = c.readText(f);
    const p = parts(src, lang);
    const h = c.sha256(p.body.join('\n'));
    if (p.ok && known[f] === h) continue;
    c.writeText(f, apply(src, lang));
    known[f] = h;
    signed.push(f);
  }
  return signed;
}

function signRun(run, files) {
  const file = path.join(c.runDir(run.runId), 'owner-lines.json');
  const known = c.readJson(file, {});
  const signed = sign(files, known);
  if (signed.length) c.writeJson(file, known);
  return signed;
}

// What is wrong with the owner lines of these files; an extension nobody described is a finding, never skipped quietly.
function problems(files) {
  const out = [];
  for (const f of files) {
    if (isData(f) || !c.exists(f)) continue;
    const lang = language(f);
    if (!lang) out.push(`${f}: no comment style for "${ext(f) || path.basename(f)}" in governance/languages.json`);
    else if (!parts(c.readText(f), lang).ok) out.push(`${f}: line 1 is not the owner line`);
  }
  return out;
}

const first = (f) => { const lang = language(f); return lang ? split(c.readText(f)).lines.find((l) => pattern(lang).test(l)) || '' : ''; };

module.exports = { owner, language, isData, line, pattern, apply, sign, signRun, problems, first, stampTime };
