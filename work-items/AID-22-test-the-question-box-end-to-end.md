---
key: AID-22
summary: Test the question box end to end
type: Story
priority: Medium
requester: Quality manager
labels: ai-stlc, tests
flow: ai-stlc
alias: tests
---

## Story

As a quality manager, I want the question box covered by automated tests, so that a change that breaks it is caught before release.

## Acceptance criteria

- AC1: Given the chat is open, when I type "Who approves a gate?" and press Enter, then the answer is shown with the name of its source document.
- AC2: Given I have asked a question, when the answer is shown, then the question box is empty and ready for the next question.
- AC3: Given the question box is empty, when I press Enter, then no message is added to the conversation.

## Scope

In:
- End-to-end tests for the question box in a real browser

Out:
- Any change to the product code
- Voice input

## Open questions

## Notes

A test-only story. If a test finds a defect, it is reported and not worked around.
