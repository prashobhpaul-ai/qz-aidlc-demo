# Demo runbook - requirement to working app, with the QualiZeal layer visible

About 15 minutes of screen time. Most steps cost **no Kiro credits** (deterministic commands). The live AI-DLC part is one stage, with a fallback.

## Before the call

| When | Do this |
|---|---|
| Day before | Open the folder in Kiro IDE. Terminal: the three doctor commands from `README.md`. All green. |
| Day before | One live `/aidlc` run up to the first approval gate (step 3 below). Note the credits used. |
| Day before | Kiro settings: turn off telemetry/content sharing. Pick the strongest model your plan allows. |
| 30 min before | `node demo/qzd102.js reset`. Start the app: `cd apps/defect-intake && npm start`. Open http://localhost:3000. Start a backup screen recording. |

## Run of show

### 1. The answer to "how are you different from AWS?" (2 min)

Open `LAYERS.md`.

> "The base is AWS's open-source AI-DLC, unchanged: 321 files. Everything QualiZeal adds sits in three plugins on top: guardrails and evidence, test engineering, and your team's own knowledge and brand. Remove them and you're back to stock AWS, byte for byte. We're not replacing AWS's method; we make it run safely in your team."

### 2. The app and the requirement (2 min)

Show the running Defect Intake app (QualiZeal branding). Then open `.kiro/knowledge/qz-demo-shared/requirements/QZD-102-sla-breach-flags.md`.

> "The requirement is a local file. In a client setup it comes from Jira; here nothing leaves the laptop."

### 3. Live: AI-DLC takes the requirement (3 min, uses credits)

In Kiro chat:

```
/aidlc --scope mvp Implement QZD-102 from .kiro/knowledge/qz-demo-shared/requirements/QZD-102-sla-breach-flags.md in apps/defect-intake
```

`mvp` runs 23 of the 33 stages (no operations stages) and includes the QualiZeal compliance gate and handoff. Let it ask its clarifying questions and reach the first approval gate. Approve in chat.

**If it is slow or the model rushes:** open `examples/QZD-102/reference/requirements.md` and `design.md` instead.

### 4. The guard (1 min, no credits)

In the terminal:

```
bun .kiro/tools/qz-platform-guard.ts --explain "git push origin main"
bun .kiro/tools/qz-platform-guard.ts --explain "npm install express"
bun .kiro/tools/qz-platform-guard.ts --explain "cat ~/.aws/credentials"
```

> "Same rules run on every agent tool call, before it executes. The second one is a team rule: this app has no dependencies, so adding one is a person's decision. Every decision goes into a hash-chained audit log."

Optional live: ask the agent in chat to push the branch; it is refused with the rule id.

### 5. Test engineering (3 min, no credits)

```
bun .kiro/tools/qz-ta.ts pipeline .kiro/knowledge/qz-demo-shared/requirements/QZD-102-sla-breach-flags.md --repo apps/defect-intake --allow-open-questions --out-dir qz-ta-out
```

Open in order: `qz-ta-out/test-basis-questions.md` (it asks who may call the API, which the story never said), `qz-ta-out/test-cases.md` (15 cases by technique, each step bound to the existing suite where possible), `qz-ta-out/coverage.md` (every criterion covered), `qz-ta-out/dashboard.html`.

> "This is our QE heritage as code. No model involved: same story, same cases, every time."

The same outputs are in `examples/QZD-102/test-automation/`.

### 6. The built feature (2 min, no credits)

```
node demo/qzd102.js apply
cd apps/defect-intake
npm test          # 26 pass
npm start
```

Refresh the browser: "SLA breached · 8h over" and "Due soon" badges, red row edge, the "Response SLA" filter.

### 7. The compliance gate (1 min, no credits)

From the workspace root:

```
bun .kiro/tools/qz-platform-compliance.ts
bun .kiro/tools/qz-platform-audit.ts verify
```

> "COMPLIANT 6/6: audit chain intact, framework unchanged, no policy hits in the diff, contracts valid, policy valid, doctor green. That's evidence, not a promise, and the same command runs in CI."

### 8. Close (1 min)

> "AWS's method, our engineering on top, your knowledge inside it. In your environment we'd connect Jira, Confluence and GitLab behind the same commands and run a pilot with one team."

## If something goes wrong

| Problem | Do this |
|---|---|
| `/aidlc` slow, wandering or out of credits | Switch to `examples/QZD-102/reference/` and keep going |
| Hooks cannot find bun on Windows | Restart Kiro after installing bun so the PATH is picked up; the terminal commands still work |
| App port busy | `set PORT=3100` (PowerShell: `$env:PORT=3100`) then `npm start` |
| Anything else | Backup recording |

After the demo: `node demo/qzd102.js reset` and delete `qz-ta-out/`.
