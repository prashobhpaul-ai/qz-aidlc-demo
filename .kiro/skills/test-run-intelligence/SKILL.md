---
name: test-run-intelligence
description: Make sense of a test run - honest statuses, failure clusters by root-cause signature, flaky tests, environment versus product versus test problems, heal proposals for locator and timing failures with patches, defect drafts for assertion failures, an Xray execution file, AC execution coverage and the success-measures dashboard. Use after any Playwright or Allure run, when tests fail or flake, when someone asks for self-healing, triage, defect analysis or test metrics.
---

# Test run intelligence

1. `bun .kiro/tools/qz-ta.ts results <playwright-report.json> --cases <test-cases.json>` (or `--allure <allure-results>`).
2. `bun .kiro/tools/qz-ta.ts heal --repo <automation-repo> [--elements <probe element library>]`.
3. `bun .kiro/tools/qz-ta.ts metrics` → `metrics.md` + `dashboard.html`.

Honesty rules: a retry pass is flaky; a failure stays a failure; an environment failure says nothing about the product; an assertion failure on a business value is a possible defect and is never healed. Heal proposals and defect drafts are decided by a person; nothing is applied, uploaded or filed by the agent.
