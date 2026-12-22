---
key: AID-5
summary: Clear the conversation
type: Story
priority: Medium
requester: Delivery manager
labels: ai-dlc, ui, done
---

## Story

As an employee using the QualiZeal Assistant, I want to clear the conversation, so that I can start a new topic without the old answers in the way.

## Acceptance criteria

- AC1: Given a conversation with at least one question and answer, when I click "Clear conversation", then all messages are removed and only the welcome message is shown.
- AC2: Given the assistant is reading an answer aloud, when I click "Clear conversation", then the speech stops.
- AC3: Given the conversation has no questions yet, when the chat is shown, then the "Clear conversation" button is disabled.

## Scope

In:
- A "Clear conversation" button in the chat panel
- Stopping speech that is playing when the conversation is cleared

Out:
- Saving or exporting conversations
- Server-side history (the assistant keeps no history on the server)

## Open questions

- Should clearing ask the person to confirm first? (owner: Delivery manager)

## Notes

The chat lives in public/app.js and public/conversation.js; voice is in public/voice.js.
