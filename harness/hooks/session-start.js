'use strict';

// Kiro SessionStart hook (.kiro/hooks/qz-session-start.json): gives a new chat the harness rules and where the run is.

const { readPayload } = require('./payload');

(async () => {
  try {
    const turns = require('../lib/turns');
    process.stdout.write(`${turns.onSessionStart(await readPayload())}\n`);
  } catch { /* never block a chat from starting */ }
  process.exit(0);
})();
