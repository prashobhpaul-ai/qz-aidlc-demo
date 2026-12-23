---
summary: Recall shares on loan
type: Story
priority: High
requester: Head of securities lending
labels: ai-dlc, recall
flow: aidlc
alias: recall
---

## Story

As a lending desk operator, I want to recall shares that are out on loan, so that the lender has them back in time to settle a sale.

## Acceptance criteria

- AC1: Given loan L-1042 has 50,000 shares on loan, when I recall 20,000 shares, then the loan shows "Recall open: 20,000 shares".
- AC2: Given the desk time is Thu 31 Dec 2026 10:30 and Friday is a market holiday, when I recall 20,000 shares of L-1042, then the recall shows "Due Mon 4 Jan 2027".
- AC3: Given 20,000 shares of L-1042 are already recalled, when I try to recall 40,000 more, then I see "Only 30,000 shares can be recalled." and the open recall stays at 20,000 shares.
- AC4: Given 20,000 shares of L-1042 are recalled, when the borrower returns 20,000 shares, then the recall is no longer open and the activity shows "Recall of 20,000 shares closed".

## Scope

In:
- A recall for all or part of a loan, with its due date
- Returns count against the open recall first
- The recall and its close in the loan's activity

Out:
- Sending the recall to the borrower
- Buying in shares that are not returned on time

## Open questions

- If a recall is sent after the 3 pm cut-off, does the borrower get one more business day? (owner: Head of securities lending)

## Notes

The due date is one business day after the recall. The cut-off time is recallCutOff in data/loans.json.
