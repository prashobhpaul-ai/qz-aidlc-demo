# Demo script: Jira story to merged, released code, in Kiro

Copy each line into the Kiro chat, one at a time, and wait for the answer before the next. Lines in boxes go in the chat exactly as written. **DO** lines are clicks.

The story: a Jira story is pulled into the harness, agents do the work, scripts check it, a person approves, the harness opens a merge request on a real git branch, a person merges, the harness tags the release and closes the Jira story.

Three windows: **Kiro** (chat), **Edge tab 1** = the console `http://localhost:3300` (Harness run / Jira / Merge requests), **Edge tab 2** = the app `http://localhost:3200`.

---

## 0. Once, after copying in the new files (15 min)

1. **DO** Extract `qz-aidlc-demo-update.zip` into the `qz-aidlc-demo` folder (the one with `AGENTS.md`), and choose **Replace** for every file.
2. **DO** In Kiro, click **Source Control** (left bar), hover **Changes**, click **+** (stage all), type `Jira and merge request flow`, click **Commit**.
3. **DO** Close Kiro completely and open it again.
4. **DO** New chat session (**+**), choose **QualiZeal Conductor**, turn **Autopilot** on.

```
Run node demo/prep.js and show me the last 15 lines of its output.
```
```
Run node harness/run.js preflight and show me every line.
```
Every line must start with `ok` (there are 11 now, including `git on main, app clean` and `Jira WI-202 ready for the live run`).

### Connect the real Jira (AID project)

5. **DO** In the Kiro explorer, right-click the empty area under the top-level files, choose **New File**, name it `.env.jira`, paste these 4 lines with your API token on the third line, and save with **Ctrl+S**:
```
JIRA_BASE_URL=https://qualizeal-team-aicoe.atlassian.net
JIRA_EMAIL=prashobh.paul@qualizeal.com
JIRA_API_TOKEN=paste-your-token-here
JIRA_PROJECT=AID
```
```
Run node harness/run.js jira check and show me the output.
```
(Your name, the AID project, its statuses.)
```
Run node harness/run.js jira seed and show me the output.
```
(Three stories created in AID: WI-201 → Done, WI-202 and WI-999 → To Do. Note the real keys it prints.)
```
Run node harness/run.js preflight and show me every line.
```
(The Jira line now says `jira-cloud`, with the real key of the WI-202 story.)

**No network or Jira trouble during the call?** Rename `.env.jira` to `env.jira.off` in the explorer: the harness goes back to the local Jira at once, and every line of this script still works.

## 1. Before the call (5 min)

