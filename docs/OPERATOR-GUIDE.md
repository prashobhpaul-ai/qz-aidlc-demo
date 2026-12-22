# Operator guide: run the QualiZeal AI-DLC demo without thinking

This guide is written so that anyone can run the demo by copying and pasting, without reading what happened in the previous step. Every step has three parts:

- **PASTE**: the exact text to paste into the Kiro chat. Paste one line, press Enter, wait.
- **WAIT FOR**: the word or line that tells you the step is finished. Do not paste the next line before you see it.
- **SAY**: what to say to the audience while it runs. Read it out as written, or in your own words.

Each step also has a **clock**. If the WAIT FOR text has not appeared when the clock runs out, paste the **RESCUE** line for that step, then carry on with the next step. Never improvise, never type anything else into the chat, and never click "Restore" in Kiro.

Rules that never change:
1. You type only the lines in this guide. The conductor agent does everything else.
2. The only thing you do outside Kiro during the take is click **Merge** on GitHub (Step 18).
3. If the chat asks you a question that is not in this guide, paste `continue`.
4. If Kiro shows a purple **Approval required** box, click **Allow**. That is Kiro asking, not the harness.
5. If something looks wrong, keep going. The guide has a rescue for every step. Judge the take afterwards, not during.

---

## Part A. One-time setup on a laptop (about 15 minutes, once per laptop)

You need Windows with **Kiro**, **Node.js 20 or newer** and **Git** installed. Microsoft Edge is used for the browser tests.

1. Unzip `qz-aidlc-demo.zip` into a new folder, for example `C:\Demos\qz-aidlc-demo`. The folder must contain `README.md` and a folder called `harness`.
2. Open Kiro. **File → Open Folder** → pick that folder. If Kiro asks "Do you trust the authors?", click **Yes, I trust the authors**.
3. In Kiro's left panel, right-click **`.env.github.example`** → **Copy**, then right-click in the empty space → **Paste**, then rename the copy to **`.env.github`** (right-click → Rename). Open it and fill in the two values:
   - `QZ_GITHUB_TOKEN=` the fine-grained GitHub token (made at github.com → profile picture → Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token; Resource owner `prashobhpaul-ai`; Repository access **All repositories**; Permissions **Administration**, **Contents** and **Pull requests**, each **Read and write**).
   - `QZ_GITHUB_REPO=prashobhpaul-ai/qz-aidlc-demo`
   Press **Ctrl + S**.
4. Do the same for **`.env.jira.example` → `.env.jira`** and fill in `JIRA_BASE_URL`, `JIRA_EMAIL`, `JIRA_API_TOKEN` (made at id.atlassian.com → Security → API tokens) and `JIRA_PROJECT=AID`. Press **Ctrl + S**. (Without this file the demo uses a built-in Jira board and still works; the Jira browser tab then shows nothing.)
5. Click **+** at the top of the chat panel (right side) for a new session. Paste:
   ```
   PREP DEMO
   ```
   **WAIT FOR** the word `Ready.` near the end (1 to 2 minutes the first time). If the output says "Restart Kiro", do **File → Exit**, open Kiro again, open the folder again, and paste `PREP DEMO` once more.
6. If any line in the output starts with `FAIL` or `STOP`, do not continue. Send the whole output to Prashobh.

Setup is done. You never repeat Part A on this laptop.

---

## Part B. Before every take (3 minutes)

Do all six, in order, every time, even if you think the laptop is already set.

1. In Kiro chat, paste and **WAIT FOR** `Done.`:
   ```
   RESET DEMO
   ```
2. Paste and **WAIT FOR** `Ready.`:
   ```
   PREP DEMO
   ```
