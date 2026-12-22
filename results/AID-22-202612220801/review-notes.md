# Review notes: AID-22 Test the question box end to end

No defects found. The product behaves as the three criteria describe, and no product code was changed.

## Criteria check

- AC1: TC-01 types "Who approves a gate?", presses Enter (not the Ask button) and checks the last message contains the answer text and "Source: approvals.md". Covered.
- AC2: TC-02 asks the same question and checks the question box is empty and editable once the answer is shown. Covered.
- AC3: TC-03 presses Enter in an empty box and checks the message count is unchanged and the box is still empty. Covered.
- Scope: the diff touches only tests/e2e/aid-22.spec.js and the page object. Voice input is not tested, as agreed.

## Risks

- TC-03 asserts that nothing happens. `toHaveCount(before)` passes the moment the count matches, so a message added a moment later by a bug would not be caught. The risk is small because the handler ignores empty text synchronously, but a person may want to add a short settle check.
- TC-01 matches the answer text "A person approves every gate". If the wording in approvals.md changes, the test fails for a reason unrelated to the question box. The "Source:" check is the one AC1 requires.
- The new page-object methods (`askWithEnter`, `pressEnterInQuestionBox`, `questionBox`) add to a shared file. Existing specs are unaffected, and the full end-to-end run passed 13/13.

## Accessibility

Checked in the page markup and the new tests:
- Keyboard: the tests submit with Enter from the question box, so the keyboard path for asking is now exercised.
- Visible names: the input has a label ("Your question", visually hidden) and the buttons have names (Ask, Speak your question, Clear conversation).
- Announcements: the message list has `aria-live="polite"`, so new answers are announced.

Not checked, and needs a person:
- Contrast of text and controls (no visual check was run).
- Actual screen reader output, and whether the hidden label is read in the order expected.
- The tests do not assert any accessibility behavior; they cover the three criteria only.