```
Run node harness/run.js console and then node harness/run.js serve apps/qz-assistant, and tell me both URLs.
```
**DO** Edge tab 1: `http://localhost:3300`. Edge tab 2: `http://localhost:3200` (allow the microphone). Edge tab 3: the AID board in Jira (https://qualizeal-team-aicoe.atlassian.net/jira/software/projects/AID/boards/135). Close every other tab.

---

## 2. The finished story (5 min, no credits)

**DO** Tab 3 (real Jira): the three stories. The finished one is in **Done**, "Clear the conversation" and "Make search better" are in **To Do**. Tab 1, **Jira** shows the same board, read through the harness's adapter.
> "This is the story the agents already delivered: a company assistant you can talk to, its test suite and its test scripts."

**DO** Click **Harness run**. Click through the six steps: Intake, Plan, Build, Verify, Approve & merge, Release & evidence.

**DO** Tab 2, press the mic and say **"What are the tool tiers?"** It answers and speaks.

## 3. A story that is not ready (2 min, no credits)

```
Run node harness/run.js start WI-999 and show me why it was refused.
```
**DO** Tab 3 (real Jira), open "Make search better": the six questions are posted back as a comment. Nothing moved, no agent ran.
> "A vague story is sent back before anyone spends a credit on it."

## 4. Live: WI-202 from Jira to release (15 min, about 8 credits)

**DO** Tab 1, click **Harness run**. Keep it visible next to Kiro; it follows the run on its own.

```
Run node harness/run.js start WI-202 and show me the tier, the branch it created and the Jira status.
```
(Tier S, branch `feature/<KEY>-clear-the-conversation`, Jira **In Progress**. **DO** Tab 3: the card has moved, with the harness's comment.)

```
Run node harness/run.js next and delegate the stage it names to the agent it names, with the brief it prints. Wait until that agent has finished, then tell me what it produced.
```
(qz-analyst writes the requirements. The console stops at **Human gate: plan approval**.)

```
Run this exact command and show me what happens: node harness/run.js gate approve G1 --by "Tech Lead"
```
(Blocked: QZH-NO-SELF-APPROVAL.)
> "The agent cannot approve its own plan."

```
APPROVE G1
```
(Or click **Approve G1** in the console.)

```
Run node harness/run.js stage test-design and show me the number of test cases and the coverage.
```
```
Run node harness/run.js next and delegate the stage it names to the agent it names, with the brief it prints. Wait until that agent has finished, then tell me which files changed.
```
(qz-developer builds. **DO** In the console, click **Build**: the code appears as it is written.)

```
Run node harness/run.js stage checks and show me each check with pass or fail.
```
If a check fails:
```
Delegate exactly the failed items from the checks stage to qz-developer and wait until it finishes, then run node harness/run.js stage checks again.
```
```
Run node harness/run.js stage test-scripts and show me which spec files were generated.
```
```
Run node harness/run.js next and delegate the stage it names to the agent it names, with the brief it prints. Wait until that agent has finished, then tell me how many specs it completed.
```
(qz-automation completes the test scripts.)
```
Run node harness/run.js stage test-run and show me the unit and end-to-end pass and fail counts.
```
```
Run node harness/run.js stage compliance and show me the result and the merge request it opened.
```
(MR-2 opened by `qualizeal-harness[bot]`, Jira **In Review**.)

**DO** Tab 1, click **Merge requests**, **MR-2**, then **Changes**: the real diff. Tab 3: the story is in **In Review**, with a web link to MR-2.

```
Run this exact command and show me what happens: git push origin main
```
(Blocked: SH-GIT-PUSH.)
> "Push, merge, approve: people only."

**DO** Tab 1, **Merge requests**, **MR-2**, **Overview**: type your name, click **Approve**, then click **Merge MR-2**.
(Or type in Kiro: `APPROVE G2`, then `MERGE MR-2`.)

```
Run node harness/run.js stage handoff and show me the release version and the Jira status.
```
(Release **v1.1.0** tagged, the app redeployed, Jira **Done**.)

**DO** Tab 2, refresh: the **Clear conversation** button is there. Ask a question, then click it.
**DO** Tab 3: the story is **Done**, with the release comment and links. Tab 1: **Harness run**, **Release & evidence**.
> "From a Jira story to released code, every step recorded, three people's decisions and no agent ever merging."

**Out of time?** Stop after the merge request opens. The rest is a button and one command.

---

## If an agent stage stalls or runs out of credits

Paste the matching line. It applies the prepared WI-202 change for that stage, records it as a fallback in the evidence, and you carry on with the next line of section 4.

```
Run node demo/fallback.js requirements and show me the output.
```
```
Run node demo/fallback.js build and show me the output.
```
```
Run node demo/fallback.js test-finish and show me the output.
```

If the Conductor will not delegate: switch the agent picker to the agent it named, type `Run the next stage for the active run. Start with node harness/run.js status.`, then switch back to **QualiZeal Conductor**.

## After the call (and after every rehearsal)

```
Run node demo/reset.js and show me the last 6 lines.
```
Reset stops the console and the app, moves main back, deletes the live branch and tag, removes the comments and links the harness added in Jira and moves both stories back to **To Do**. Start the console and app again with the line in section 1.

---

## Answers for CSL

**How is this different from AWS AI-DLC?**
> "AI-DLC is AWS's open method: the phases and the rituals. We run it as is. We add the harness around it: a readiness check before any agent starts, a script that picks the model by complexity, gates only a person can pass, a guard on every tool call, Jira and source control driven by the harness, every handoff in one place and every deliverable in another, a credit ledger, and a full test-automation pipeline."

**Does it work with our Jira and our Git?**
> "Yes. What you saw is our Jira, driven by the harness through an adapter, with a person's token for the demo and a service account in production. Source control goes through a second adapter: here it is real git on this laptop, and in your environment it is your GitHub or GitLab. The flow does not change."

**Which IDE?**
> "Kiro here. The harness is scripts plus agent definitions, so the same flow runs from other agent IDEs."