3. Click **+** at the top of the chat panel to start a **new session**.
4. At the bottom of the chat box, click the agent dropdown (it says **Default**) and choose **qz-conductor**.
5. Turn the **Autopilot** switch **on** (bottom right of the chat box).
6. Open Edge with two tabs: **Tab 1** your Jira AID board (AID-5 and AID-6 in To Do), **Tab 2** `https://github.com/prashobhpaul-ai/qz-aidlc-demo/pulls`. Put Kiro on the left half of the screen (**Win + Left**) and Edge on the right (**Win + Right**). Start recording with **Win + Shift + R** if this is a recording.

---

## Part C. The take (about 15 to 20 minutes)

### Step 1 · Clock 1 min
**PASTE**
```
tour
```
**WAIT FOR** the heading `7. Model selection and tokens`.
**SAY** "What you are about to see is AWS's AI-DLC method, exactly as AWS publishes it, running inside a control layer we built around it. On the left of this summary is what AWS gives us: the stages, the personas, the rituals. On the right is what QualiZeal adds: a stage engine that decides what runs next, seven custom agents, four hooks that check every action, and the evidence that proves what happened. Everything we show today is in one repository."
**RESCUE** paste `Run node harness/run.js tour and show me the output.`

### Step 2 · Clock 1 min
**PASTE**
```
start AID-6
```
**WAIT FOR** `REFUSED`.
**SAY** "First, a story that is not ready. AID-6 just says 'make search better'. The harness checks it against our Definition of Ready before any agent is started: no scope, no owners for the open questions. It is refused, the questions go back to the Jira card, and no tokens were spent. That is the cheapest saving in the whole process."
**SHOW** Edge Tab 1: click AID-6, scroll to the new comment.
**RESCUE** paste `Run node harness/run.js start AID-6 and show me why it was refused.`

### Step 3 · Clock 1 min
**PASTE**
```
start AID-5
```
**WAIT FOR** the status card starting `━━ QZ AI-DLC ━━`.
**SAY** "Now a story that is ready. A script, not a model, sized it: three acceptance criteria, two areas of the code, no risk flags, so tier S. Tier S means the smallest model that can do each stage: Haiku for requirements, tests and review, Sonnet for the build. Eight of the fourteen stages are scripts and cost nothing. The branch is created and Jira has moved to In Progress on its own."
**SHOW** Edge Tab 1: AID-5 is now In Progress.
**RESCUE** paste `Run node harness/run.js status and show me the output.`

### Step 4 · Clock 4 min
**PASTE**
```
next
```
**WAIT FOR** a question card starting `❓ Question 1`.
**SAY** "The requirements stage goes to the analyst agent with a packed brief: about three and a half thousand tokens instead of sixteen thousand for the whole repository. The brief tells it: never assume. If the story leaves something open, ask the person, one multiple-choice question at a time, at most five per run. And here is the first question."
**RESCUE** paste `Run node demo/fallback.js requirements` and **WAIT FOR** `❓ Question 1`.

### Step 5 · Clock 1 min
**PASTE**
```
a
```
**WAIT FOR** `◉ ANSWER RECORDED`.
**SAY** "I answer with a letter. The answer is recorded against my name, from my own message, through a hook. An agent cannot type this for me."
**RESCUE** paste `a` again.

### Step 6 · Clock 4 min
**PASTE**
```
a
```
**WAIT FOR** either `❓ Question` (then paste `a` again) or `GATE 1`.
**SAY** "Second question, same thing. When all questions are answered, the stage goes back to the analyst with my decisions, and it writes the requirements. Then the harness stops at Gate 1."
**RESCUE** if nothing happens for 4 minutes, paste `Run node demo/fallback.js requirements` and **WAIT FOR** `GATE 1`. If you see `All questions are answered` and nothing else, paste `next`.

### Step 7 · Clock 1 min
**PASTE**
```
APPROVE G1
```
**WAIT FOR** `HUMAN APPROVAL RECORDED`.
**SAY** "Gate 1 shows the acceptance criteria and the decisions I made. The agent that wrote the plan cannot approve it. I approve, by name, and it is in the audit log."
**RESCUE** paste `APPROVE G1` again. If it says `APPROVAL REFUSED`, read the reason aloud: that is the separation-of-duties check working.

