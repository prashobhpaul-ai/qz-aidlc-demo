# How the QualiZeal harness works

## The split: AWS AI-DLC for the method, QualiZeal for control

AWS AI-DLC (AI-Driven Development Life Cycle) is a method published by AWS. It has three phases: Inception, Construction and Operations. Each phase is a set of stage files that a coding agent follows, with personas and approval rituals. We use version 2.12.0 as published: the files are in `.kiro/aidlc-common/`, and a hash manifest proves they have not been edited.

Out of the box, AWS AI-DLC trusts the agent to follow the method. Nothing outside the agent decides which stage runs next, which model does it, what it may touch, or whether a person really approved. That is what the QualiZeal harness adds:

- A **deterministic stage engine** (`node harness/run.js`). A script decides the next stage, not the model.
- A **router** that sizes the story and picks the agent, and so the model, for each stage.
- **Custom agents**, one per kind of work, each pinned to a model and scoped to the files its stage may write.
- **Hooks** that run on every agent tool call and every message the person sends.
- **Human gates and clarifying questions** that are accepted only from the person's own message.
- **Jira and GitHub** adapters, so the story moves on the board and the work arrives as a real pull request.
- **Evidence**: a hash-chained audit log, a timeline, a hand-off ledger, a token meter, and compliance checks proven by code.

We cover Inception and Construction up to the merge. Operations is out of scope for this demo.

## The stage engine

A story runs through 14 stages. Eight are scripts that spend no tokens. Four are agent stages, five for a tier M or L story, which adds design. Two are human gates.

| Phase | Stage | Done by | Maps to AWS AI-DLC |
|---|---|---|---|
| Inception | Intake and readiness | script | workspace-detection; the Definition of Ready |
| Inception | Sizing, model routing and plan | script | delivery-planning, units-generation |
| Inception | Requirements | qz-analyst | requirements-analysis (user-stories folded in for one story) |
| Inception | Functional design (tier M and L) | qz-architect | functional-design, domain-design |
| Inception | **Gate 1**: plan approval | a person | AWS's approval ritual, made real |
| Construction | Test design | script | build-and-test (test cases from the criteria, before code) |
| Construction | Build | qz-developer or qz-developer-pro | code-generation |
| Construction | Scripted checks (7) | script | build-and-test |
| Construction | Test script skeletons | script | build-and-test |
| Construction | Test automation | qz-automation | build-and-test |
| Construction | Test run | script | build-and-test |
| Construction | Review and pull request write-up | qz-reviewer | code-generation review step |
| Construction | Compliance and pull request | script | no AWS equivalent |
| Construction | **Gate 2**: merge approval | a person | no AWS equivalent |
| Release | Release and close | script | no AWS equivalent |

`node harness/run.js plan AID-5` prints this for a real story. It also prints every AWS AI-DLC stage with what the harness does with it (run, script, fold or skip) and the reason, quoting AWS's own condition from the stage file.

Each command the person or conductor runs moves the story one step:

- `start <KEY>` runs intake, sizing and routing, creates the feature branch, pushes it, and moves Jira to In Progress.
- `next` runs the next scripted stage, or hands the next agent stage out.
- `done <stage>` checks what the agent produced against the stage's scope and records it.
- When a check or test fails, the stage goes back to the agent with the exact failures, up to a retry budget of 2. After that, a person decides.

## Flows: AI-DLC, PDLC, AI-STLC

`governance/flows.json` holds three flows for the one engine. A story names its flow with one line in its work item (`flow: ai-stlc`); without it the flow is AI-DLC.

- **AI-DLC**: the standard, for engineering teams.
- **PDLC**: product teams. The phases are named for product work, a design stage always runs, and the product owner approves both gates.
- **AI-STLC**: quality teams. A test-only story: no design, build or product-code checks, the QA lead approves the test plan, and the end-to-end tests are the deliverable.

