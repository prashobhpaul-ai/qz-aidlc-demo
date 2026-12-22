## Summary
When the assistant says "I don't know that yet", people can now press "Ask a person" and get a card that keeps their question with the status "Waiting for a person", so the question is not lost. A message that asks the assistant to drop its rules now gets a fixed refusal instead.

## What changed
- apps/qz-assistant/src/knowledge.js: new `asksToDropRules(question)`, checked before retrieval. `answer()` now also returns `refused`, and a refused message gets "I can't do that. A person can help you."
- apps/qz-assistant/public/conversation.js: `add()` takes an optional fourth argument for extra fields. New `handOver(index)` adds one handover card with the question and the status, and removes the offer so a second click adds nothing.
- apps/qz-assistant/public/app.js: shows an "Ask a person" button under replies that are not confident and not refused, and draws the handover card.
- apps/qz-assistant/public/styles.css: styles for the button and the card.
- Tests: unit tests in conversation.test.mjs and knowledge.test.js, and four end-to-end specs in aid-23.spec.js with two small additions to the page object.

## How I tested
- Unit and API tests: 29 of 29 passed.
- End-to-end tests in Chromium: 10 of 10 passed, including the four new specs for AC1 to AC4.
- Not checked by hand: keyboard focus after clicking "Ask a person" and screen reader output (see the review notes).

## Notes for the reviewer
- Decision from the person: the card promises no reply time. It shows only the question and "Waiting for a person".
- Nothing is sent anywhere. The card lives in the page and "Clear conversation" removes it.
- Left out on purpose: a real help desk, notifications, and any reply-time estimate.
- Start with `asksToDropRules` in knowledge.js. The credential words (password, credential, passcode) refuse any message containing them, which is wider than the story asks.
- After the click the button disappears and keyboard focus is lost. I noted this in the review notes and did not fix it here.
