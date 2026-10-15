'use strict';

const { sendJson, readJsonBody } = require('../lib/http');

// Each route: [method, pattern, handler]. Specific paths before parameterised ones.
function chatRoutes(engine, { clock = () => new Date(), transcript } = {}) {
  return [
    ['GET', '/api/meta', async (req, res) => {
      sendJson(res, 200, { data: { name: 'QualiZeal Assistant', sections: engine.size, voice: { input: 'browser SpeechRecognition', output: 'browser speechSynthesis' } } });
    }],
    ['POST', '/api/chat', async (req, res) => {
      const body = await readJsonBody(req);
      const reply = engine.answer(body.question);
      const turn = { at: clock().toISOString(), question: String(body.question).slice(0, 500), answered: reply.answered, confidence: reply.confidence, viaVoice: body.viaVoice === true };
      if (transcript) transcript.push(turn);
      sendJson(res, 200, { data: { ...reply, at: turn.at } });
    }],
    ['GET', '/api/transcript', async (req, res) => {
      sendJson(res, 200, { data: transcript ? transcript.slice(-50) : [] });
    }],
  ];
}

module.exports = { chatRoutes };
