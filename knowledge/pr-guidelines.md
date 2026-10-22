# Pull request write-up

Write the way a careful teammate writes: plain, specific, short. The reader is a reviewer with five minutes.

## pr-description.md

```
## Summary
One or two sentences: what the person using the product can now do, and why.

## What changed
- One line per meaningful change, naming the file and what it does now.

## How I tested
- What ran and what it showed (unit, API, end to end), and anything checked by hand.

## Notes for the reviewer
- Where to look first, any decision made from the person's answers, anything left out on purpose.
```

Do: name files and behaviour. Say "I". Mention the decisions the person made in the clarifying questions.
Do not: use marketing words ("seamless", "robust", "leverage"), emoji, or restate the evidence table the harness adds.

## pr-comment.md

3 to 6 sentences, first person, posted when the change is approved in Kiro. Example of the tone:

> This adds a Clear conversation button so people can start a fresh topic without reloading the page. The interesting part is in app.js: clearing also stops any answer that is being read aloud, which was AC2. I kept the conversation state change in conversation.js so it is covered by unit tests. If you check one thing by hand, turn on "Read answers aloud", ask a question and clear while it is speaking.
