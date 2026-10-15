---
inclusion: always
description: Working rules for intelligent test automation (qz-test-automation plugin). The platform rules already cover guardrails; these add the testing discipline.
---

# Test automation working rules

- Deterministic first: anything a rule can decide (parsing a story, test design techniques, step checks, duplicates, coverage, suites, lint, run classification) runs as `bun .kiro/tools/qz-ta.ts <command>`. Spend model reasoning only on judgement.
- Evidence only: report a test, a run or a count only from output produced in this session, and show the command. If a repository, file, runner or environment is missing, stop and say so. Never describe results you did not see and never substitute a mock for a missing system.
- Never make a run green by skipping, weakening an assertion or changing an expected value. A failure is evidence; a retry pass is flaky.
- Ambiguity becomes a multiple-choice question, never an assumption.
- Local only: story sources are files or approved read-only connections; nothing is uploaded or written to Jira, Xray or any external store by an agent.
