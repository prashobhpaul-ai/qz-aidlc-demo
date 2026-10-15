---
name: test-suite-design
description: Assemble smoke, regression, risk-based and change-based suites from approved cases and the existing automation suite, with runtime estimates, budgets, held-out flaky tests and the exact Playwright/CI command per suite; select tests for a code change. Use when someone asks which tests to run, how to build a smoke or regression pack, what a change affects, or how long a suite takes.
---

# Test suite design

1. Approve cases first (`bun .kiro/tools/qz-ta.ts mark <ids|P1,P2|all> approved --by <name>`), or preview with `--include-drafts`.
2. Change impact (optional): `bun .kiro/tools/qz-ta.ts impact --base <ref> --repo <app-repo>` or `--changed <file-list.txt>`.
3. `bun .kiro/tools/qz-ta.ts suite [--history <test-history.jsonl>]` → `test-suites.json` + `test-suites.md`.

Smoke = P1 happy paths for the work item + related smoke tests the suite has, inside the smoke budget. Regression = everything approved + related tests. Risk = top-N by risk score and failure history. Change = tests the diff touches. Flaky tests (from history) are held out and listed, never silently dropped.
