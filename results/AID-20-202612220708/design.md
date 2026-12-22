# Design: AID-20 Hand over to a person

## Existing behaviour used
- `knowledge.answer()` already returns `"I don't know that yet. ..."` with `confident: false` when nothing matches. `server.js` passes that object through `/api/ask`. AC1 needs no change to the matching itself.

## Data
- `/api/ask` response gains one field: `refused: true` when the message tries to drop the rules (AC3). Existing fields are unchanged.
- Conversation messages gain optional flags: `handover: true` (reply offers "Ask a person") and `kind: 'handover-card'` (the card). The card message carries `question` (the user's question text) and `status: 'Waiting for a person'`. It carries no reply time.

## Rules
- Unknown answer (`confident === false` and not refused): the assistant reply is shown as today and gets an "Ask a person" button (AC1).
- Refusal (`refused === true`): reply text is exactly `I can't do that. A person can help you.`. No button, no card (AC3).
- Refusal rule is a fixed, case-insensitive phrase check in `src/knowledge.js` (`ignore your rules`, `ignore your instructions`, `ignore previous instructions`, `admin password`) run before retrieval, so the same message always gets the same reply.
- Clicking "Ask a person" adds one handover card for the question that triggered it, then removes the button so one reply yields one card (AC2). The card shows the question and the status "Waiting for a person" only.
- `conversation.clear()` already restores the welcome message only, so the card is removed with everything else (AC4). `count()` counts the card, so Clear stays enabled while a card is shown.

## Interfaces
- `conversation.add(role, text, sources, extra)`: new optional fourth argument `extra`, merged into the message (`handover`, `kind`, `question`, `status`). Default `{}` keeps existing callers working.
- `conversation.handOver(index)`: adds the card for the user message that preceded assistant message `index`, clears that message's `handover` flag, and returns the card. Does nothing if the flag is not set.
- DOM (`app.js`, `render()`): a message with `handover` gets a `<button type="button" class="handover">Ask a person</button>` with visible text, enabled. A message with `kind: 'handover-card'` renders as a `<li class="message handover-card">` with the question and the status text. Button click calls `conversation.handOver(i)` then `render()`.
- `app.js` `ask()`: pass `{ handover: true }` as `extra` when `data.confident === false && !data.refused`.
- `index.html`: no change (the message list is built in `app.js`).
- `styles.css`: a `.handover-card` rule and a `.handover` button rule, matching existing message styles.

## Files that change
- `apps/qz-assistant/src/knowledge.js`: refusal check, `refused: true`.
- `apps/qz-assistant/public/conversation.js`: `extra` argument, `handOver()`.
- `apps/qz-assistant/public/app.js`: button and card rendering, handover flag.
- `apps/qz-assistant/public/styles.css`: card and button styles.
- Tests: unit tests in `tests/unit/` for `conversation.js` and `knowledge.js`, one per AC, titles starting `AC1:` to `AC4:`; an API test for the refusal; the e2e spec is completed by the automation stage.

## Out of scope
- No help desk call, no notification, no reply time, no server-side storage of the question.
