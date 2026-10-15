'use strict';

const { sendJson, readJsonBody } = require('../lib/http');
const { SEVERITIES, COMPONENTS, STATUSES, TRANSITIONS } = require('./service');
const { parseBreachedFilter, withSla, RESPONSE_SLA_HOURS } = require('./sla');

// Each route: [method, pattern, handler]. The router takes the first match,
// so specific paths go before /api/defects/:id.
function defectRoutes(service, { clock = () => new Date() } = {}) {
  return [
    ['GET', '/api/meta', async (req, res) => {
      sendJson(res, 200, { data: { severities: SEVERITIES, components: COMPONENTS, statuses: STATUSES, transitions: TRANSITIONS, responseSlaHours: RESPONSE_SLA_HOURS } });
    }],
    ['GET', '/api/summary', async (req, res) => {
      sendJson(res, 200, { data: service.summary() });
    }],
    ['GET', '/api/defects', async (req, res, { query }) => {
      const filters = {
        status: query.get('status') || undefined,
        severity: query.get('severity') || undefined,
        component: query.get('component') || undefined,
      };
      const breached = parseBreachedFilter(query);
      sendJson(res, 200, { data: withSla(service.list(filters), { now: clock(), breached }) });
    }],
    ['GET', '/api/defects/:id', async (req, res, { params }) => {
      sendJson(res, 200, { data: service.get(params.id) });
    }],
    ['POST', '/api/defects', async (req, res) => {
      sendJson(res, 201, { data: service.log(await readJsonBody(req)) });
    }],
    ['PATCH', '/api/defects/:id/status', async (req, res, { params }) => {
      const body = await readJsonBody(req);
      sendJson(res, 200, { data: service.move(params.id, body.status) });
    }],
  ];
}

module.exports = { defectRoutes };
