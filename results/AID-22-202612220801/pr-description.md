## Summary
This adds end-to-end tests for the question box, so a change that breaks asking a question, clearing the box, or submitting an empty box is caught before release. It changes no product code.

## What changed
- apps/qz-assistant/tests/e2e/aid-22.spec.js: three Playwright tests, one per acceptance criterion. AC1 asks "Who approves a gate?" with Enter and checks the answer shows "Source: approvals.md". AC2 checks the box is empty and editable after the answer. AC3 presses Enter in an empty box and checks no message is added.
- apps/qz-assistant/tests/e2e/pages/assistant.page.js: added `askWithEnter`, `pressEnterInQuestionBox` and `questionBox`, so the spec has no raw selectors.

## How I tested
- Ran the new spec on its own: 3 of 3 passed.
- Full run: unit and API 29/29, end to end 13/13 in Chromium. All three test cases ran.
- Nothing checked by hand.

## Notes for the reviewer
- Start with the AC3 test. It asserts that nothing happens, so it is the one most worth a second look.
- The requirements had no open questions, so no clarifying questions were asked.
- Voice input is left out on purpose.
