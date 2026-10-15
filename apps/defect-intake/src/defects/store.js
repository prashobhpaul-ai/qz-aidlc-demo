'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { seedDefects } = require('./seed');

// Storage behind one small interface. The JSON file is the first rung of the zero-cost ladder;
// tests use the in-memory variant. Swap for a database without touching the service.

function createMemoryStore(seed = []) {
  const items = new Map(seed.map((d) => [d.id, { ...d }]));
  let counter = seed.reduce((max, d) => Math.max(max, Number(d.id.split('-')[1]) || 0), 1000);
  return {
    list: () => [...items.values()].map((d) => ({ ...d })),
    get: (id) => (items.has(id) ? { ...items.get(id) } : null),
    insert(data) {
      counter += 1;
      const d = { id: `QZD-${counter}`, ...data };
      items.set(d.id, d);
      return { ...d };
    },
    update(id, patch) {
      if (!items.has(id)) return null;
      Object.assign(items.get(id), patch);
      return { ...items.get(id) };
    },
  };
}

function createFileStore(file, { now = () => new Date() } = {}) {
  if (!fs.existsSync(file)) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(seedDefects(now()), null, 2) + '\n');
  }
  const mem = createMemoryStore(JSON.parse(fs.readFileSync(file, 'utf8')));
  const persist = () => {
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(mem.list(), null, 2) + '\n');
    fs.renameSync(tmp, file); // atomic replace so a crash never leaves half a file
  };
  return {
    list: mem.list,
    get: mem.get,
    insert(data) { const d = mem.insert(data); persist(); return d; },
    update(id, patch) { const d = mem.update(id, patch); if (d) persist(); return d; },
  };
}

module.exports = { createMemoryStore, createFileStore };
