# QualiZeal AI-DLC demo workspace (Kiro)

A ready Kiro workspace that takes a product requirement through the AI-driven development lifecycle (AI-DLC) and into a working, QualiZeal-branded web app, with governance and test engineering built in.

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

## The app

`apps/defect-intake/` is a small defect logging and triage web app in QualiZeal branding: Node.js 22, no dependencies, JSON-file storage. It is the target of the demo requirement **QZD-102** (flag defects that breach their response SLA).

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
.kiro/, aidlc/, AGENTS.md    the installed workspace (AWS AI-DLC runtime + QualiZeal plugins)
aidlc/plugins/qz-*           plugin sources, each with its own tests (bun test)
apps/defect-intake/          the QualiZeal web app the workflow builds on
examples/QZD-102/            outputs for the demo requirement (see its README for what is real vs reference)
demo/                        apply / reset helpers for the demo
package/                     runtimes and setup scripts to install the same layers into another project
```

## Honest limits

- **Model choice matters.** AWS recommends running the AI-DLC conductor on Kiro IDE with Claude Opus. Kiro's free tier offers only some models; weaker models may skip the reviewer pass or rush a gate. Use the fallback outputs in `examples/` if that happens on the day.
- **Credits.** A full AI-DLC run is long. On a free Kiro plan, run one stage live and show the rest from `examples/`.
- **Guard and audit run in the IDE.** They govern what agents do; a person with shell access can still change files. The signed audit head and the CI compliance job are what make tampering visible.
- **Local only.** Connectors (Jira, Confluence, GitLab) are deliberately off for this demo. In a client setup they are added behind the same commands.
- **Demo app.** No authentication, single-user JSON storage, no deployment target.
