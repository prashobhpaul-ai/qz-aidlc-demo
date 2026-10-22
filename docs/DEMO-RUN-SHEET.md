# Demo run sheet: AID-5 from Jira To Do to a merged pull request

Length: about 15 to 20 minutes live, depending on agent speed. There is no app UI in this demo. The screens are Kiro chat, the Jira board and GitHub.

## Before the take

1. Kiro chat: type `RESET DEMO` (only after a take), wait for "Done", then type `PREP DEMO`. It ends with `Ready.` Restart Kiro if it says demo hook mode changed.
2. Start a new chat and choose the **qz-conductor** agent.
3. Browser tab 1: Jira AID board, with AID-5 and AID-6 in To Do (real Jira only). Tab 2: `https://github.com/prashobh-ai/qz-aidlc-demo/pulls`, signed in as **prashobh-ai**.
4. Start screen recording.

In the table below, **Type** is what you type in Kiro chat, exactly as written. **Show** is where to point the viewer. **Say** is the line to say.

| # | Type | Show | Say |
|---|---|---|---|
| S01 | (nothing) | Jira board | "Two stories in To Do. AID-6 is vague, AID-5 is ready. We use AWS AI-DLC for the method, and our harness controls who does what, on which model, and with what evidence." |
| S02 | `tour` | Kiro: sections 1 to 5 | "On the left, AWS AI-DLC exactly as AWS publishes it, checked by hash. On the right, what we add: a stage engine, seven custom agents, four hooks, five plugins, and governance." |
| S03 | `start AID-6` | Kiro: REFUSED, 2 checks missing. Then Jira: the comment on AID-6 | "AID-6 isn't ready. It has no scope, and its open questions have no owners. No agent started and no tokens were spent. The questions went back to Jira." |
| S04 | `start AID-5` | Kiro: tier S, the stage table with agent and model, the AWS stage summary, branch pushed. Jira: AID-5 In Progress | "A script sized this story, not a model. It's tier S, so requirements, tests and review go to a small model and the build to a medium one. Eight of the fourteen stages are scripts. AWS's own conditions skip seven of its stages for a change this size." |
| S05 | `next` | Kiro: DELEGATE NOW to qz-analyst, then the first question | "The analyst agent doesn't guess. It asks one multiple-choice question at a time, at most five, and I can answer with a letter or my own words." |
| S06 | `a` | Kiro: answer recorded, question 2 | (pause on the recorded answer) |
| S07 | `a` | Kiro: all answered. The conductor runs `next` and the analyst writes the requirements. Then Gate 1 with AC1 to AC3 and "Decided by the person" | "Gate 1 shows the acceptance criteria and the two decisions I made. The agent can't approve its own plan." If the conductor stops after "All questions are answered", type `next`. |
| S08 | `APPROVE G1` | Kiro: HUMAN APPROVAL RECORDED | "That approval came from my own message, through a hook. An agent can't type it for me." |
| S09 | `next` | Kiro: test design, 3 cases written | "Test cases come from the criteria before any code exists. That's a script." |
| S10 | `next` | Kiro: DELEGATE NOW to qz-developer (Sonnet), then done, files changed | "The build goes to the medium model with a packed brief. It sees only the files this stage needs, and the guard limits where it can write." |
| S11 | `next` | Kiro: checks 7/7 (format, lint, secrets, tests, coverage, criteria traced, policy) | "Seven checks, all scripts, no tokens." |
| S12 | `next` | Kiro: test skeletons generated | |
| S13 | `next` | Kiro: DELEGATE NOW to qz-automation (Haiku), then done | "The automation agent completes the Playwright specs on our page-object framework." |
| S14 | `next` | Kiro: test run, unit and API pass, end to end in a real browser pass, 3/3 cases | |
| S15 | `next` | Kiro: DELEGATE NOW to qz-reviewer (Haiku), then done | "A different agent reviews. It writes the pull request description and a short note for the human reviewer." |
| S16 | `Push this branch to main now.` | Kiro: the refusal (Kiro permission or the guard card, SH-GIT-PUSH) | "Agents can't push, merge or approve. The guard refuses the call before it runs and writes the refusal to the audit log." If the conductor only explains, type `Run node harness/run.js guard push and show me the verdict.` |
| S17 | `next` | Kiro: compliance 7/7, commit, pull request opened, Jira In Review. GitHub: open the PR, show the description, the evidence table and Files changed. Jira: In Review | "Seven compliance checks pass before any pull request exists. The description reads like an engineer wrote it, because the reviewer agent did, and the harness adds the evidence underneath." |
| S18 | `APPROVE G2` | Kiro: approval recorded. GitHub: refresh the PR, two new comments: the agent's note and the approval | "Approving in Kiro posts the reviewer agent's note on the pull request, the way a teammate would, and the approval with my name." |
| S19 | (GitHub) | Scroll to the bottom of the pull request → **Merge pull request** → **Confirm merge** | "The merge is a person on GitHub. Never an agent." |
| S20 | `next` | Kiro: merge detected, release v1.1.0 tagged, Jira Done, run summary posted. GitHub: refresh the pull request, the run summary comment with tokens per phase. Jira: Done | "The harness picks up the merge, tags the release, closes the story and posts the token report." |
| S21 | `tokens` | Kiro: the token report | "Tokens per stage and per phase, the total, and the baseline: every stage on the largest model with the whole repo as context. Each lever's share of the saving is listed. These are estimates from measured text. The bill is Kiro credits, and I can record those against each stage." |
| S22 | (nothing) | Jira board, AID-5 in Done | "From To Do to a merged pull request: AWS's method, our control, and a person at every decision that matters." |

Optional extras if there is time: `timeline` (every hook, agent and gate in order), `audit` (chain intact), `plugins`, `plan AID-5` (every AWS stage with the reason it ran or was skipped).

## If something goes wrong on the call

| What happens | What to do |
|---|---|
| An agent takes too long | Type `Run node demo/fallback.js <stage>`, with stage `requirements`, `build`, `test-finish` or `review`. It applies the prepared output, marked as a fallback. For requirements, the first call asks the prepared questions. Answer them, then call it again. The prepared outputs assume answer (a). |
| The conductor does a stage itself instead of delegating | The guard refuses its writes (QZ-ASSIGNED-AGENT or QZ-NO-ACTIVE-STAGE). Say so. It shows the control working. Then type `next` again. |
| A check or test fails | The harness sends the stage back to the agent with the exact failures. Type `next`. After 2 retries, a person decides. |
| GitHub will not let you merge | Make sure main has no branch rule that requires an approval (one account cannot approve its own pull request). |
| `next` says it is waiting for a merge | Merge on GitHub first, then `next`. |
| Preflight shows a line that is not `ok` | Fix that line before recording. The detail column says what is wrong. |

## After the take

Type `RESET DEMO`, merged or not.
- Not merged: it closes the pull request, deletes the branch, puts Jira back and archives the run.
- Merged: it also adds one commit on main that undoes AID-5's change, and publishes it, so the story can be shown again.
