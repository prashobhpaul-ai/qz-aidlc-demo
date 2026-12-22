'use strict';

// The owner line and the "does it really run" check. Run: npm run test:harness

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const a = require('../lib/authorship');
const runnable = require('../lib/runnable');

const AT = '2026-12-22 15:30:00 +05:30';
const L = `Owner: Prashobh using Qz-AIDLC | Timestamp: ${AT}`;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'qz-own-'));
const put = (name, text) => { const f = path.join(tmp, name); fs.writeFileSync(f, text); return f; };
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

test('line 1 is a comment in the language of the file', () => {
  const want = { 'a.js': `// ${L}`, 'a.py': `# ${L}`, 'A.java': `// ${L}`, 'a.sql': `-- ${L}`, 'a.css': `/* ${L} */`, 'a.html': `<!-- ${L} -->`, 'a.bat': `REM ${L}`, 'a.yml': `# ${L}`, 'A.cs': `// ${L}` };
  for (const [f, line] of Object.entries(want)) assert.equal(a.apply('x\n', a.language(f), AT).split('\n')[0], line, f);
});

test('a line that must stay first stays first', () => {
  const py = a.language('a.py');
  assert.deepEqual(a.apply('#!/usr/bin/env python3\nx = 1\n', py, AT).split('\n').slice(0, 2), ['#!/usr/bin/env python3', `# ${L}`]);
  assert.equal(a.apply('<?php\necho 1;\n', a.language('a.php'), AT).split('\n')[1], `// ${L}`);
  assert.equal(a.apply('<?xml version="1.0"?>\n<a/>\n', a.language('a.xml'), AT).split('\n')[1], `<!-- ${L} -->`);
});

test('signing twice keeps one line, and the time moves only with the content', () => {
  const f = put('one.js', "'use strict';\r\nconst x = 1;\r\nmodule.exports = x;\r\n");
  const known = {};
  assert.deepEqual(a.sign([f], known), [f]);
  const first = fs.readFileSync(f, 'utf8');
  assert.deepEqual(a.sign([f], known), []);
  assert.equal(fs.readFileSync(f, 'utf8'), first);
  assert.ok(first.includes('\r\n') && !/[^\r]\n/.test(first), 'line ends kept');
  fs.writeFileSync(f, `// a new top line\r\n${first}const y = 2;\r\n`);
  assert.deepEqual(a.problems([f]).length, 1);
  assert.deepEqual(a.sign([f], known), [f]);
  assert.equal(fs.readFileSync(f, 'utf8').match(/Owner: /g).length, 1);
  assert.deepEqual(a.problems([f]), []);
});

test('an unsigned file and an unknown language are findings, data files are not', () => {
  assert.equal(a.problems([put('u.py', 'x = 1\n')]).length, 1);
  assert.match(a.problems([put('u.zig', 'x\n')])[0], /languages\.json/);
  assert.deepEqual(a.problems([put('u.json', '{}\n'), put('u.md', '# x\n')]), []);
});

test('a script that parses but does not load is caught', () => {
  assert.equal(runnable.check([put('ok.js', 'module.exports = 1;\n')]).ok, true);
  const bad = runnable.check([put('bad.js', "const x = require('./not-there');\nmodule.exports = x;\n")]);
  assert.equal(bad.ok, false);
  assert.match(bad.failed[0], /not-there|Cannot find/);
  assert.equal(runnable.check([put('syntax.js', 'const = 1;\n')]).ok, false);
  assert.equal(runnable.check([put('u.kt', 'fun main() {}\n')]).ok, false, 'no run check means not passed');
});

test('Python and Java are checked with their own tools when those are installed', () => {
  const has = (t) => require('node:child_process').spawnSync(t, ['--version'], { shell: true }).status === 0;
  if (has('python3')) {
    assert.equal(runnable.check([put('ok.py', a.apply('print("hi")\n', a.language('x.py'), AT))]).ok, true);
    assert.equal(runnable.check([put('bad.py', 'def x(:\n')]).ok, false);
  }
  if (has('javac')) {
    assert.equal(runnable.check([put('Ok.java', a.apply('class Ok { int x = 1; }\n', a.language('x.java'), AT))]).ok, true);
    assert.equal(runnable.check([put('Bad.java', 'class Bad { int x = "s"; }\n')]).ok, false);
  }
});
