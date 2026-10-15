'use strict';

const { createApp } = require('../src/app');
const { createMemoryStore } = require('../src/defects/store');
const { seedDefects } = require('../src/defects/seed');

// Starts the app on a random port with in-memory data and a fixed clock.
async function startTestServer({ now = new Date('2026-10-16T12:00:00.000Z'), seed } = {}) {
  const clock = () => now;
  const server = createApp({ clock, store: createMemoryStore(seed || seedDefects(now)) });
  await new Promise((resolve) => server.listen(0, resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  async function call(method, path, body) {
    const res = await fetch(base + path, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const type = res.headers.get('content-type') || '';
    return { status: res.status, type, body: type.includes('json') ? await res.json() : await res.text() };
  }
  return { call, now, close: () => new Promise((resolve) => server.close(resolve)) };
}

module.exports = { startTestServer };