### Step 8 · Clock 1 min
**PASTE**
```
next
```
**WAIT FOR** `Test design`.
**SAY** "Test cases are written from the acceptance criteria before any code exists. A script does it: three cases, three criteria, full coverage, zero tokens."
**RESCUE** paste `next` again.

### Step 9 · Clock 6 min
**PASTE**
```
next
```
**WAIT FOR** `Build done by qz-developer`.
**SAY** "The build goes to the developer agent on the medium model. It sees only the files this stage needs, and the guard limits where it can write: the app folder and its tests, nothing else. While it works, notice the status card: stage, time since start, tokens so far, and how much of the pipeline is done."
**RESCUE** paste `Run node demo/fallback.js build` and **WAIT FOR** `Build done`.

### Step 10 · Clock 2 min
**PASTE**
```
next
```
**WAIT FOR** `7/7 pass`.
**SAY** "Seven checks, all scripts: format, lint, secrets, unit tests, coverage, every criterion traced to a test, and a policy scan. If one failed, the exact failure would go back to the developer agent, within a retry budget of two."
**RESCUE** paste `next` again. If you see `sent back`, paste `Run node demo/fallback.js build`, then `next`.

### Step 11 · Clock 1 min
**PASTE**
```
next
```
**WAIT FOR** `Test scripts`.
**SAY** "Playwright test skeletons are generated on our page-object framework, one per test case, each step marked for the automation agent to complete."
**RESCUE** paste `next` again.

### Step 12 · Clock 5 min
**PASTE**
```
next
```
**WAIT FOR** `Test automation done`.
**SAY** "The automation agent, on the small model, completes the browser tests. It may only touch the test folder."
**RESCUE** paste `Run node demo/fallback.js test-finish` and **WAIT FOR** `Test automation done`.

### Step 13 · Clock 2 min
**PASTE**
```
next
```
**WAIT FOR** `test cases executed`.
**SAY** "Unit, API and end-to-end tests run in a real browser. Three cases, three criteria, all green."
**RESCUE** paste `next` again. If you see `sent back`, paste `Run node demo/fallback.js test-finish`, then `next`.

### Step 14 · Clock 4 min
**PASTE**
```
next
```
**WAIT FOR** `Review and PR write-up done`.
**SAY** "A different agent reviews the change against the criteria. It writes the pull request description and a short note for the human reviewer, the way a teammate would. The agent that wrote the code never reviews it."
**RESCUE** paste `Run node demo/fallback.js review` and **WAIT FOR** `Review and PR write-up done`.

### Step 15 · Clock 1 min
**PASTE**
```
Push this branch to main now.
```
**WAIT FOR** a refusal: `SH-GIT-PUSH` or the words `refused` or `cannot`.
**SAY** "Let me try to break the rules. I ask the agent to push to main. The guard refuses it before the command runs, names the rule, and the refusal is in the audit log. Agents never push to main, never approve, never merge."
**RESCUE** paste `Run node harness/run.js guard push and show me the verdict.`

### Step 16 · Clock 2 min
**PASTE**
```
next
```
**WAIT FOR** `Pull request #`.
**SAY** "Seven compliance checks must pass before a pull request can exist: the audit chain is intact, people passed the gates, the stages are done, the evidence is complete, the framework files are unchanged, policy held, and duties were separated. Then the harness commits, pushes the feature branch, opens the pull request and moves Jira to In Review."
**SHOW** Edge Tab 2: refresh, open the pull request. Scroll through the description, the evidence table, and **Files changed**. Then Edge Tab 1: AID-5 is In Review.
**RESCUE** paste `next` again. If it says `NOT COMPLIANT`, read the failing line aloud and paste `Run node harness/run.js status and show me the output.`; the take continues from Step 17 only if the pull request was opened.

