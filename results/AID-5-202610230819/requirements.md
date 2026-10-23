# Requirements: AID-5 Clear the conversation

## User story

As an employee using the QualiZeal Assistant, I want to clear the conversation, so that I can start a new topic without the old answers in the way.

## Acceptance criteria

- AC1: Given a conversation with at least one question and answer, when I click "Clear conversation", then all messages are removed immediately without a confirmation prompt and only the welcome message is shown.
- AC2: Given the assistant is reading an answer aloud, when I click "Clear conversation", then the speech stops.
- AC3: Given the conversation has no questions yet, when the chat is shown, then the "Clear conversation" button is disabled.

## Scope

In:
- A "Clear conversation" button in the chat panel, with a visible label or aria-label
- Clearing immediately on click, with no confirmation prompt (nothing is saved anywhere)
- Resetting the conversation to show only the welcome message
- Stopping any speech that is playing when the conversation is cleared
- Disabling the button while the conversation has no exchanged messages (welcome only)

Out:
- A confirmation prompt or undo
- Saving or exporting conversations
- Server-side history (the assistant keeps no history on the server)

## Open questions

- None. The one open question from the story (confirm before clearing?) was answered: clear right away, no confirmation. (owner: Delivery manager)

## Decisions from the person

- Q1: When the employee clicks "Clear conversation", should it clear right away or ask them to confirm first? -> (a) Clear right away, no confirmation (fastest; nothing is saved anywhere so there is little to lose) (prashobh-ai)

<!-- added by the QualiZeal harness from the recorded answers -->
