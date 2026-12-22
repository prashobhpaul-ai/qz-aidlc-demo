# Review notes: AID-20 Hand over to a person

No defects found against the acceptance criteria. One accessibility gap is listed below (focus after the click).

## Acceptance criteria
- AC1: `knowledge.answer()` already returned "I don't know that yet. ..." with `confident: false`. `app.js` now adds `{ handover: true }` to that reply, and `render()` draws an "Ask a person" button on it. Covered by unit, API and TC-01.
- AC2: `conversation.handOver(index)` adds one card with the user's question and the status "Waiting for a person", then clears the flag so the button goes away. The card holds no reply time, which matches the person's answer to Q1. The unit test checks the card has no reply-time wording, and TC-02 checks the card text is exactly the question plus the status.
- AC3: `knowledge.js` checks four fixed phrases before retrieval and returns the exact refusal text with `refused: true`. `app.js` only offers the button when `confident === false && !refused`, so no button and no card appear. Covered by unit, API and TC-03.
- AC4: `clear()` was not changed; it restores the welcome message only, so the card goes with the rest. `count()` includes the card, so Clear stays enabled while a card is shown. Covered by a unit test and TC-04.

## Risks and things I would check
- The refusal check is a plain substring match on four phrases. "admin password" also refuses an innocent question such as "Who resets the admin password?". This follows the design, but it is a narrow rule that a reviewer should know about.
- The refused reply has `confident: false` as well as `refused: true`. Any future caller that reads only `confident` will treat a refusal as an unknown answer. `app.js` handles it correctly today.
- `handOver()` finds the question by looking back for the nearest earlier user message. That is right for the current flow, where each reply follows one question.
- Nothing is sent anywhere. The card is display only, as the scope says.

## Accessibility
Checked in the code:
- "Ask a person" is a real `<button type="button">` with visible text, so it has a name, is reachable with Tab and works with Enter and Space.
- The message list has `aria-live="polite"`, so the new card text (question, then status) is announced when it is added. Question and status are separate paragraphs, so they are read as two phrases.
- Colours reuse the existing palette: brand blue text on white for the button, muted grey on white for the status. Both look well above 4.5:1 by calculation. The button keeps the existing focus outline.

Gap:
- Clicking the button removes it on the next render, so keyboard focus falls back to the page. A keyboard user has to Tab from the top again. Moving focus to the card or the question box after the click would fix it. This is a small follow-up, not a blocker for the criteria.

Not checked, a person should do by hand:
- A screen reader (NVDA or VoiceOver) to confirm the announcement order and that nothing is read twice, since the whole list is rebuilt on every render.
- Contrast measured in a browser, and the layout at 200% zoom.
