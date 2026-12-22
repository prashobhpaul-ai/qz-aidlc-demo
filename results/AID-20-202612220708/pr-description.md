## Summary
When the assistant does not know the answer, the person can now press "Ask a person" and see a handover card with their question and the status "Waiting for a person". A message that asks the assistant to drop its rules gets a plain refusal instead.

## What changed
- `src/knowledge.js`: a fixed, case-insensitive check for four phrases runs before retrieval. A match returns "I can't do that. A person can help you." with `refused: true`.
- `public/conversation.js`: `add()` takes an optional fourth argument for extra message fields. New `handOver(index)` adds one card for the question behind that reply and removes the button's flag.
- `public/app.js`: unknown replies get an "Ask a person" button; the card is drawn with the question and the status only. Refusals get neither.
- `public/styles.css`: styles for the button and the card, using existing colours.
- Tests: unit tests for `conversation.js` and `knowledge.js`, two API tests, and the end-to-end spec `tests/e2e/aid-20.spec.js` with new page-object methods.

## How I tested
- Unit and API: 29 of 29 pass with `node --test`.
- End to end in Chromium: 10 of 10 pass, including TC-01 to TC-04 for this story.
- I did not test with a screen reader.

## Notes for the reviewer
- The card shows no reply time. That was the Product owner's answer to the clarifying question.
- Start with `handOver()` in `conversation.js` and the refusal check in `knowledge.js`.
- The refusal phrases are a plain substring match, so "admin password" in any question is refused.
- After the button is clicked it disappears and keyboard focus is lost. I left it as a follow-up.
- Nothing is sent to a help desk. The card is display only, as the scope says.
