---
key: AID-4
summary: Company assistant with voice
type: Story
priority: High
requester: Delivery manager
labels: ai-dlc, voice, done
---

## Story

As an employee, I want to ask the company assistant a question by typing or speaking, so that I get an answer from our own documents without searching for them.

## Acceptance criteria

- AC1: Given a question the company documents cover, when I ask it, then the answer is shown with its source document.
- AC2: Given a question the documents do not cover, when I ask it, then the assistant says it does not know instead of guessing.
- AC3: Given "Read answers aloud" is on, when an answer arrives, then it is read aloud.

## Scope

In:
- Typed and spoken questions
- Answers from the documents in apps/qz-assistant/knowledge

Out:
- Any external service or API key

## Open questions

## Notes

Delivered. Its end-to-end tests are kept as a regression suite (tests/e2e/aid-4-assistant.spec.js).
