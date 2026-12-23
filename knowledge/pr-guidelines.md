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

3 to 6 sentences, first person, posted when the change is approved. Example of the tone:

> This lets the desk record a part return without closing the loan. The interesting part is in desk.js: the quantity check looks at what is still on loan, not at the original size, which was AC2. I kept the page free of rules, so the message you see comes from the same check the API uses. If you try one thing by hand, return more shares than are left and read the message.
