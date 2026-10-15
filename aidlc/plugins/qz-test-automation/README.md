# qz-test-automation — intelligent test automation for testing teams

A plugin for the AI-DLC workflows (Kiro CLI and Kiro IDE). It takes a story to an approved,
traceable set of test cases, then to scripts in the team's **existing** automation suite, then
reads the runs honestly and proposes fixes. It is a system, not a script generator: Playwright
code is the last step, not the first.

Team-neutral: everything a team does differently (key format, tags, projects, folders, imports,
auth checks, data generators, brand colours) sits in a profile the team plugin ships. The demo
workspace's profile is in the qz-demo team plugin.

## What it does

| Area | Capability | Command |
|---|---|---|
| Intake | Story (Markdown, Jira issue JSON export, Gherkin) → test basis: criteria (Given/When/Then), rules, parameter model, decision table, states, interfaces, risks | `intake` |
| Clarification | Every ambiguity → multiple-choice question in the AI-DLC questions format (vague terms, missing outcomes, unconfirmed limits, error behaviour, failure paths, test data, authorisation); answers applied back and kept across re-runs | `intake`, `answers` |
| Test case creation | Model-based design: criterion positive/negative, equivalence partitions, boundary values, decision tables, all-pairs combinations, state transitions, authorisation matrix, end-to-end flow, legacy parity, accessibility. Each case: technique, level, risk-based priority, tags, automation score | `design` |
| Step enrichment | One action per step, imperative wording, expected result on every step, data placeholders, environment/login/token preconditions, cleanup, and a binding from each step to existing fixtures, page objects, flows, services and request objects (with confidence) | `scan`, `enrich` |
| Quality | Rubric score 0–100 per case with reasons; duplicates within the set and against the existing suite; traceability matrix and gaps | `quality`, `dedupe`, `coverage` |
| Data | Seeded synthetic data per parameter (valid, boundary, invalid classes), complete records, per-case scenario files; domain generators from the profile | `data` |
| Hand-off | Excel workbook, Xray Test Case Importer CSV, Gherkin feature, review document | `export` |
| Suite creation | Smoke, regression, risk-based and change-based suites with runtime estimates, budgets, held-out flaky tests and the exact run/CI command | `suite`, `impact` |
| Automation | Spec skeletons in the suite's style (data-driven loops, auth checks, bound calls) + the test plan; deterministic spec lint | `scaffold`, `spec-lint` |
| Suite health | Inventory of the existing suite: tests, keys, tags, projects, fixed waits, fragile locators, focused tests, duplicate titles, reused keys | `scan` |
| Run intelligence | Honest statuses, failure clusters by root-cause signature, flaky tests, environment vs product vs test, Xray execution file, criteria executed | `results` |
| Self-healing, governed | Heal proposals with patch and evidence for locator/timing failures; defect drafts for business-value failures; nothing applied or filed | `heal` |
| Measures | Speed, quality, coverage, maintainability, reusability, human intervention + static dashboard | `metrics` |

All commands: `bun .kiro/tools/qz-ta.ts <command>` (help: `bun .kiro/tools/qz-ta.ts help`).
Quick look on a story: `bun .kiro/tools/qz-ta.ts pipeline <story> --repo <automation-repo>`.

## Workflow in AI-DLC

Scope `qz-test-automation-intelligent` (`/aidlc --scope qz-test-automation-intelligent <what to test>`):
reverse engineering (reads the app and the suite) → requirements analysis → **Test Design** →
**Test Suite Assembly** → **Test Automation** → **Test Run Insights**. Each plugin stage ends at a
human gate. In other scopes, the `build-and-test` overlay offers the same commands.

## Design choices

- **Deterministic first.** Anything a rule can decide is a command with no model call: same input, same
  output, no tokens. Agents add judgement (scenarios, wording, code) and are told to use the commands.
- **Local only.** Inputs are files; outputs are files under `<intent record>/qz-test-automation/`. Nothing
  is uploaded to Jira, Xray or any store by an agent.
- **No browser MCP.** Tests are code in the suite, run by the suite's runner (the guard refuses browser-driving MCP tools).
- **Honest evidence.** A retry pass is flaky, a failure stays a failure, an environment failure is not a
  product verdict, and a business-value assertion failure is a possible defect, never a heal.

## Install, check, remove

```bash
bun aidlc/plugins/qz-platform/install.ts                                   # dependency, once
bun aidlc/plugins/qz-platform/scripts/install-team-plugin.ts qz-test-automation
bun .kiro/tools/aidlc.ts doctor
bun .kiro/tools/qz-ta.ts doctor                                            # workspace readiness
bun aidlc/plugins/qz-platform/scripts/install-team-plugin.ts qz-test-automation --uninstall
```

A team adds its profile as `<harness>/<team>/qz-ta-profile.json` (see
`knowledge/qz-test-automation-automation-agent/profiles.md`).

## Tests

```bash
cd aidlc/plugins/qz-test-automation && bun test     # conformance + every command on synthetic fixtures
```

## Known limits

- Story parsing reads structure (headings, Given/When/Then, tables, bullets). Free prose with no structure yields fewer parameters; the analyst agent adds them as `inferred` and they become questions.
- Step bindings are suggestions ranked by name similarity; the automation engineer confirms each signature.
- The xlsx writer is minimal (no formulas, charts or conditional formats) by design: zero dependencies.
- Change impact uses path rules and names, plus history when it exists; it is a selection aid, not a proof of no impact.
- On Kiro, plugin personas run inline at the stage lead's model tier; tier control is through `aidlc config models`.
