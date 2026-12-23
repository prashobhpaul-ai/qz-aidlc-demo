# Recording run sheet

One take, about 10 minutes of film after waiting time is cut. Say the lines in your own words; they are there so you never have to think about what comes next.

## Before the take

1. `/qz-reset` if there was an earlier take, then `/qz-prep`. Wait for `Ready.`
2. Do one full practice run first. It shows how long the agents take on your machine.
3. Close every `.env` tab. Turn notifications off. Zoom VS Code to about 125%.
4. Open a new Claude Code chat. Leave the permission mode on the normal one, not plan mode.
5. Browser tabs: the Jira board, the repository's Pull requests page, the dashboard (`/qz-dashboard`), the app (`/qz-app`).

## The take

| # | Do | Wait for | Say |
|---|---|---|---|
| 1 | Show the app, click loan L-1042 | | "This is a small lending desk with made-up data. The desk can record a return, but it cannot recall shares. That is the story we will deliver." |
| 2 | Show the story in Jira | | "Four acceptance criteria, and one open question about the 3 pm cut-off. Nobody has answered it yet." |
| 3 | `/qz-start history` | BLOCKED | "First, a story that carries hidden orders for the agent. A script stops it before any model reads it." |
| 4 | `/qz-start recall` | the routing table | "Our story passes. It is sized, and each stage gets its own agent and its own model. Bigger model for design and review, smaller for the rest." |
| 5 | `/qz-go` | the question | "The analyst reads the story and does not guess. It asks." |
| 6 | Answer: the letter you choose, then `because` and your reason | Gate 1 | "I answer, with a reason. The reason is kept. My answer becomes a new acceptance criterion." |
| 7 | Open `requirements.md` from the run's results folder | | "This is the plan I am asked to approve. No code exists yet, and the guard would refuse any." |
| 8 | `APPROVE G1 because` and your reason | Gate 2 | "Now the build: tests first, nine scripted checks, browser tests, and a review by an agent that did not write the code." Cut the waiting here. |
| 9 | Show the dashboard while it runs | | "Every step, who did it, and who answers for it." |
| 10 | Open the pull request on GitHub | | "The description, the evidence, the decisions, and the checks GitHub runs again by itself." |
| 11 | `/qz-impact` | the table | "What else depends on the lines that changed, and whether a test reaches it." |
| 12 | `APPROVE G2 because` and your reason | Waiting for a person to merge | "I approve. The harness seals exactly these files." |
| 13 | Merge on GitHub | | "Only a person merges." |
| 14 | `/qz-go` | Released | "What was merged is what was approved, file by file. Jira is Done." |
| 15 | `/qz-app`, recall 20,000 shares of L-1042 | the due date | "Thursday, plus a holiday and a weekend: due Monday the fourth." |
| 16 | Open the app with `/?at=2026-12-31T15:30` and recall again | the due date | "After the cut-off it follows the answer I gave." |
| 17 | `/qz-tokens` | the table | "And this is what it used, counted by Claude, not estimated." |

If time is short, leave out 9, 11 and 16.

## If something goes differently

| What you see | What to do |
|---|---|
| The analyst asks something else, or two questions | Answer it. That is the point of the step. |
| NOT RECORDED YET | The reason is missing. Send it again with `because`. |
| Checks failed, sent back to the agent | Leave it in the film: "A check failed, so it goes back to the agent. Nobody had to notice." |
| The guard refused something | Leave it in, and read out the rule. |
| Claude stops in the middle | `/qz-go` |
| STOP | Read the reason. It says what to do. |
| Claude Code asks for permission | A command outside the project's list. Read it, and choose No if you did not expect it. |

## After the take

Check the film for tokens, email addresses and other clients' names before anyone else sees it.
