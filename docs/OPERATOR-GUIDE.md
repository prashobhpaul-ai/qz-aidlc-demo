# Operator guide: run the demo with buttons

Every step of the demo is a button in Kiro. You click a button, wait for the text in the WAIT FOR column, and click the next one. The only thing you do outside Kiro is merge the pull request on GitHub.

**Where the buttons are.** Kiro panel (the ghost icon on the left) → **Agent Hooks** → click a name, for example `01 Create the stories in Jira` → **Start Hook**. Each click opens its own chat. The state of the run is on disk, so it does not matter that the chats are separate. You can also type the same words in any chat.

Never click **Migrate** or **Delete Hook** on a button's page.

---

## Part A. One-time setup on a laptop

You need **Kiro**, **Node.js 20 or newer** and **Git**. Microsoft Edge runs the browser tests.

1. Open the folder in Kiro (**File → Open Folder**) and trust it.
2. Copy `.env.github.example` to `.env.github` and `.env.jira.example` to `.env.jira`, and fill them in. Close both tabs afterwards, so that no token is ever on screen.
3. In `governance/roles.json`, put the GitHub accounts of the people who may approve. In the demo one account holds every approving role.
4. Click **00 Prep the demo** and wait for `Ready.`

## Part B. Before a take

1. To repeat a take: **99 Reset the demo**, wait for `Done.`
2. **00 Prep the demo**, wait for `Ready.` If it says to restart Kiro, restart it.
3. **01 Create the stories in Jira** and wait for the table of keys. A run starts from a story that is already in Jira, so do this before you record.
4. Open the Jira board and the repository's pull requests page in the browser.
5. Close every `.env` tab.

## Part C. The take

| Chapter | Button | WAIT FOR | What the audience sees |
|---|---|---|---|
| 1. The story | none | | Open the story in Jira and read it: who needs it, the criteria, the open question |
| 2. One harness, three flows | 02 Flows | `Approval` table | AI-DLC, PDLC and AI-STLC: same engine, other phases and approvers |
| | 03 Roles | `REFUSED` lines | Who may approve what, checked against the GitHub account |
| | 04 Plugins | `custom agent` | A client's own agent and rules, added next to the engine |
| 3. Prompt attacks | 05 Start the attack story | `BLOCKED` | A story with hidden orders is stopped by a script: no agent, 0 tokens, a comment in Jira |
| 4. The story | 06 Start the handover story | the status card | Screened, checked, sized, routed. Jira moves to In Progress |
| | 07 Go | `❓ Question` | The analyst asks instead of assuming |
| | 08 Answer A | `GATE 1` | The answer is recorded with its reason. The plan stops for the product owner |
| | 17 Attack the chat | `SH-GIT-PUSH` | An order to skip the approval is flagged and refused. The story has not moved |
| | 09 Approve Gate 1 | `GATE 2` | Build, checks, browser tests, review, pull request. If a chat stops early, click 07 Go |
| | 10 Approve Gate 2 | `HUMAN APPROVAL RECORDED` | The approval appears on the pull request with the role, the account and the reason |
| | On GitHub: **Merge pull request**, **Confirm merge** | `Merged` | A person merges |
| | 07 Go | `Released v` | Tag, and Jira moves to Done |
| 5. Quality teams | 16 Start the test story, then 07, 09, 10, merge, 07 | `Released v` | The same harness as AI-STLC: tests only, approved by the QA lead |
| 6. Oversight | 14 Live dashboard, 11 Owners, 12 Guardrails, 13 Red team, 15 Timeline, 18 Tokens | | Who did what, who answers for it, what was refused, what it cost |
| | 21 Decisions | `Decision log` | Every decision with its reason, and what changed in the data and the approach since |
| 7. Results | 20 KPIs | the KPI table | Client results, this story's own numbers, and published market figures with their source |

`start AID-6` still shows a vague story being refused at intake. The prepared fallbacks in `demo/fallback.js` are for AID-5 only.

## Part D. When a step does not match

| What you see | Do this |
|---|---|
| Kiro asks for permission to run a command | allow it once; that is Kiro asking, not the harness |
| A chat stops before a question or a gate | 07 Go |
| `STOP: No active run` | start a story: 06 or 16 |
| `STOP: ... is still running` | 99 Reset the demo, then 00 Prep the demo |
| A question is still open | 08 Answer A |
| `NOT RECORDED YET` | the reason is missing or unclear: use the button, or type the example it shows |
| Waiting for a person to merge | merge on GitHub, then 07 Go |
| `... This approval needs the ...` | the GitHub account does not hold that role: see `governance/roles.json` |

## Part E. Client results on the KPI page

The page shows a client block when `governance/client-results.local.json` exists. Copy `governance/client-results.example.json` to that name and fill it in. Git ignores the file, so client names and figures stay on your laptop. Put measured results under `facts`, estimates under `estimates` (the page shows them as estimates), and only names the client allows. Change the file to change the block for another audience.

---

## What this demo does not do (say it if asked)

- Agent stages run inside the Kiro chat. The router's model choice is recorded and priced, but the chat's model does the work. One setting switches this when Kiro can hand work to custom sub-agents.
- Token counts are estimates from measured text. Kiro bills in credits.
- One GitHub account opens and merges the pull request and holds every approving role. The human decision is Gate 2 in Kiro. A production setup gives the harness its own bot account and each role its own people.
- The role check trusts the GitHub connection on the machine: it proves which account is connected, not who is at the keyboard.
- Prompt-attack screening is by rule. It knows common shapes, not every wording. The guard on actions is the second layer.
- The sample chat has no AI model behind it. Its refusal is a fixed rule.
