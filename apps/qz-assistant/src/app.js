'use strict';

const http = require('node:http');
const path = require('node:path');
const { sendJson, sendError } = require('./lib/http');
const { serveStatic } = require('./lib/static');
const { loadKnowledge } = require('./chat/knowledge');
const { createEngine } = require('./chat/engine');
const { chatRoutes } = require('./chat/routes');

function compile(pattern) {
  const keys = [];
  const regex = new RegExp('^' + pattern.replace(/:([a-zA-Z]+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '/?$');
  return { regex, keys };
}

function createApp({ clock = () => new Date(), knowledgeDir = path.join(__dirname, '..', 'knowledge'), transcript = [] } = {}) {
  const engine = createEngine(loadKnowledge(knowledgeDir));
  const statics = serveStatic(path.join(__dirname, '..', 'public'));
  const routes = [
    ['GET', '/api/health', async (req, res) => sendJson(res, 200, { status: 'ok', sections: engine.size })],
    ...chatRoutes(engine, { clock, transcript }),
  ].map(([method, pattern, handler]) => ({ method, handler, ...compile(pattern) }));

  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const route = routes.find((r) => r.method === req.method && r.regex.test(url.pathname));
    if (!route) {
      if (req.method === 'GET' && !url.pathname.startsWith('/api/') && statics(req, res, url.pathname)) return;
      return sendError(res, 404, 'NOT_FOUND', `No route for ${req.method} ${url.pathname}`);
    }
    const match = url.pathname.match(route.regex);
    const params = Object.fromEntries(route.keys.map((k, i) => [k, decodeURIComponent(match[i + 1])]));
    try {
      await route.handler(req, res, { params, query: url.searchParams });
    } catch (err) {
      if (err.status && err.code) return sendError(res, err.status, err.code, err.message, err.details);
      sendError(res, 500, 'INTERNAL_ERROR', 'Unexpected error');
    }
  });
}

module.exports = { createApp };
