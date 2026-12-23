---
summary: Test the loan search end to end
type: Story
priority: Medium
requester: Head of quality
labels: ai-stlc, tests
flow: ai-stlc
alias: tests
---

## Story

As a head of quality, I want the loan search covered by automated tests, so that a change that breaks it is caught before release.

## Acceptance criteria

- AC1: Given the desk is open, when I search for "castellan", then the 2 loans to Castellan Prime are listed.
- AC2: Given I searched for "castellan", when I clear the search, then all 6 loans are listed again.
- AC3: Given the desk is open, when I search for a loan that does not exist, then the text "No loan matches your search." is shown.

## Scope

In:
- End-to-end tests for the loan search in a real browser

Out:
- Any change to the product code

## Open questions

## Notes

A test-only story. If a test finds a defect, it is reported and not worked around.
