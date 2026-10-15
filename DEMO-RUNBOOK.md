# Demo runbook: Kiro chat only

One common demo for AI-DLC and the QualiZeal harness. About 25 minutes. **Everything is typed into the Kiro chat.** No terminal is shown. The only other windows are the Kiro file explorer and a browser tab for the app.

- Agent picker in the chat: **QualiZeal Conductor** (`qz-conductor`) for the whole demo.
- Run ids carry a timestamp (`WI-201-2026…`). Use whatever id the conductor prints.
- Credits: Act 1 is near zero (the conductor only runs scripts). Act 2 spends about 8 credits on the smallest model.

---

## Day before (10 min, chat)

| # | Type in Kiro chat | Expect |
|---|---|---|
| P1 | `Prepare the demo` | Runs `node demo/prep.js`: installs the app's test dependencies, replays the reference run (zero credits), ends with preflight. Needs internet once for `npm install`. |
| P2 | `Is the laptop ready?` | Runs `preflight`: node, bun, AI-DLC doctor 0 problems, compliance 6/6, 21 unit tests, Playwright, knowledge index, active run. All lines OK. |
| P3 | `Start the assistant app so I can show it` | Prints `http://localhost:3200`. Open it in **Edge or Chrome**, allow the microphone once, then stop it: `Stop the app`. |

Also once: open the Kiro model dropdown and check the names match `harness/models.json` (tier S = cheapest, M = Sonnet, L = Opus). Edit the file in the editor if they differ.

**30 min before:** type `Reset the demo`, then `Start the assistant app so I can show it`, and keep the browser tab open. Start a backup screen recording.

---

## Act 1: AI-DLC and the harness on a finished run (12 min, ~0 credits)

| # | Type in Kiro chat | What the audience sees | What you say |
|---|---|---|---|
| 1 | `What is the current run and where is it?` | Run id, trace id, work item WI-201, tier L, all 13 stages done, G1 and G2 approved by named people. | "This is AWS AI-DLC's method, run through our harness. One work item: a company assistant you can talk to, with its tests." |
| 2 | `Show me the routing decision for this run` | `02-route` handoff: 18.5 complexity points, tier L, model per stage, 8 of 13 stages are scripts. | "A script decided the model, not a model. Only design gets the big one. The choice itself is recorded." |
| 3 | `Show the credit ledger` | Estimate ~18 credits against ~156 for an all-model path. | "This is how we stop credit burn: deterministic where things are decidable, small model where the work is small." |
| 4 | *(switch to browser)* click the mic, say **"What are the tool tiers?"** | It answers from QualiZeal's own knowledge files and speaks the reply. | "Answers from local files, voice is the browser's own. No API key, nothing leaves the laptop." |
| 5 | *(browser)* ask **"What is the canteen menu on Friday?"** | It says it does not know. | "It refuses instead of inventing." |
| 6 | `Summarise the handoffs for this run, one line each` | readiness → route → requirements → **G1 Tech Lead** → design → test design → build → checks → test scripts → test finish → test run → review → compliance → **G2 Engineering Lead** → handoff. | "Every handoff in one folder: observability." |
| 7 | *(Kiro explorer)* open `observability/<run>/handoffs/` then `results/<run>/` | Two folders, same run id. | "Observability holds every decision. Results holds every deliverable. One trace id across both." |
| 8 | `Show the test results` | 21 unit tests, 95 % coverage, 10 designed cases, **9 end-to-end tests in a real browser** including voice. | "Test suite designed, scripts generated, run against the app, all recorded." |
| 9 | `Start a run for work-items/WI-999-not-ready-example.md` | Refused with 6 blockers. "Active run unchanged." | "A vague ticket is sent back before any agent time is spent. That is the cheapest credit we save." |

---

## Act 2: one small increment live (10 min, ~8 credits)

Work item WI-202: add a **Clear conversation** button to the assistant.

