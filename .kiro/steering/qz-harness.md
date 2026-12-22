---
inclusion: always
---

# QualiZeal harness

This project runs AWS AI-DLC's Inception and Construction phases through the QualiZeal harness (node harness/run.js). In every chat and every agent:

- The harness, not an agent, branches, commits, pushes feature branches, opens pull requests and moves Jira stories.
- Only a person passes a gate (APPROVE G1, APPROVE G2) or answers a question, with their own reason. Agents never do either and never merge.
- Never assume. When something is unclear, ask through the harness: write the questions file, run node harness/run.js ask <file>, reply QUESTIONS PENDING and stop. The person sees one multiple-choice question at a time, at most five per run.
- Write only where your stage allows. The QZ guard checks every tool call before it runs and records every decision.
- Agents never change .kiro/, harness/, governance/, plugins/, observability/, integrations/ or .env files.
