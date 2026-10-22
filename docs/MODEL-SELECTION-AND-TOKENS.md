# Model selection and token use

## How the model is chosen

A script, not a model, sizes the story at `start` (`harness/lib/router.js`). The same story always gets the same tier and the same route, and the reasons are printed.

| Signal | Points |
|---|---|
| Acceptance criteria: up to 3 / 4 to 6 / more | 1 / 2 / 3 |
| Code areas touched, from `knowledge/code-map.json` | 1 to 3 |
| Risk flags found in the story (security, data, performance, integration) | 2 each, up to 6 |

A score of 4 or less is tier **S**, 9 or less is **M**, and anything above is **L**. AID-5 scores 3: three criteria, two areas (chat UI and voice), no risk flags.

Each tier maps each kind of work to an agent, and each agent is pinned to a model size in `governance/model-routing.json`:

| Work | Tier S | Tier M | Tier L |
|---|---|---|---|
| Requirements | qz-analyst (small) | qz-analyst (small) | qz-architect (large) |
| Design | skipped | qz-architect (large) | qz-architect (large) |
| Build | qz-developer (medium) | qz-developer (medium) | qz-developer-pro (large) |
| Test automation | qz-automation (small) | qz-automation (small) | qz-developer (medium) |
| Review | qz-reviewer (small) | qz-reviewer (small) | qz-architect (large) |

For tier L, review moves to qz-architect, so the reviewer is never the agent that wrote the code.

Sizes as shipped, with list prices in USD per million tokens (input/output): small `claude-haiku-4.5` (1/5), medium `claude-sonnet-4.6` (3/15), large `claude-opus-4.8` (5/25). The IDs must match Kiro's model picker. Check them with `models`, change one with `models set <size> <id>`, and write them into the agent files with `models apply`.

## Where tokens are saved

| Lever | How |
|---|---|
| Scripts instead of models | 8 of 14 stages are scripts: intake, sizing, test design, checks, test skeletons, test run, compliance, release. They spend 0 tokens. |
| Not-ready stories cost nothing | A story that fails the Definition of Ready is refused before any agent starts. |
| Right-sized models | The smallest model that can do each stage, instead of the largest for everything. |
| Packed context | Each brief lists only the files its stage needs. For AID-5's requirements, the brief is about 3.5k tokens; the whole repository would be about 16k. |
| AWS stages skipped or folded | AWS AI-DLC's own conditions decide. For a tier S change, 7 stages are skipped, 1 is folded into another and 6 are done by scripts. |

## What is measured, and what is estimated

Kiro does not hand token counts to scripts, so the harness separates three things:

- **Measured**: the text of every brief, agent prompt, steering file and context file handed to an agent. Also every write and command an agent makes (seen by the guard hook), every agent's final reply (seen by the agent-log hook), and every file an agent produced.
- **Estimated**: the token count of that text, at 3.8 characters per token (`charsPerToken` in `model-routing.json`).
- **Billed**: the Kiro credits a person reads off the chat and records with `credits <stage> <n>`. They appear in the report next to the estimate.

The **baseline** is the same run with no harness: every stage on the largest model, the whole repository as context for each agent stage, the scripted stages done by a model reading and writing the same files, and the skipped AWS stages run as average-sized model stages. The **cost index** applies list prices to both routes, so they can be compared. It is not your bill.

A stage done by a **prepared fallback** is shown as `fallback`, with its tokens marked **projected**: what the agent would have read (the measured brief and context) and written (the measured output files). The report says how much of the total is projected, so a fallback is never presented as model work.

## Where to see it

| Command or place | Shows |
|---|---|
| `tokens` | Per stage (mode, agent, model, in, out, cost index, credits), per phase, total, baseline, saving, and the share of each lever |
| `tokens --md` | The same as Markdown |
| `status` | One line with the running estimate |
| The pull request description | Tokens so far, in the evidence table |
| The pull request, after release | Run summary: tokens phase by phase, total against baseline, levers |
| The Jira story, at Done | One line with total, baseline and saving |
| `observability/runs/<run>/token-report.md` and `.txt` | The final report, next to the release notes (the pull request comment is the shared copy) |

## Limits of these numbers

- Agents also read files on their own and run tools whose output the hooks do not capture in full. The estimate can therefore be low on long, exploratory stages. Recording Kiro credits gives the billed truth.
- 3.8 characters per token is an average for English and code. Real tokenisers vary.
- The baseline is a model of what an unguided run would do. It is not a measurement of one. We show the assumptions so a client can challenge them.
