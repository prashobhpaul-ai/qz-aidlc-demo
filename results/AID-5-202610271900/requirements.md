# Requirements: AID-5 Clear the conversation

## User story

As an employee using the QualiZeal Assistant, I want to clear the conversation, so that I can start a new topic without the old answers in the way.

## Acceptance criteria

- AC1: Given a conversation with at least one question and answer, when I click "Clear conversation", then all messages are removed immediately without a confirmation prompt and only the welcome message is shown.
- AC2: Given the assistant is reading an answer aloud, when I click "Clear conversation", then the speech stops.
- AC3: Given the conversation has no questions yet, when the chat is shown, then the "Clear conversation" button is disabled.

## Scope

In:
- A "Clear conversation" button in the chat panel
- Clearing removes all exchanged messages and restores the single welcome message
- Stopping speech that is playing when the conversation is cleared
- The button is disabled while the conversation holds no exchanged questions (only the welcome message), and enabled once at least one question has been asked

Out:
- A confirmation prompt before clearing (decided: clear immediately, nothing is saved so the action is low-risk)
- An undo option after clearing
- Saving or exporting conversations
- Server-side history (the assistant keeps no history on the server)

## Open questions

- None. The story's open question (confirm before clearing?) was answered by the Delivery manager's team: clear immediately, no confirmation.

## Decisions from the person

- Q1: When the employee clicks "Clear conversation", should the assistant confirm first before clearing? -> (a) No confirmation — clear immediately (fastest, matches a lightweight chat; clearing is low-risk since nothing is saved) (prashobh-ai)

<!-- added by the QualiZeal harness from the recorded answers -->
