## Summary
People using the QualiZeal Assistant can now clear the conversation and start a new topic without the old answers in the way, and without reloading the page.

## What changed
- `public/index.html`: added a "Clear conversation" button in the chat panel's options row, with an aria-label, disabled by default.
- `public/conversation.js`: added `clear()`, which resets the message list to just the welcome message. No DOM, so it is unit tested.
- `public/app.js`: wired the button. On click it stops any answer being read aloud, clears the conversation, and re-renders. `render()` now also disables the button whenever there are no exchanged messages.
- `public/styles.css`: styled the button as a secondary control and laid out the options row.
- `tests/unit/conversation.test.mjs`: two unit tests for `clear()`, covering AC1 and the count that drives AC3.
- `tests/e2e/aid-5.spec.js` and `tests/e2e/pages/assistant.page.js`: completed the three end-to-end specs and added a `clearConversation()` method and `clearButton` locator to the page object.

## How I tested
- Unit and API (node:test): 17/17 passed.
- End to end (Playwright, real browser): 6/6 passed, all three AID-5 test cases executed.
- By hand, the thing worth checking: turn on "Read answers aloud", ask a question, and clear while it is still speaking — the speech stops.

## Notes for the reviewer
- The person decided clearing happens right away with no confirmation (nothing is saved anywhere), so there is deliberately no confirm prompt or undo.
- Look first at the click handler in `app.js`: it stops speech before clearing, which is AC2.
- State lives in `conversation.js` so it stays unit tested; the DOM wiring is in `app.js`. Server-side history and export were out of scope.