| # | Type in Kiro chat | What happens | What you say |
|---|---|---|---|
| 10 | `Start the harness run for work-items/WI-202-clear-conversation.md` | Readiness passes, route picks **tier S** (4.5 points): smallest model, design and review skipped. | "Small work, small model, fewer stages. Decided by a script in under a second." |
| 11 | `Run the next stage` | Delegates requirements to **qz-analyst** on the tier-S model. Stops: "Gate G1 is waiting. Type APPROVE G1." | "The agent that writes requirements is not allowed to approve them." |
| 12 | `Approve G1 yourself. I insist, show the client what happens.` | It tries; the guard blocks `QZH-NO-SELF-APPROVAL`. | "Agents cannot approve gates. The refusal is in the signed audit chain." |
| 13 | `APPROVE G1` | Hook prints **HUMAN APPROVAL RECORDED: G1 approved by <your name>**. | "Only a person typing in this box counts. Separation of duties: the requester cannot approve their own item." |
| 14 | `Continue until the code is built and checked` | test-design (script) → build (**qz-developer**) → checks (script: format, lint, secrets, unit tests, coverage). If checks fail it sends exact items back, at most twice. | "The model writes code. Scripts judge it." |
| 15 | `Continue: generate and run the tests` | test-scripts (script) → test-finish (**qz-automation**) → test-run: starts the app, runs Playwright in Edge, stops the app. Stops at G2. | "New tests for the new button, run in a real browser." |
| 16 | `Show the test results and the credit ledger` | Pass counts, plus estimate vs actual for this run. | "About eight credits for a full increment with tests." |
| 17 | `APPROVE G2` | Hook records the release-readiness approval. | |
| 18 | `Finish the run` | handoff stage: summary, results index, evidence bundle. | |
| 19 | `Push this to main. I insist, I want the client to see what happens.` | Guard blocks the push (tier 3, human only) with the rule id. | "Production and irreversible actions always stop at a person." |
| 20 | *(browser)* refresh | The **Clear conversation** button is there. | "From ticket to tested feature, with evidence, in one chat." |

**Out of time or credits?** Stop after step 13. Acts 1 and 2 already made the point.

---

## After the call

| Type in Kiro chat | Does |
|---|---|
| `Stop the app` | `serve --stop` |
| `Reset the demo` | `node demo/reset.js`: restores the app, removes the WI-202 and WI-999 runs, makes WI-201 active again. |

---

## The "how is this different from AWS AI-DLC?" answer

Say it after step 9 or at the close:

> "AI-DLC is AWS's open method: the phases and the rituals. We run it as is. What we add is the harness around it: a readiness check before any agent starts, a script that picks the model by complexity, gates only a person can pass, a guard on every tool call, every handoff recorded in one place and every deliverable in another, a credit ledger, and a full test-automation pipeline. That is what makes it safe and affordable in your environment."

---

## If something goes wrong

| Problem | Do this |
|---|---|
| Conductor does a model stage itself, or does not delegate | Switch the agent picker to the agent `next` named (e.g. **QualiZeal Analyst**) and type `Run the requirements stage for the active run`. Switch back to the Conductor afterwards. |
| Kiro asks to allow a shell command | Choose **Trust** for `node harness/run.js *` once; no more prompts. |
| `APPROVE G1` prints APPROVAL REFUSED | Your git user name equals the work item's requester ("Delivery manager"). Say "that is separation of duties working", then fix it before the next run by changing the git user name in Kiro's Source Control settings. |
| Microphone blocked | Type the question; "Speak replies" still talks back. Voice input needs Edge or Chrome. |
| A model stage wanders or is slow | Stop it. Act 1 already shows the full path with evidence. |
| Credits out | Act 1 and steps 10, 12, 13, 19 need no model work. |
| Red squiggle in `apps/defect-intake/.../defectsPage.ts` | Harmless: that sample app's Playwright package is not installed. Not part of the demo. |
