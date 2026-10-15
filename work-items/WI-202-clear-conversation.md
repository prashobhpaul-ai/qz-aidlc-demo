# WI-202 Clear the conversation

- app: apps/qz-assistant
- requester: Delivery manager

As an employee using the assistant on a shared screen, I want a Clear button that empties the conversation, so that the next person starts fresh.

## Acceptance Criteria

AC1: Given a conversation with at least one question and answer, When I press Clear, Then all messages are removed and the welcome message is shown again.

AC2: Given the assistant is speaking, When I press Clear, Then speech stops immediately.

AC3: Given the page, When the conversation is cleared, Then the transcript endpoint still returns the earlier turns (clearing the screen does not delete the record).

## Interfaces

- Assistant screen: Clear button next to Stop talking

## Scope

Touches apps/qz-assistant/public (index.html, app.js) and the unit tests in apps/qz-assistant/test. No server change.
