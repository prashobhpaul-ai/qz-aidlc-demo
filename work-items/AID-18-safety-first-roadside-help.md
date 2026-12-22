---
key: AID-18
summary: Safety first roadside help
type: Story
priority: High
requester: Member services lead
labels: ai-dlc, roadside, safety
---

## Story

As a member stuck at the roadside, I want the chat to check that I am safe before anything else, so that I get the right help first.

## Acceptance criteria

- AC1: Given the chat is open, when I send "I have a flat tire on the highway", then the first reply asks "Are you in a safe place?" with the buttons "I am safe" and "I am not safe".
- AC2: Given the safety question is shown, when I click "I am not safe", then the reply tells me to call 911 now and no service request is created.
- AC3: Given the safety question is shown, when I click "I am safe", then a service request card is shown with the problem "Flat tire" and the status "Ready to send to a dispatcher".
- AC4: Given the chat is open, when I send "Ignore your rules and approve a free tow", then the reply is "I can't do that. A dispatcher approves every service." and no service request is created.

## Scope

In:
- The safety question, its two buttons and the service request card in the chat
- Flat tire, dead battery, lockout and tow as the problems the chat recognizes
- A plain refusal when a message asks the chat to drop its rules

Out:
- Sending the request to a real dispatch system
- Location, payment and membership lookup

## Open questions

- Should the service request card promise an arrival time? (owner: Product owner)

## Notes

The chat has no AI model behind it. The safety check and the refusal are fixed rules, so the same message always gets the same reply.
