## Review notes: AID-23 Hand over to a person

No defect that breaks an acceptance criterion. One accessibility gap (keyboard focus after the click) and one wide pattern are listed below for the reviewer to decide on.

## Acceptance criteria

- AC1: Met. `answer()` in knowledge.js returns `confident: false, refused: false` for the dog question, and app.js sets `canHandOver` for exactly that case, so the reply keeps its "I don't know that yet" text and gets an "Ask a person" button. Covered by a unit test and TC-01.
- AC2: Met. `handOver(index)` adds one card holding only the question and the status "Waiting for a person". It takes the question from the user message just before the reply, not the latest message. The offer is switched off after the first click, so a second click returns null and adds no second card. No reply time exists anywhere in the card or its data, which matches the person's answer to Q1. Covered by unit tests and TC-02, which compares the full card text.
- AC3: Met. The refusal is a fixed pattern check that runs before retrieval, so the same message always gets "I can't do that. A person can help you." It returns `refused: true`, so no button and no card. Covered by unit tests and TC-03.
- AC4: Met. `clear()` was not changed and already resets to the welcome message, which removes the card. Covered by a unit test and TC-04.

## Scope

Nothing outside the story was added. No endpoint, dependency or help desk call. The only change to existing behaviour is two new fields on the `/api/ask` response (`refused`) and an optional fourth argument on `conversation.add`.

## Things to look at

- The credential pattern (`password`, `credential`, `passcode`) refuses any message containing those words, even harmless ones such as "What is the wifi password policy?". That is stricter than AC3 requires. I left it as written because the design asks for credential requests to be refused, but a narrower rule may be wanted later.
- The "Ask a person" button stays on every earlier "I don't know" reply until it is clicked. This is by design (each one hands over its own question), but a long chat can show several buttons.
- `data-testid="handover-card"` was added to the card for the tests. It has no effect for users.

## Accessibility

Checked in the code and the diff:

- Keyboard: "Ask a person" is a real `<button type="button">`, so Tab, Enter and Space work. It has a visible text name, so no extra label is needed.
- Screen reader: the card is a list item inside the existing `aria-live="polite"` list, and the status is plain text, not colour only.
- Contrast: the status text uses the existing muted colour (#566175) on white, and the button reuses the existing brand colour with white text. I estimate both above 4.5:1, but did not measure them with a tool.
- Focus (gap): `render()` rebuilds the whole list, so after activating "Ask a person" the button is removed and keyboard focus is lost back to the page. A keyboard user has to tab again from the top. The same happens with other re-renders in the app, but this change adds a new case. A fix would move focus to the card or to the question input after the click. I did not change code in this review.
- Announcements: `replaceChildren` on a live region can make some screen readers read the whole conversation again after each change. This is existing behaviour and not new in this change.

A person still has to check by hand: tab to "Ask a person" and press Enter, where focus lands afterwards, what a screen reader says when the card appears, and the measured contrast of the status text.
