// Owner: Prashobh using Qz-AIDLC | Timestamp: 2026-12-24 01:31:33 +05:30
'use strict';

// The lending desk: a page and a small JSON API over the rules in src/desk.js. No outside services and no database.
// Each browser tab gets its own copy of the sample desk, so people and tests never see each other's changes.

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const deskRules = require('./src/desk');

const PUBLIC = path.join(__dirname, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.json': 'application/json' };
const MAX_BODY = 10000;
const MAX_DESKS = 200;

function send(res, status, body, type = 'application/json') {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > MAX_BODY) reject(new deskRules.DeskError('That request is too large.'));
    });
    req.on('end', () => {
      try { resolve(JSON.parse(data || '{}')); } catch { reject(new deskRules.DeskError('Send the request as JSON.')); }
    });
    req.on('error', reject);
  });
}

// The desk's clock. It stands still at the sample's own time, so a due date is the same every time the sample is shown.
// The page can ask for another moment (?at=2026-12-31T15:30), which is how a cut-off is tried out.
function deskTime(req) {
  const asked = String(req.headers['x-desk-at'] || '');
  return /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(asked) ? asked : deskRules.SAMPLE.deskTime;
}

function createServer() {
  const desks = new Map();

  function deskFor(req) {
    const tab = String(req.headers['x-desk-tab'] || 'shared').slice(0, 64);
    if (!desks.has(tab)) {
      if (desks.size >= MAX_DESKS) desks.delete(desks.keys().next().value);
      desks.set(tab, deskRules.createDesk());
    }
    return desks.get(tab);
  }

  async function api(req, res, url) {
    const desk = deskFor(req);
    const at = deskTime(req);
    if (req.method === 'GET' && url.pathname === '/api/loans') {
      return send(res, 200, { at, summary: deskRules.summary(desk), loans: deskRules.listLoans(desk, url.searchParams.get('q') || '') });
    }
    const action = url.pathname.match(/^\/api\/loans\/([\w-]+)\/returns$/);
    if (req.method === 'POST' && action) {
      const body = await readJson(req);
      const loan = deskRules.recordReturn(desk, action[1], body.quantity, at);
      return send(res, 201, { loan: deskRules.view(desk, loan) });
    }
    return send(res, 404, { error: 'Not found' });
  }

  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/api/health') return send(res, 200, { ok: true });
    if (url.pathname.startsWith('/api/')) {
      try {
        return await api(req, res, url);
      } catch (e) {
        if (e instanceof deskRules.DeskError) return send(res, 422, { error: e.message });
        return send(res, 500, { error: 'Something went wrong at the desk.' });
      }
    }
    if (req.method !== 'GET') return send(res, 405, { error: 'Method not allowed' });
    const file = path.normalize(path.join(PUBLIC, url.pathname === '/' ? 'index.html' : url.pathname));
    if (!file.startsWith(PUBLIC + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return send(res, 404, { error: 'Not found' });
    return send(res, 200, fs.readFileSync(file), TYPES[path.extname(file)] || 'application/octet-stream');
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3200;
  createServer().listen(port, '127.0.0.1', () => process.stdout.write(`Lending desk on http://localhost:${port}\n`));
}

module.exports = { createServer };
