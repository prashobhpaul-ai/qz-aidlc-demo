// Owner: Prashobh using Qz-AIDLC | Timestamp: 2026-12-22 15:21:35 +05:30
'use strict';

// QualiZeal Assistant: answers questions from the company's own documents. No external services, no API keys:
// retrieval is local (src/knowledge.js) and voice is the browser's own speech engine.

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const knowledge = require('./src/knowledge');

const PUBLIC = path.join(__dirname, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };

function send(res, status, body, type = 'application/json') {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

function readBody(req, limit = 10000) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > limit) reject(new Error('too large'));
    });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

function createServer() {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (req.method === 'GET' && url.pathname === '/api/health') return send(res, 200, { ok: true, documents: knowledge.documents().length });
    if (req.method === 'POST' && url.pathname === '/api/ask') {
      let question = '';
      try {
        question = String(JSON.parse((await readBody(req)) || '{}').question || '').trim();
      } catch {
        return send(res, 400, { error: 'Send JSON: {"question": "..."}' });
      }
      if (!question) return send(res, 400, { error: 'Ask a question.' });
      return send(res, 200, knowledge.answer(question));
    }
    if (req.method !== 'GET') return send(res, 405, { error: 'Method not allowed' });
    const file = path.normalize(path.join(PUBLIC, url.pathname === '/' ? 'index.html' : url.pathname));
    if (!file.startsWith(PUBLIC) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return send(res, 404, { error: 'Not found' });
    return send(res, 200, fs.readFileSync(file), TYPES[path.extname(file)] || 'application/octet-stream');
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3200;
  createServer().listen(port, () => process.stdout.write(`QualiZeal Assistant on http://localhost:${port}\n`));
}

module.exports = { createServer };