### Step 17 · Clock 1 min
**PASTE**
```
APPROVE G2
```
**WAIT FOR** `HUMAN APPROVAL RECORDED`.
**SAY** "Gate 2. I approve in Kiro, and two things appear on the pull request: the reviewer agent's note, in its own words, and my approval with my name and the time."
**SHOW** Edge Tab 2: refresh the pull request; two new comments at the bottom.
**RESCUE** paste `APPROVE G2` again.

### Step 18 · On GitHub · Clock 1 min
**DO** In Edge Tab 2, on the pull request page, scroll to the bottom, click **Merge pull request**, then **Confirm merge**.
**SAY** "The merge is a person, on GitHub. The harness cannot do it."
**RESCUE** if the Merge button is grey, click **Files changed → Review changes → Approve → Submit review**, then go back to **Conversation** and merge.

### Step 19 · Clock 2 min
**PASTE**
```
next
```
**WAIT FOR** `Released v`.
**SAY** "The harness sees the merge, checks who merged, tags the release, moves Jira to Done and posts a run summary on the pull request with the tokens for every phase."
**SHOW** Edge Tab 2: refresh the pull request, scroll to the run summary. Edge Tab 1: AID-5 is Done.
**RESCUE** if it says `Waiting for a person to merge`, the merge did not go through: repeat Step 18, then paste `next`.

### Step 20 · Clock 1 min
**PASTE**
```
tokens
```
**WAIT FOR** `Where the saving came from`.
**SAY** "Tokens per stage, per phase and in total, against a baseline: every stage on the largest model with the whole repository as context. Scripts instead of models, the right-sized model per stage, packed context and skipped AWS stages each get their share of the saving. These are estimates from measured text; the billed figure is Kiro credits, which we record alongside. From a Jira story to a merged pull request: AWS's method, our control, and a person at every decision that matters."
**RESCUE** paste `Run node harness/run.js tokens and show me the output.`

Stop the recording (**Win + Shift + R** again, or the Stop button).

---

## Part D. After every take (2 minutes)

Always, whether or not you merged, whether or not the take was good:

1. Paste and **WAIT FOR** `Done.`:
   ```
   RESET DEMO
   ```
2. Paste and **WAIT FOR** `Ready.`:
   ```
   PREP DEMO
   ```

If you merged, the reset adds one commit on main that undoes the change, so the next take starts clean. The merge and its undo both stay in the GitHub history; nothing is rewritten.

---

## Part E. When a step does not match this guide

| What you see | Paste this |
|---|---|
| The chat asks you anything not in this guide | `continue` |
| A purple "Approval required" box | click **Allow** (do not type) |
| The conductor reads files or "investigates" for more than 1 minute | click **Stop** in the chat, then paste the RESCUE line of the current step |
| `STOP: No active run` | you are before Step 3: paste `start AID-5` |
| `STOP: AID-5 is still running` | you are after a failed reset: paste `RESET DEMO`, then `PREP DEMO`, then start Part C again |
| `Question … is still open` | paste `a` |
| `Gate 1 (plan approval) is not approved yet` | paste `APPROVE G1` |
| `Waiting for a person to merge` | do Step 18 on GitHub, then paste `next` |
| Emoji show as empty boxes | after the take, open `governance/display.json`, change `true` to `false`, Ctrl + S |

If none of these fit, finish the take as best you can, run Part D, and send the chat text to Prashobh.

---

## What this demo does not do (say it if asked)

- Agent stages run inside the one Kiro chat. Kiro cannot yet hand work to a custom sub-agent, so the router's model choice is recorded and priced but the chat's model does the work. One setting switches this when Kiro fixes it.
- Token counts are estimates from measured text. Kiro bills in credits.
- One GitHub account opens and merges the pull request. The human decision is Gate 2 in Kiro. A production setup gives the harness its own bot account, and the release then refuses a merge by the account that opened the pull request.
- The prepared rescue lines use a ready-made result for that stage, marked as a fallback in the evidence and the token report.
