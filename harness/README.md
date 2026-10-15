# The QualiZeal harness

*The model proposes. The harness proves. People decide.*

This folder is the harness from the "Agent Harness, the QualiZeal way" deck, made real in a repository. It runs on top of AWS AI-DLC (the method) and the qz-platform plugin (the guard and audit) and adds the parts that keep a run cheap, traceable and safe.

```mermaid
flowchart LR
  WI[Work item] --> RC[Readiness check<br/>command]
  RC --> RT[Router<br/>complexity → tier → model per stage]
  RT --> P{Stage plan}
  P -- command stages --> CMD[test design · checks · scaffolding<br/>test run · compliance · handoff<br/><b>0 credits</b>]
  P -- model stages --> MDL[requirements · design · build<br/>test-finish · review<br/><b>model by tier</b>]
  CMD & MDL --> H[(observability/&lt;run&gt;/<br/>handoffs · trace · gates · credits)]
  CMD & MDL --> R[(results/&lt;run&gt;/<br/>code · cases · scripts · reports)]
  H --> G{{Gates G1, G2<br/>human, duties separated}}
```

## Two folders, one trace id

| Folder | Holds | Written by |
|---|---|---|
| `observability/<run>/` | `handoffs/NN-<stage>.{json,md}`, `trace.jsonl` (every tool call and event), `gates.json`, `credits.json`, `run-plan.json`, `readiness.json`, `summary.md` | the harness only (the guard blocks agents) |
| `results/<run>/` | requirements, design, tasks, test-design/ (cases, suites, exports, dashboard), test-scripts/, reports/ (test run, run insights, compliance), review | agents and command stages |

Every record carries the run's trace id (deck slide 7).

## Credits: the deterministic path and model routing

Thirteen stages; eight run as commands with no model. The router (`harness/lib/router.js`) scores the work item with the signals in `models.json` and picks a tier. Each model stage has a tier policy in `harness.json`: a tier S item skips design and review and runs the rest on the smallest model; a tier L item gets the large model for design only.

| Work item | Tier | Model stages | Estimate | All-model path |
|---|---|---|---|---|
| WI-201 new assistant app with voice, tests and scripts | L | 5 | ~18 credits | ~156 |
| WI-202 add a Clear button | S | 3 on the smallest model | ~8 credits | ~156 |

The estimate uses the credit weights in `models.json` and expected turns per stage; measured turns replace them as stages run. Record the real figure from the Kiro status bar with `node harness/run.js credits --actual <n>`; the ledger keeps both.

## Deck slide → repo

| Slide | What it says | Where it lives |
|---|---|---|
| 2 The model proposes, the harness proves | checks, not prompts | `stage checks`, `stage compliance`, loop back to build on failure |
| 3 One work item end to end | readiness → plan gate → build → CI → PR gate, evidence trail | `start` (readiness, route), G1, command stages, G2, `trace.jsonl` |
| 4 Every tool call through one gate, tiers 0–3 | deny by default, tier 3 waits for a person | qz-platform guard + `.kiro/qz-demo/policy` (push, approve, records, observability, harness config) |
| 5 Knowledge agents can find, not rewrite | records, index, propose | `knowledge/records/*.md`, `knowledge/index.json`, `run.js knowledge find|tag|scope|propose` |
| 6 The same checks at every step | format, lint, secrets, tests, coverage, policy | `harness/lib/checks.js`; qz-test-automation for test design and scripts |
| 7 Nobody approves their own work; traceability | three identities, one trace id, trailers | `gate approve` refuses requester and agent; trace id on every record; `Trace:` commit trailer |
| 8 From one team to many | assess, pilot, harden, scale, run | `work-items/WI-999-not-ready-example.md` shows the readiness check sending a ticket back; `package/setup-qz.*` installs the same layers elsewhere |

## Commands

```
node harness/run.js start <work-item.md> --app apps/<name>   readiness + route (+ generated qz-* agents)
node harness/run.js next                                      what to do now
node harness/run.js stage <id>                                run a command stage
node harness/run.js done <stage> "<summary>" --turns n         an agent records its handoff
node harness/run.js gate approve G1|G2 --by <person>          human only
node harness/run.js credits | status | report
node harness/run.js knowledge index|find|tag|scope|propose
node demo/reference-run.js --clean                            replay WI-201 end to end with zero credits
```

## Limits

- Hooks see agent tool calls inside Kiro; a person at a terminal is governed by the pipeline, not by the harness.
- Credits are estimated from weights, not read from Kiro; the ledger has a field for the real number.
- Model ids in `models.json` must match what `/model` lists on your plan; free plans offer only some.
- The reference run's model-stage artifacts were prepared offline and every handoff says so.
