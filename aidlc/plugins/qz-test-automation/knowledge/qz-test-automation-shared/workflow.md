# Intelligent test automation — the workflow

Story → test basis → questions → cases → enrichment → checks → suites → scripts → run → insights.
Each arrow is a command; each gate is a person.

| # | What | Command | Gate |
|---|---|---|---|
| 1 | Workspace ready (repos next to .kiro, profile, contracts) | `qz-ta.ts doctor` | stop on any FAIL |
| 2 | Story → test basis + multiple-choice questions | `qz-ta.ts intake <story>` | questions answered |
| 3 | Apply answers | `qz-ta.ts answers <basis> <questions>` | none open |
| 4 | Cases by technique | `qz-ta.ts design` | |
| 5 | Read the suite: inventory, step library, health | `qz-ta.ts scan <repo>` | |
| 6 | Executable steps, bound to existing code | `qz-ta.ts enrich` | |
| 7 | Rubric, duplicates, traceability | `quality`, `dedupe`, `coverage` | |
| 8 | Data and hand-off formats | `data`, `export` | **case set approved** (`mark ... approved`) |
| 9 | Suites (smoke, regression, risk, change) | `impact`, `suite` | suites approved |
| 10 | Skeletons + test plan | `scaffold` | plan approved |
| 11 | Scripts in the suite | agent + `spec-lint` | 0 lint errors, type check |
| 12 | Run in the existing framework | suite scripts (pipeline / controlled runner) | |
| 13 | Insights | `results`, `heal`, `metrics` | each heal and defect decided |

Run all of 2–8 for a quick look with `qz-ta.ts pipeline <story> --repo <suite>`; it stops at open questions.

All output goes to `<intent record>/qz-test-automation/` (or `--out-dir`). Nothing is uploaded.
