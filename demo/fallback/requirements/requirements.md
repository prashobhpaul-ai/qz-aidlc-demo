# Requirements: AID-5 Clear the conversation

## User story

As an employee using the QualiZeal Assistant, I want to clear the conversation, so that I can start a new topic without the old answers in the way.

## Acceptance criteria

- AC1: Given a conversation with at least one question and answer, when I click "Clear conversation", then all messages are removed and only the welcome message is shown.
- AC2: Given the assistant is reading an answer aloud, when I click "Clear conversation", then the speech stops.
- AC3: Given the conversation has no questions yet, when the chat is shown, then the "Clear conversation" button is disabled.

## Scope

In:
- A "Clear conversation" button in the chat panel, under the question box
- Stopping any answer being read aloud when the conversation is cleared
- Emptying the question box when the conversation is cleared

Out:
- Saving or exporting conversations
- Server-side history (the assistant keeps no history on the server)
- A confirmation step before clearing

## Open questions

- None left open.
