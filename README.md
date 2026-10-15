# QualiZeal AI-DLC + harness demo workspace (Kiro)

One workspace, one demo, two stories: the AI-driven development lifecycle (AI-DLC) as the method, and the QualiZeal **harness** as the layer that makes agents safe, cheap and traceable in a real team. A work item goes in; a working QualiZeal-branded app, its test suite, its end-to-end scripts and the evidence for every step come out.

- **`harness/`** — the deck "Agent Harness, the QualiZeal way" in code: readiness check, deterministic router with model routing by complexity, tool tiers, knowledge adapter, separation of duties, one trace id. See `harness/README.md`.
- **`observability/<run>/`** — every handoff, trace, gate decision and the credit ledger. **`results/<run>/`** — every deliverable.
- **`apps/qz-assistant/`** — the demo scenario: a company assistant that answers from local knowledge and talks back with browser speech, with 21 unit/API tests and a 9-test Playwright suite that passes in a real browser.
- **`work-items/`** — WI-201 (the full build, replayed by `demo/reference-run.js` with zero credits), WI-202 (a small live increment, ~8 credits), WI-999 (a ticket the readiness check sends back).

Start with `DEMO-RUNBOOK.md`.

---

## The AI-DLC layer

It is built in two layers, and the split is the point:

| Layer | What it is | Where |
|---|---|---|
| **AWS AI-DLC 2.10.0** | The open-source AI-DLC workflow from awslabs (MIT-0): conductor, 14 agents, 33 stages, approval gates, audit, sensors. Used as published, not modified. | `.kiro/` base, `AGENTS.md` |
| **QualiZeal layer** | Three plugins installed through AI-DLC's own plugin seams. Each one can be removed and the workspace goes back to stock, byte for byte. | `aidlc/plugins/qz-*` |

`LAYERS.md` lists exactly which files each layer owns.

```mermaid
flowchart LR
  REQ[Requirement<br/>local file] --> AIDLC[AWS AI-DLC conductor<br/>stages + approval gates]
  AIDLC --> CODE[Code in apps/defect-intake]
  subgraph QZ[QualiZeal layer]
    G[qz-platform<br/>guard, signed audit, contracts,<br/>compliance gate]
    T[qz-test-automation<br/>story to test cases to suites to scripts]
    D[qz-demo<br/>product knowledge, team rules,<br/>QualiZeal brand]
  end
  G -. every tool call .-> AIDLC
  T -. build-and-test .-> AIDLC
  D -. code-generation .-> AIDLC
  CODE --> GATE[Compliance gate] --> HANDOFF[Handoff note + human approval]
```

## The QualiZeal plugins

| Plugin | Adds |
|---|---|
| `qz-platform` | A policy-driven guard on every agent tool call (blocks pushes, destructive commands, credential reads, production hosts, MCP changes, framework tampering); a hash-chained, signable audit log; JSON-schema contracts for handoffs; a compliance gate stage that proves the rules held, by code, before handoff; CI component. |
| `qz-test-automation` | Deterministic test engineering: story intake with multiple-choice clarifying questions, model-based test design (boundaries, decision tables, all-pairs, state transitions), step enrichment bound to the existing suite, quality scoring, duplicates, coverage, synthetic data, suites, Playwright skeletons, run insights. Commands run without a model. |
| `qz-demo` | The team plugin for this demo: Defect Intake product knowledge and requirements (local files, no Jira), team coding rules, the QualiZeal brand skill (logo, colours, web starter), the test-automation profile and a handoff stage. |

Everything is local. There are no MCP servers, and no Jira, Confluence or GitHub API calls. Requirements live in `.kiro/knowledge/qz-demo-shared/requirements/`.

## The apps

`apps/qz-assistant/` is the harness demo (above). `apps/defect-intake/` is a small defect logging and triage web app in QualiZeal branding: Node.js 22, no dependencies, JSON-file storage. It is the target of the demo requirement **QZD-102** (flag defects that breach their response SLA).

```
cd apps/defect-intake
npm test
npm start        # http://localhost:3000
```

## Quick start

Needs: Kiro IDE (signed in), [Bun](https://bun.sh) on the PATH, Node.js 22.

1. Open this folder in Kiro IDE.
2. In the terminal:
   ```
   bun .kiro/tools/aidlc.ts doctor              # 0 problems expected
   bun .kiro/tools/qz-platform-compliance.ts    # COMPLIANT 6/6
   bun .kiro/tools/qz-ta.ts doctor              # ready
   ```
3. In Kiro chat: `/aidlc --doctor`, then follow `DEMO-RUNBOOK.md`.

## Folders

```
harness/                     the QualiZeal harness: pipeline, router, models, agent templates, scripts
observability/, results/     one folder per run: evidence, and deliverables (generated; replay with demo/reference-run.js)
work-items/                  WI-201, WI-202, WI-999
knowledge/                   records agents can find but not rewrite; proposals; generated index
apps/qz-assistant/           the assistant with voice, tests and Playwright suite
apps/defect-intake/          the earlier AI-DLC-only demo app (QZD-102)
.kiro/, aidlc/, AGENTS.md    the installed workspace (AWS AI-DLC runtime + QualiZeal plugins)
aidlc/plugins/qz-*           plugin sources, each with its own tests (bun test)
examples/                    reference artifacts for WI-201 and QZD-102 (labelled)
demo/                        reference-run.js, qzd102.js
package/                     runtimes and setup scripts to install the same layers into another project
```

## Honest limits

- **Model choice matters.** AWS recommends running the AI-DLC conductor on Kiro IDE with Claude Opus. Kiro's free tier offers only some models; weaker models may skip the reviewer pass or rush a gate. Use the fallback outputs in `examples/` if that happens on the day.
- **Credits.** The harness's deterministic path and model routing keep a run to single or low double digits (estimates in `observability/<run>/credits.json`; record the real figure from the Kiro status bar). The full `/aidlc` conductor is still available for enterprise scope and costs more.
- **Guard and audit run in the IDE.** They govern what agents do; a person with shell access can still change files. The signed audit head and the CI compliance job are what make tampering visible.
- **Local only.** Connectors (Jira, Confluence, GitLab) are deliberately off for this demo. In a client setup they are added behind the same commands.
- **Demo app.** No authentication, single-user JSON storage, no deployment target.
