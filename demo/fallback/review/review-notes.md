# Review notes: AID-5 Clear the conversation

No defects found. Each acceptance criterion checked against the diff:

- AC1 (clear leaves only the welcome message): `clear()` in public/conversation.js keeps only the welcome message; app.js re-renders after clearing. Covered by a unit test and by TC-01.
- AC2 (speech stops): `clearConversation()` in app.js calls `stopSpeaking()` before clearing. Covered by TC-02 with the fake speech engine, which shows the last call is cancel.
- AC3 (button disabled when empty): `render()` sets `clearButton.disabled` from `isEmpty()`, so it is right on load and after every change. Covered by two unit tests and TC-03.

Smaller points:
- The question box is also emptied on clear, as the person decided. Focus returns to it, which helps keyboard users.
- No confirmation step, also as decided. If that ever changes, the click handler is the one place to add it.
- No new dependencies, no server change, no console output left in.
