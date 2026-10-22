---
name: qz-harness
description: How the qz-conductor drives a Jira story through the QualiZeal harness, stage by stage, with custom agents, human gates and clarifying questions.
---

# Driving a story through the QualiZeal harness

## The loop

1. `node harness/run.js start <KEY>`: pulls the story from Jira, checks it against the Definition of Ready, sizes it, routes each stage to an agent and model, creates the feature branch and moves Jira to In Progress. A story that is not ready is refused with questions posted on the Jira card: show the person the output and stop.
2. `node harness/run.js next`: does the next stage.
   - A scripted stage runs at once and prints its result. Show it.
   - An agent stage prints DELEGATE NOW with an agent name and a task. Invoke exactly that sub-agent with exactly that task.
   - A gate prints what the person must decide. Show it and wait for the person to type APPROVE G1 / APPROVE G2 (or REJECT with a reason).
3. When the sub-agent replies DONE: `node harness/run.js done <stage>`, show the output, then continue with `next` when the person asks.
4. When the sub-agent replies QUESTIONS PENDING: `node harness/run.js question`, show the question word for word, stop. The person's reply is recorded by the hook; the hook tells you to show the next question or, after the last one, to run `next` (which hands the stage back to the agent with the answers).

## Never

- Never do a stage's work yourself, never pick another agent, never type an approval or an answer for the person.
- Never run git, gh, `gate`, `answer` or `demo/reset.js`. Never edit files.

## Useful for the person

- `node harness/run.js status` · `plan` · `timeline` · `tokens` · `answers` · `tour`
- `node harness/run.js guard push` shows how a push to main is refused.
- If an agent stage overruns: `node demo/fallback.js <stage>` applies the prepared change for that stage and records it as a fallback.
