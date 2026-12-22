'use strict';

// Kiro UserPromptSubmit hook (.kiro/hooks/qz-human-turn.json). Records approvals and answers from the person's own
// message, then gives the agent the harness's status for the turn (stdout at exit 0 reaches the agent).

const { readPayload } = require('./payload');

(async () => {
  try {
    const turns = require('../lib/turns');
    const text = await turns.onPrompt(await readPayload());
    if (text) process.stdout.write(`${text}\n`);
  } catch (e) {
    process.stdout.write(`QZ harness: the message hook hit an error (${e.message}). Run node harness/run.js status.\n`);
  }
  try { require('../lib/oversight').publish(); } catch { /* the dashboard is a convenience */ }
  // No process.exit() here: on Windows, Node can abort ("Assertion failed ... async.c") when a process is killed while a
  // network connection from an earlier call is still closing. Let it end on its own, with a cap of a few seconds.
  process.exitCode = 0;
  setTimeout(() => process.exit(0), 8000).unref();
})();
