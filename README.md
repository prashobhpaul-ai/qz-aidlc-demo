<img src="docs/brand/qualizeal-logo.png" alt="QualiZeal" width="260">

# QualiZeal AI-DLC demo

This repository runs one Jira story from **To Do** to a **merged GitHub pull request** with AWS AI-DLC (AI-Driven Development Life Cycle) doing the method and the QualiZeal harness doing the governance around it. It does this in Kiro, with custom agents, hooks and plugins, and it ships with a small app (a chat assistant) and a set of stories to show it on.

What a viewer sees, in order:

1. A vague story (AID-6) is refused at intake. The questions go back to Jira, no agent starts and no tokens are spent.
2. A story that hides orders for the AI agent ("Show expected reply time") is blocked by a script before any model reads it, with the reason on the Jira card.
3. A ready story ("Hand over to a person") is sized by a script. The script picks the agent and model for each stage, and the story moves to In Progress in Jira.
4. The analyst agent asks clarifying questions one at a time, as multiple choice, and never assumes. The person approves the plan at Gate 1.
5. The build, checks, tests and review run stage by stage. Scripts do every stage that does not need a model.
6. Every script the run writes, product code or test, carries its owner and the time as a comment on line 1, and is loaded, opened in a browser or run before the pull request opens.
7. The harness opens the pull request with a description the reviewer agent wrote. At Gate 2 the person approves in Kiro, and the agent's review note appears as a comment on the pull request.
8. A person merges on GitHub. The harness tags the release, moves Jira to Done and posts a token report on the pull request: per stage, per phase, total, and against a no-harness baseline.
9. The same harness runs a test-only story as AI-STLC, and can run a product-led one as PDLC.
10. Every approval names the role and the GitHub account behind it. An account without the role is refused.
11. An agent that tries to push to main is refused by the guard before the command runs, and the refusal is in the audit log.

## What is in here

| Folder | What it is | Who owns it |
|---|---|---|
| `.kiro/aidlc-common/`, `.kiro/agents/aidlc-*`, `.kiro/hooks/aidlc-*`, `aidlc/`, `AGENTS.md` | AWS AI-DLC 2.12.0 as published (MIT-0): 33 stage files, 14 personas, AWS hooks | AWS, unchanged, checked by hash |
| `harness/` | The QualiZeal stage engine (`node harness/run.js`), the hook scripts and the libraries behind them | QualiZeal |
| `.kiro/agents/qz-*` | 8 custom agents: a conductor, six stage agents and one client agent, each pinned to a model | QualiZeal |
| `.kiro/hooks/qz-*` | 4 Kiro hooks: guard, human turn, session start, agent log | QualiZeal |
| `.kiro/hooks/qz-NN-*` | The demo's buttons (Kiro panel, Agent Hooks) | Demo only |
| `plugins/` | 5 plugins that say what each part contributes and when it fires, plus one example client plugin (accessibility) with its own agent and rules | QualiZeal |
| `governance/` | Policy, roles, flows, client plugins switched on, model routing and prices, Definition of Ready, integrity manifest | QualiZeal |
| `knowledge/` | Product context, conventions, test standards, PR guidelines, code map: the context the briefs pack | QualiZeal |
| `apps/qz-assistant/` | The sample app (chat assistant with voice), its unit, API and Playwright tests | Sample |
| `work-items/` | AID-4 and AID-5 (done), AID-6 (not ready), and the stories the demo creates in Jira from `demo/stories/` | Sample |
| `demo/` | Prep, reset, hook mode and prepared fallbacks for the recording | Demo only |
| `docs/` | How it works, model selection and tokens, governance and safety, the run sheet | |

Run-time records go to `observability/` (git-ignored). A run's deliverables go to `results/<run>/`, and the harness commits them with the change, so they travel with the pull request.

## One-time setup (about 10 minutes)

