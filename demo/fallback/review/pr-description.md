## Summary

People can now clear the assistant's conversation with one click and start a new topic, instead of reloading the page. If an answer is being read aloud, clearing stops it.

## What changed

- `public/conversation.js`: added `clear()`, which keeps only the welcome message, and `isEmpty()`, which says whether there is anything to clear.
- `public/app.js`: the new Clear conversation button stops any speech, clears the conversation and the question box, re-renders and puts the cursor back in the question box. `render()` now enables or disables the button.
- `public/index.html` and `styles.css`: the button sits under the question box, next to "Read answers aloud". It starts disabled.
- `tests/unit/conversation-clear.test.mjs`: unit tests for clearing and for the button's empty state.
- `tests/e2e/aid-5.spec.js` and the page object: end-to-end tests for the three acceptance criteria, plus `clear()` and `clearButton()` on the page object.

## How I tested

- Unit and API tests with node:test, all passing, including the four new ones.
- End-to-end tests in a real browser: the three AID-5 cases and the AID-4 regression suite, all passing. The speech case uses the page object's fake speech engine so it can check that clearing cancels speech.

## Notes for the reviewer

- Two decisions came from the clarifying questions: no confirmation before clearing, and the question box is emptied too.
- Nothing changes on the server; the assistant still keeps no history there.
