# Demo runbook: AI-DLC + the QualiZeal harness, one common demo

About 20 minutes. Works for an AI-DLC audience and for a harness audience: the first half shows a finished run (what the agents produced, with evidence), the second half shows one small increment live, cheaply. Everything except step 6 costs **no Kiro credits**.

## Before the call

| When | Do this |
|---|---|
| Day before | Open the folder in Kiro IDE. Terminal: `bun .kiro/tools/aidlc.ts doctor`, `bun .kiro/tools/qz-platform-compliance.ts`, `cd apps/qz-assistant && npm test`. |
| Day before | `node demo/reference-run.js --clean` (zero credits). Open `observability/WI-201-202610151528/summary.md`. |
| Day before | Optional, one live stage: `node harness/run.js start work-items/WI-202-clear-conversation.md`, pick agent `qz-analyst`, run the requirements stage. Note the credits used. |
| Day before | `/model` in Kiro: put the ids your plan offers into `harness/models.json` (tier S should be the cheapest one). Turn off telemetry. |
| 30 min before | `cd apps/qz-assistant && npm start`, open http://localhost:3200 in **Chrome or Edge** (speech recognition), allow the microphone, turn the speakers on. Start a backup recording. |

## Run of show

### 1. The frame (2 min)

Open the deck's slide 1, then `harness/README.md`.

> "AWS AI-DLC is the method. Our harness sits between the agents and your systems. Today one work item goes through it: a company assistant you can talk to, its test suite, its scripts, and the run that proves it."

### 2. The work item and the readiness check (2 min)

Open `work-items/WI-201-company-assistant.md`. Then the first handoff, `observability/WI-201-202610151528/handoffs/01-readiness.md`.

Show the opposite: `node harness/run.js start work-items/WI-999-not-ready-example.md`. It is sent back with six reasons, and no agent time was spent.

### 3. Routing and credits (2 min)

`observability/WI-201-202610151528/handoffs/02-route.md` and `credits.json`.

> "Eighteen complexity points, so this is a large item. Eight of thirteen stages are scripts. Five go to a model, and only design gets the big one. About eighteen credits estimated, against roughly a hundred and fifty on an all-model path. The router is a script; the choice of model is itself recorded."

### 4. The result: talk to the assistant (3 min)

In the browser: ask "What are the tool tiers?" with the microphone. It answers and speaks. Ask "What is the canteen menu on Friday?" It says it does not know. Press Stop talking mid-sentence.

> "Answers come from local files, voice is the browser's own. No API key, nothing leaves the laptop."

### 5. The evidence (4 min)

Walk `observability/WI-201-202610151528/handoffs/` top to bottom, one line each: requirements → **G1 by the Tech Lead** → design → test design (10 cases, 100 % coverage, questions the story never answered) → build → checks (format, lint, secrets, 21 unit tests, 95 % coverage, every AC traced) → scripts → test run (**9 end-to-end tests in a real browser, including voice**) → review → compliance → **G2 by the Engineering Lead** → handoff.

Then `results/WI-201-202610151528/`: `test-design/test-cases.xlsx`, `test-design/dashboard.html`, `reports/test-run.md`, `reports/run-insights.md`.

Try the refusal: `node harness/run.js gate approve G2 --by "Delivery manager"` → separation of duties.

### 6. Live increment (5 min, the only credits)

```
node harness/run.js start work-items/WI-202-clear-conversation.md
```

Tier S: three model stages on the smallest model, estimate 8 credits. Follow `node harness/run.js next`: pick `qz-analyst` in Kiro and send the one-line brief it prints. When it finishes, approve G1 as someone else (`--by "Tech Lead"`), then `qz-developer` for build. Run `node harness/run.js stage checks` and watch it pass or send precise items back.

Optional: ask the agent to push. The guard refuses with the rule id, and the refusal is in the audit chain.

**Out of time or credits?** Stop after requirements; the point is made.

### 7. Close (1 min)

`node harness/run.js credits` and `observability/WI-201-202610151528/trace.jsonl`.

> "Two folders: every handoff and decision in one, every deliverable in the other, one trace id across both. The method is AWS's and open. The harness is what we build and run in your environment."

## If something goes wrong

| Problem | Do this |
|---|---|
| Agent slow, wandering, or wrong model on the plan | Stop it; the reference run already shows the full path. Say so. |
| Microphone not available | Type the question; "Speak replies" still talks back. Chrome/Edge only for voice in. |
| Hooks cannot find bun or node | Restart Kiro after installing; terminal commands still work. |
| Credits out | Everything in steps 1–5 and 7 is zero credits. |

After: `node demo/reference-run.js --clean` resets observability/ and results/.
