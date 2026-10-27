## Summary

People using the QualiZeal Assistant can now clear the conversation and start a fresh topic without reloading the page. Clearing removes the questions and answers, leaves the welcome message, and stops any answer that is being read aloud.

## What changed

- `public/conversation.js`: added `clear()`, which resets the conversation to the single welcome message. The state stays DOM-free so it is unit tested.
- `public/index.html`: added a "Clear conversation" button in the chat panel, disabled by default.
- `public/app.js`: wired the button to stop speech, clear the conversation, and re-render; `render()` now keeps the button disabled while there is nothing to clear.
- `tests/unit/conversation.test.mjs`: added unit tests for the clear logic and the disabled condition (AC1, AC3).
- `tests/e2e/aid-5.spec.js` and `tests/e2e/pages/assistant.page.js`: completed the three end-to-end cases and added the page-object method they use.

## How I tested

- Unit and API tests: 19/19 passed.
- End to end in a real browser (chromium): 6/6 passed, including clear-to-welcome, speech stops on clear, and the button's disabled state.
- By hand: turned on "Read answers aloud", asked a question, and clicked clear while it was speaking; the speech stopped and only the welcome message remained.

## Notes for the reviewer

- Look first at the click handler in `public/app.js`: it calls `stopSpeaking()` before clearing, which is AC2.
- The person decided clearing should happen immediately with no confirmation prompt, since nothing is saved. AC1 reflects that.
- Left out on purpose: a confirmation dialog, an undo option, and any saving or exporting of conversations.
