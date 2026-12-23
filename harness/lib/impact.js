'use strict';

// Code impact: which functions the change touches, what else in the app calls them, and which tests name them. A script
// reads the code; no model. A call counts when the caller's file loads the file the function is in;
// a call made through a variable is not seen. It tells a reviewer where to look; it does not prove that nothing else can break.

const path = require('node:path');
const c = require('./common');
const { walk } = require('./briefs');

const { APP } = c;
const START = /^\s*(?:export\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(|^\s*(?:export\s+)?const\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>/;
const isTest = (f) => f.includes('/tests/');

// Text with strings and comments blanked, so a word in a message is not taken for a call. Line count stays the same.
function bare(src) {
  return src.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"/g, (m) => m.replace(/[^\n]/g, ' '));
}

function functions(file) {
  const lines = bare(c.readText(file)).split('\n');
  const out = [];
  lines.forEach((line, i) => {
    const m = line.match(START);
    if (!m) return;
    const indent = line.match(/^\s*/)[0].length;
    let end = i;
    // Two-space house style: a body ends at the first line that closes at the same indent.
    if (!/;\s*$/.test(line) || /\{\s*$/.test(line)) for (end = i + 1; end < lines.length - 1; end++) if (/^\s*[)\]}]/.test(lines[end]) && lines[end].match(/^\s*/)[0].length === indent) break;
    out.push({ name: m[1] || m[2], file, from: i + 1, to: Math.min(end, lines.length - 1) + 1, body: lines.slice(i + 1, end + 1).join('\n') + (end === i ? line.slice(line.indexOf('=>')) : '') });
  });
  return out;
}

function changedLines(base, file) {
  if (!c.git(['ls-files', '--error-unmatch', '--', file]).ok) return null; // new file: every line
  const out = [];
  for (const m of c.git(['diff', '-U0', base, '--', file]).out.matchAll(/^@@ -\S+ \+(\d+)(?:,(\d+))? @@/gm)) {
    const from = Number(m[1]); const n = m[2] === undefined ? 1 : Number(m[2]);
    out.push([from, n ? from + n - 1 : from]);
  }
  return out;
}

const calls = (body, name) => new RegExp(`(^|[^\\w$])${name.replace(/\$/g, '\\$')}\\s*\\(`).test(body);

function analyse(run) {
  const code = walk(APP, (p) => /\.m?js$/.test(p) && !/config\.js$/.test(p));
  const app = code.filter((f) => !isTest(f)).flatMap(functions);
  const before = (f, name) => new RegExp(`(function\\s+|const\\s+)${name.replace(/\$/g, '\\$')}\\b`).test(c.git(['show', `${run.baseSha}:${f}`]).out);
  const touched = app.filter((fn) => {
    const lines = changedLines(run.baseSha, fn.file);
    return lines === null || lines.some(([a, b]) => a <= fn.to && b >= fn.from);
  });
  const tests = code.filter((f) => isTest(f)).map((f) => ({ f, src: c.readText(f) }));
  // A function can be called from its own file, and from files that load that file.
  const loads = new Map([...new Set(app.map((fn) => fn.file))].map((f) => [f, c.readText(f)]));
  const canCall = (from, to) => from === to || new RegExp(`['"\`./]${path.basename(to).replace(/\.m?js$/, '')}(?:\\.m?js)?['"\`]`).test(loads.get(from));
  const callersOf = (target, seen = new Map()) => {
    for (const fn of app) {
      const id = `${fn.file}:${fn.name}`;
      if (fn.name !== target.name && !seen.has(id) && canCall(fn.file, target.file) && calls(fn.body, target.name)) { seen.set(id, fn.name); callersOf(fn, seen); }
    }
    return seen;
  };
  const rows = touched.map((fn) => {
    const callers = [...new Set(callersOf(fn).values())];
    const inTests = tests.filter((t) => new RegExp(`\\b${fn.name.replace(/\$/g, '\\$')}\\b`).test(t.src)).map((t) => t.f.split('/tests/')[1]);
    // Reached: a test names a function that leads here.
    const via = inTests.length ? [] : tests.filter((t) => callers.some((n) => new RegExp(`\\b${n}\\b`).test(t.src))).map((t) => t.f.split('/tests/')[1]);
    const isNew = !before(fn.file, fn.name);
    const page = fn.file.includes('/public/') && !inTests.length && !via.length;
    const tested = inTests.length ? 'named' : via.length ? 'through a caller' : page ? 'in the browser only' : 'NO TEST';
    const risk = tested === 'NO TEST' ? 'high' : !isNew && callers.length > 2 ? 'medium' : 'low';
    return { name: fn.name, file: fn.file.slice(APP.length + 1), line: fn.from, isNew, callers, tests: inTests.length ? inTests : via, tested, risk };
  });
  const order = { high: 0, medium: 1, low: 2 };
  rows.sort((a, b) => order[a.risk] - order[b.risk] || Number(a.isNew) - Number(b.isNew) || b.callers.length - a.callers.length);
  const names = new Set(rows.map((r) => r.name));
  const reached = [...new Set(rows.filter((r) => !r.isNew).flatMap((r) => r.callers))].filter((n) => !names.has(n));
  return { rows, changed: rows.filter((r) => !r.isNew).length, added: rows.filter((r) => r.isNew).length, reached, untested: rows.filter((r) => r.risk === 'high') };
}

const line = (r) => `${r.changed} existing function(s) changed, ${r.added} added; ${r.reached.length} more depend on them; ${r.untested.length ? `${r.untested.length} with no test: ${r.untested.map((x) => x.name).join(', ')}` : 'every one is reached by a test'}`;

function markdown(run, r) {
  return [`# Code impact · ${run.key} ${run.summary}`, '', `${line(r)}.`, '',
    '| Function | File | | Called by | Tests | Look first |', '|---|---|---|---|---|---|',
    ...r.rows.map((x) => `| ${x.name} | ${x.file}:${x.line} | ${x.isNew ? 'new' : 'changed'} | ${x.callers.slice(0, 6).join(', ') || '-'} | ${x.tested}${x.tests.length ? `: ${x.tests.slice(0, 3).join(', ')}` : ''} | ${x.risk} |`), '',
    'Read from the code by name, by a script. A call made through a variable is not seen.', ''].join('\n');
}

function text(run, r) {
  return [`Code impact (script, no model) · ${run.key}`, `${line(r)}.`, '',
    c.table(r.rows.map((x) => [x.risk, x.name, x.isNew ? 'new' : 'changed', `${x.file}:${x.line}`, x.callers.slice(0, 4).join(', ') || '-', x.tested]), ['Look first', 'Function', '', 'Where', 'Called by', 'Tests'])].join('\n');
}

module.exports = { analyse, functions, line, markdown, text };
