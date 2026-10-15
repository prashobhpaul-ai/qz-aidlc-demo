'use strict';

// Loads the assistant's knowledge: markdown files split into sections. Each section is a
// candidate answer with a title, a body and the source file. No network, no model.

const fs = require('node:fs');
const path = require('node:path');

function splitSections(text, source) {
  const out = [];
  let current = null;
  for (const line of text.split(/\r?\n/)) {
    const h = line.match(/^(#{1,3})\s+(.+)$/);
    if (h) {
      if (current && current.body.trim()) out.push(current);
      current = { title: h[2].trim(), level: h[1].length, body: '', source };
    } else if (current) {
      current.body += line + '\n';
    }
  }
  if (current && current.body.trim()) out.push(current);
  return out.map((s, i) => ({ id: `${path.basename(source, '.md')}#${i + 1}`, ...s, body: s.body.trim() }));
}

function loadKnowledge(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .sort()
    .flatMap((f) => splitSections(fs.readFileSync(path.join(dir, f), 'utf8'), f));
}

module.exports = { loadKnowledge, splitSections };
