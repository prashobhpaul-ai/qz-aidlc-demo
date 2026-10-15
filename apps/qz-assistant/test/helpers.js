'use strict';

const { createApp } = require('../src/app');

async function startTestServer({ now = new Date('2026-10-16T12:00:00.000Z') } = {}) {
  const transcript = [];
  const server = createApp({ clock: () => now, transcript });
  await new Promise((resolve) => server.listen(0, resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  async function call(method, path, body) {
    const res = await fetch(base + path, { method, headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined });
    const type = res.headers.get('content-type') || '';
    return { status: res.status, body: type.includes('json') ? await res.json() : await res.text() };
  }
  return { call, now, transcript, close: () => new Promise((resolve) => server.close(resolve)) };
}

module.exports = { startTestServer };
