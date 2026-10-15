---
name: test-step-enrichment
description: Turn rough or manual test cases into executable, automation-ready steps - one action per step, a checkable expected result on every step, data placeholders, preconditions and cleanup, and a binding from each step to the suite's existing fixtures, page objects, flows and services. Use when test cases are vague, manual, imported from a spreadsheet or Xray, or need to be made ready for automation.
---

# Test step enrichment

1. `bun .kiro/tools/qz-ta.ts scan <automation-repo>` — builds the step library (fixtures, page-object methods, flows, services, request objects, base-page helpers).
2. `bun .kiro/tools/qz-ta.ts enrich [test-cases.json]` — splits compound steps, rewrites to imperative, adds expected results, data placeholders, environment/login/token preconditions and cleanup; binds steps with a confidence. `enrichment-log.md` lists every change.
3. `bun .kiro/tools/qz-ta.ts quality` — the rubric score per case; fix anything under the threshold.

Bindings are suggestions: the automation engineer confirms the signature. A step with no binding is a gap in the suite's reusable code, not a reason to hard-code locators in a spec. Standard: `.kiro/knowledge/qz-test-automation-shared/step-writing-standard.md`.