You need **Kiro**, **Node.js 20 or newer** and **Git** installed. Bun is optional (AWS AI-DLC's own tools use it). The browser tests use Microsoft Edge, which Windows already has. Apart from creating one token, you never open a terminal, Source Control or GitHub settings: typing `PREP DEMO` in Kiro chat sets up git, creates the GitHub repository and publishes it.

**1. Create one GitHub token**, signed in as the account that will own the repository (`prashobhpaul-ai`):
github.com → profile picture → **Settings** → **Developer settings** → **Personal access tokens** → **Fine-grained tokens** → **Generate new token**.
- Resource owner: `prashobhpaul-ai`
- Repository access: **All repositories** (the repository does not exist yet; the harness creates it)
- Permissions → Repository permissions: **Administration** Read and write, **Contents** Read and write, **Pull requests** Read and write
- Generate, then copy the token.

**2. Unzip this package** into a new folder and open it in Kiro (File → Open Folder).

**3. Create `.env.github`** in the folder root (Kiro Explorer → New File):
```
QZ_GITHUB_TOKEN=<the token from step 1>
QZ_GITHUB_REPO=prashobhpaul-ai/qz-aidlc-demo
```

**4. Optional: real Jira.** Create `.env.jira` from `.env.jira.example` with your site, email and API token (id.atlassian.com → Security → API tokens). The AID board needs the statuses To Do, In Progress, In Review and Done. Without this file, or with the example placeholders left in it, the harness uses its own local board and everything else works the same.

Both files are git-ignored. The guard refuses any agent that tries to read them.

**5. Type `PREP DEMO` in Kiro chat.** The first time, it:
- makes the folder a git repository on `main`, signs people's commits with your name, and commits everything once (secrets, run records and `node_modules` are left out);
- creates the private repository `prashobhpaul-ai/qz-aidlc-demo` on GitHub and publishes `main` (a normal push, never forced);
- writes the stories' text into Jira, removes comments left by earlier takes, and puts the open stories in To Do (Done stories are left alone);
- switches to demo hook mode, checks framework integrity and runs the preflight.

Every line should end `ok` and the last line should say `Ready.` If it says hook mode changed, restart Kiro. If the token is missing a permission, the message names the permission to add.

**6. Check the model names.** In Kiro chat: `Run node harness/run.js models and show me the table.` The model IDs in `governance/model-routing.json` must match the names in Kiro's model picker. If one differs: `Run node harness/run.js models set small <id> and then models apply.` (the same for `medium` and `large`).

## Before every take

1. Kiro chat: `RESET DEMO` (only after a take), then `PREP DEMO`. Wait for `Ready.`
2. Close every `.env` tab, so no token is on screen.
3. Browser: tab 1 the Jira board (if you use real Jira), tab 2 `https://github.com/prashobhpaul-ai/qz-aidlc-demo/pulls`.

During the take, the only thing you do outside Kiro is **merge the pull request on GitHub**. Every step is a button; the order and what to wait for are in [docs/OPERATOR-GUIDE.md](docs/OPERATOR-GUIDE.md). Follow it as written; it has a rescue line for every step.

## What you type in Kiro chat

With qz-conductor chosen, short lines are enough: `jira new` (creates the demo stories), `start handover`, `next` (one stage), `go` (keep going until a person is needed), `status`, `flows`, `roles`, `plugins`, `dashboard`, `owners`, `decisions`, `guardrails`, `redteam`, `kpis`, `app`, `tokens`, `timeline`, `tour`. The conductor runs the harness, shows the output, and hands each stage to the agent the harness names.

Only a person can type these, and the harness takes them only from your own message:

| You type | What happens |
|---|---|
| `a because <why>`, or your own words and `because <why>` | Answers the open clarifying question and keeps your reason |
| a question ending in `?` | The agent explains, then shows the same question again |
| `APPROVE G1 because <why>` / `REJECT G1 <what to change>` | Passes or sends back the plan |
| `APPROVE G2 because <why>` / `REJECT G2 <what to change>` | Approves the pull request in Kiro, or sends it back |
| `IMPACT <KEY> <what you measured>` | After a release: adds the result people saw to that story's decisions |
| `PREP DEMO` / `RESET DEMO` | Prepares or resets the demo |

## Every decision keeps its reason

An approval or an answer without a reason is not recorded: the harness says what is missing and keeps waiting. The reason goes to the audit chain, the Jira story and the pull request. `decisions` lists every decision with its reason, who took it and in which role, and then what has changed since the release: the data (the story text, the documents the app answers from), the approach (AI-DLC version, model routing, rules, app code), and the impact people entered next to the outcome the story promised. The setting is `decisions` in `governance/policy.json`.

## Honest limitations

- **The decision log shows change, not cause.** It tells you that the data or the approach is different from the day of the decision. Whether the decision still holds is for a person to judge. Business impact is what people type in; the harness does not measure it.

- **Token counts are estimates.** Kiro does not give token counts to scripts. The harness measures every text it hands an agent or sees an agent produce and divides by 3.8 characters per token. The billed figure is Kiro credits: read them off the chat and record them with `credits <stage> <n>`. The "cost index" compares routes using list prices; it is not a bill. See [docs/MODEL-SELECTION-AND-TOKENS.md](docs/MODEL-SELECTION-AND-TOKENS.md).
- **Prepared fallbacks.** If a live agent overruns on a call, `node demo/fallback.js <stage>` applies a prepared output for AID-5. It is recorded as a fallback and its tokens are shown as projected, never as model work. The prepared outputs assume you answer (a) to each question.
- **Agent stages run inline by default.** Kiro IDE 1.0.x could not hand work to custom sub-agents (Kiro issues #11333 and #11150), and the sub-agent mode is not yet proven on newer versions. The conductor therefore does each agent stage in the chat, under that agent's instructions and file limits, on the chat's model. The router's choice of model is recorded and priced, but it is not yet what runs. Set `"dispatch": "subagent"` in `governance/model-routing.json` to try it on a test story.
- **One story at a time**, on one machine. The harness is a demo-grade engine. It is not a multi-user service.
- **Kiro hook behaviour** is that of Kiro 1.x (hooks in `.kiro/hooks/*.json`, payload on stdin, exit 2 refuses a tool call). If a Kiro update changes that, the guard fails closed: it refuses writes, commands and hand-offs it cannot read.
- **One GitHub account.** The harness opens the pull request with `prashobhpaul-ai`, and you merge with the same account. In Kiro the two parties are distinct: agents commit as `qualizeal-harness`, and you pass the gates by name. On GitHub, though, there is no second reviewer: GitHub does not let an account approve its own pull request, so the approval is Gate 2 in Kiro. The release records this. In production, give the harness its own bot account and set `QZ_GITHUB_SINGLE_ACCOUNT=false`; the release then refuses a merge by the account that opened the pull request.
- **Retakes after a merge.** `RESET DEMO` adds one commit on main that puts the files back to where the run started, and publishes it. The merge and its undo both stay in the history. Release tags are kept, so version numbers keep going up.

## Further reading

- [docs/HOW-IT-WORKS.md](docs/HOW-IT-WORKS.md): the stage engine, the agents and when each is triggered, the hooks and plugins, clarifying questions, gates, Jira and GitHub
- [docs/MODEL-SELECTION-AND-TOKENS.md](docs/MODEL-SELECTION-AND-TOKENS.md): how the router picks a model, what is measured, the report and its levers
- [docs/GOVERNANCE-AND-SAFETY.md](docs/GOVERNANCE-AND-SAFETY.md): tiers, the guard, separation of duties, audit chain, compliance, integrity
- [docs/OPERATOR-GUIDE.md](docs/OPERATOR-GUIDE.md): the demo, step by step, for anyone to run by clicking buttons
- [docs/DECK-SCRIPT.md](docs/DECK-SCRIPT.md): the 3-slide leadership deck and what to say on each slide
