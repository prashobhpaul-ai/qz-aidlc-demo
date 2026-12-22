# Requirements: AID-22 Test the question box end to end

## User story

As a quality manager, I want the question box covered by automated tests, so that a change that breaks it is caught before release.

## Acceptance criteria

- AC1: Given the chat is open, when I type "Who approves a gate?" and press Enter, then the answer is shown with the name of its source document.
- AC2: Given I have asked a question, when the answer is shown, then the question box is empty and ready for the next question.
- AC3: Given the question box is empty, when I press Enter, then no message is added to the conversation.

## Scope

In:
- End-to-end tests for the question box in a real browser (Playwright, page-object framework in apps/qz-assistant/tests/e2e)
- One test per criterion above. AC1 checks the shown "Source:" line names a document. AC3 checks the message count is unchanged (only the welcome message remains).

Out:
- Any change to the product code
- Voice input (microphone button)

## Open questions

- None. The code reads as the criteria describe: the form submit handler ignores empty text, clears the box after a question is sent, and renders a "Source:" line for answers with sources. If a test shows otherwise, it is reported as a defect and not worked around. (owner: quality manager)
