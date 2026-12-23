# QualiZeal AI-DLC on Claude Code

One Jira story, from **To Do** to a **merged pull request**, in Claude Code. AWS AI-DLC (AI-Driven Development Life Cycle) 2.12.0 is the method. A small harness runs it, six Claude Code sub-agents do the work, and people decide at every gate.

The sample product is a securities **lending desk** (`apps/lending-desk`). Every fund, broker, security and price in it is invented.

## What happens to a story

1. The harness reads the story from Jira. A story with hidden orders for the agent is blocked, and a vague one goes back with questions. No model has run yet.
2. It sizes the story and gives each stage an agent and a model.
3. `qz-analyst` writes the requirements and asks a person about anything the story leaves open. `qz-architect` designs the change.
4. **Gate 1:** a person approves the plan, with a reason.
5. `qz-developer` builds it, tests first. Nine scripted checks run; a failure goes back to the agent. `qz-automation` finishes the browser tests, and they run in a real browser.
6. `qz-reviewer`, which did not write the code, reviews it and writes the pull request text.
7. The harness opens the pull request and moves Jira to In Review.
8. **Gate 2:** a person approves, with a reason. The harness seals the approved files.
9. A person merges on GitHub. The harness compares what was merged with what was approved. Only a match is released, and Jira moves to Done.

## What is where

| Folder | What it is |
|---|---|
| `.claude/aidlc-common/` | AWS AI-DLC 2.12.0, the Claude Code build, unchanged (MIT-0) and checked by hash |
| `.claude/agents/` | The six stage agents, each with its own model |
| `.claude/skills/` | The `/qz-` commands |
| `.claude/settings.json` | Hooks, permissions, and the main chat's model |
| `harness/` | The stage engine, guard, audit log, token report and dashboard. Node.js only, no packages |
| `governance/` | Policy, roles, model routing, prices, readiness rules |
| `plugins/` | Two examples of a client's own rules: a markets desk, and accessibility |
| `knowledge/` | Product context, conventions, test standards |
| `docs/RECORDING.md` | The run sheet and script for the demo recording |

Each run writes its documents to `results/<run>/`, and they go into the pull request with the code. Run logs stay in `observability/`, which is git-ignored.

## Set up once

You need VS Code with the Claude Code extension (signed in), Node.js 22 or newer, and Git. The browser tests use Microsoft Edge.

1. On GitHub, switch to this branch, then **Code → Download ZIP**. Unzip it into a new folder and open that folder in VS Code. Trust the folder when asked: the hooks need it.
2. Copy `.env.github.example` to `.env.github` and fill in the token and a **new** repository name, for example `your-account/qz-aidlc-claude`. The fine-grained token needs Administration, Contents and Pull requests, all read and write, for all repositories.
3. Optional: copy `.env.jira.example` to `.env.jira` for real Jira. The project needs the statuses To Do, In Progress, In Review and Done. Without this file the harness uses a local board.
4. In `governance/roles.json`, put your GitHub login next to the roles you hold.
5. In Claude Code, type `/qz-prep`. It installs the test runner, creates the private repository, publishes `main`, creates the stories and checks everything. The last line should say `Ready.`

Both `.env` files are git-ignored, and agents are refused when they try to open them.

## What you type

| You type | What happens |
|---|---|
| `/qz-start recall` | Starts the main story. The others are `history` (hidden orders), `vague` (not ready) and `tests` (test-only) |
| `/qz-go` | Carries on until a person is needed |
| `a because <why>` | Answers the open question |
| `APPROVE G1 because <why>` or `REJECT G1 <what to change>` | Decides the plan. The same with `G2` for the pull request |
| `/qz-status`, `/qz-dashboard`, `/qz-owners`, `/qz-decisions` | Where the story is, who did what, and why |
| `/qz-impact`, `/qz-tokens`, `/qz-kpis` | What the change touches, what it used, how it compares |
| `/qz-guardrails`, `/qz-redteam` | What is refused, and a test that it still is |
| `/qz-reset`, then `/qz-prep` | Back to the start for another take |

Approvals and answers count only from the person's own message. Without a reason they are not recorded.

## What to know before relying on it

- **It is a demo engine.** One story at a time, on one machine.
- **The guard is a Claude Code hook.** It works while the project's hooks are on. It knows common dangerous commands, not every possible one. Branch protection on GitHub is the second lock and should be on in real use.
- **One GitHub account opens and merges here.** Gate 2 is the human approval. For real use, give the harness its own account and set `QZ_GITHUB_SINGLE_ACCOUNT=false`; the release then refuses a merge by the account that opened the pull request.
- **Token counts are real, cost is a comparison.** Counts come from Claude Code's own session records. Cost is those counts at public API list prices; a team or enterprise seat is not billed that way.
- **Code impact is read from the code by a script.** It does not see a call made through a variable.
- **Agents do not write the same thing twice.** Two runs of one story differ in wording and code. The checks and gates are the same every time.