A flow can rename phases, leave stages out, make a stage always run, and name the role behind each approval. The guard, screening, audit log, roles and token report are the same in all of them. `flows` prints the comparison.

## Client plugins

A client's own rules go into a plugin with an `overlay` (see `plugins/qz-client-accessibility/plugin.json`) and are switched on in `governance/plugins.json`. An overlay can add agents, change which agent does a stage, add code rules, ask for extra sections in the review and add lines to a brief. It cannot switch off the guard, the gates or the roles. `plugins` shows what each one changes.

## The custom agents, and when each one is triggered

| Agent | Triggered when | Model size | May write |
|---|---|---|---|
| qz-conductor | You choose it in Kiro chat and say `start handover`, `next` or `go` and so on | the chat's model | nothing: it runs the harness and delegates |
| qz-analyst | `next` reaches Requirements | small | `results/<run>/requirements.md`, its questions file |
| qz-architect | Design, for tier M and L; also stands in as analyst or reviewer for tier L | large | `results/<run>/design.md` |
| qz-developer | `next` reaches Build for tier S and M | medium | the app's source and unit/API tests |
| qz-developer-pro | Build for tier L | large | the same as qz-developer |
| qz-automation | `next` reaches Test automation | small | `apps/qz-assistant/tests/e2e/` |
| qz-accessibility-reviewer | Review, while the client plugin qz-client-accessibility is on (it takes the reviewer's place) | small | the same as qz-reviewer |
| qz-reviewer | `next` reaches Review | small | review notes, the pull request description, the pull request comment |

**How a stage reaches its agent.** Kiro IDE 1.0.x could not hand work from one custom agent to another: its delegation tool only found Kiro's built-in agents (Kiro issues #11333 and #11150). The sub-agent mode is not yet proven here on newer versions. So by default (`"dispatch": "inline"` in `governance/model-routing.json`) the harness prints `DO THIS STAGE NOW AS <agent>`. The conductor then reads that agent's file and the brief, and does the stage in the same chat under that agent's rules. The guard still holds each stage to its own files (`QZ-STAGE-SCOPE`). The router's model choice is recorded and priced in the token report, but in this mode the stage runs on the chat's model. On Kiro IDE 1.1.70 or later you can try `"dispatch": "subagent"`. The harness then prints `DELEGATE NOW`, each agent runs in its own context on its own model, and the guard refuses a hand-off to any agent other than the one assigned (`QZ-ASSIGNED-AGENT`).

Each agent gets a **brief**: a file written by the harness for that stage. It holds the goal, the AWS AI-DLC steps for that stage in short form, the exact files to read, the files it may write, the person's answers so far, and the house rules. The brief packs only what the stage needs. That is one of the token levers, and it is also why the agent stays on task.

## The hooks, and when each fires

| Hook | Kiro trigger | What it does |
|---|---|---|
| `qz-guard-tool-call` | PreToolUse: before every agent write, command or hand-off | Checks the call against `governance/policy.json` and the run's state: stage scope, the assigned agent, an open question, an unapproved plan. It refuses with exit 2, so the call never runs. Every decision goes to the audit log, and writes and commands go to the token meter. |
| `qz-human-turn` | UserPromptSubmit: every message the person sends | The only way a gate is passed (`APPROVE G1/G2`), sent back (`REJECT …`), a question answered, or the demo prepared or reset (`PREP DEMO` sets up git, the GitHub repository and the Jira stories). Agents cannot produce this event, so they cannot approve for you. |
| `qz-session-start` | SessionStart: every new chat | Gives the agent the harness rules and where the run is. |
| `qz-log-subagent` | PostToolUse, after a delegation | Records which agent finished which stage and the size of its reply, for the timeline and the token report. |
| `aidlc-*` (AWS) | Off in demo mode | AWS's own ritual hooks for `/aidlc`. `node demo/hooks.js full` turns them back on. |

Kiro runs PreToolUse hooks in filename order and shows each run as a card in the chat. If a hook cannot read its payload, the guard fails closed for writes, commands and hand-offs.

## The plugins

`node harness/run.js plugins` lists them with their files and whether each one composed cleanly against the integrity manifest.

| Plugin | Contributes | Fires |
|---|---|---|
| qz-platform | The guard, the audit chain, human gates, compliance, integrity | On every tool call and every message, and before any pull request |
| qz-delivery | Readiness, the router and model selection, the stage map onto AWS AI-DLC, briefs, clarifying questions, the conductor and stage agents | At `start` and at every `next` |
| qz-test-automation | Test design, the 9 checks, Playwright spec skeletons on the page-object framework, the automation agent, the test run | In Construction |
| qz-observability | The timeline, hand-off ledger, token meter, and the reports posted on the pull request and the Jira story | Throughout, and at release |
| qz-integrations | The Jira and GitHub adapters | At start, pull request, gates and release |

## Clarifying questions: one at a time, never assume

An agent that finds something unclear must not guess. It writes its questions to a file, with 2 to 4 options for each, and runs `node harness/run.js ask <file>`. Then it replies `QUESTIONS PENDING` and stops. The harness then:

- shows the person **one question at a time**, as multiple choice (a, b, c, d), with the reason it is asked;
- accepts a letter or a typed answer of the person's own, with the reason (`a because ...`); without a reason the question stays open;
- if the person asks something back (a message ending in `?`), lets the agent explain and shows the same question again;
- allows **at most 5 questions per run**;
- refuses any write or `next` while a question is open (rule `QZ-WAIT-FOR-ANSWER`);
- hands the stage back to the agent with the answers once all are in. The answers also appear at Gate 1, in the pull request evidence and in the audit log.

## Gates

**Gate 1** follows Requirements (and Design, for tier M and L). It shows the acceptance criteria and the decisions the person made in the questions. `APPROVE G1 because <why>` moves on. `REJECT G1 <what to change>` hands the stage back with that reason at the top of the brief.

**Gate 2** follows compliance, when the pull request is open. `APPROVE G2 because <why>` records the approval and posts two comments on the pull request:

- the reviewer agent's note, written the way a teammate would: what the change does, what to look at first, what to try by hand;
- the approval, with who approved, when and why.

The story's requester (its Jira reporter) cannot approve a gate, and neither can any name that looks like an agent or bot.

## The decision log

`harness/lib/decisions.js` keeps every answer, approval, send-back and merge with its reason, the options that were not taken, and the setup it was taken in: a hash of the story text, the model routing and the rules, plus the AI-DLC version and the commit. It lives in `observability/decisions.jsonl`; the decisions before the pull request are also committed as `results/<run>/decisions.md` and `.json`.

`node harness/run.js decisions` prints the log and compares each released story with today. A later story that changes the app or its documents shows up here, and so does an AI-DLC upgrade or a rule change. People add what they measured with `IMPACT <KEY> <text>`. A story is due for a look back after `reviewAfterDays` (90 by default).

## Jira and GitHub

| Moment | Jira | GitHub |
|---|---|---|
| Story refused at intake | Readiness questions posted as a comment; stays To Do | nothing |
| `start` | In Progress, with a comment | feature branch pushed (feature/* only) |
| Compliance passes | In Review, with the pull request linked | pull request opened: the reviewer agent's description plus the harness evidence table |
| `APPROVE G2` | comment | agent review note and approval comment |
| A person merges on GitHub, then `next` | Done, with a token summary | release tag; run summary with the token report as a comment |

The harness pushes only feature branches, commits as `qualizeal-harness`, and cannot merge. Main is published only by the person, through `PREP DEMO` and `RESET DEMO`, as fast-forward pushes. In the demo one GitHub account both opens and merges the pull request; Gate 2 in Kiro is the human approval, and the release records the single account. With `QZ_GITHUB_SINGLE_ACCOUNT=false`, the release refuses a merge by the account that opened the pull request.
