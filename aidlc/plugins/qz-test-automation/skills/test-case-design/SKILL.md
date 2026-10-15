---
name: test-case-design
description: Design test cases from a story, Jira export or Gherkin feature with named techniques (equivalence partitions, boundary values, decision tables, all-pairs, state transitions, authorisation, end to end, parity, accessibility), multiple-choice questions for ambiguity, quality scoring, duplicate detection against the existing suite and traceability. Use whenever someone asks for test cases, test scenarios, a test design, a test plan from a story, or wants to know what to test.
---

# Test case design

Deterministic commands first; judgement only for what they cannot decide. Commands: `bun .kiro/tools/qz-ta.ts <command>`.

1. `doctor` — stop on any FAIL.
2. `intake <story>` → `test-basis.json` + questions file. Answer the questions (AI-DLC question flow), then `answers <basis> <questions>`.
3. `design` → cases with technique, level, priority (from risk), tags, automation score.
4. `scan <automation-repo>` (once) → step library; `enrich` → executable steps bound to existing code.
5. `quality`, `dedupe`, `coverage` → fix gaps; add judgement cases with technique `agent:<name>`.
6. `export` → `test-cases.md` (gate), `test-cases.xlsx`, `xray-import.csv`, Gherkin.

Rules: never invent a limit or an expected value; an unconfirmed limit is a question. One behaviour per case. Synthetic data only. Techniques: `.kiro/knowledge/qz-test-automation-shared/test-design-techniques.md`.
