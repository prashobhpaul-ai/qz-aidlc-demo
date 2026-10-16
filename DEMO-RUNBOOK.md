# Demo runbook

The step-by-step script is in [DEMO-SCRIPT.md](DEMO-SCRIPT.md): every line to type in the Kiro chat, every click in the console, and the answers for the usual client questions.

What the demo shows, end to end:

1. A Jira story is pulled into the QualiZeal harness (work-tracker adapter).
2. A readiness check sends vague stories back before any agent runs.
3. A script routes the story to a tier and a model per stage.
4. Agents write requirements, code and test scripts; scripts check every step.
5. A person approves the plan (G1). Agents cannot approve.
6. The harness commits to a feature branch and opens a merge request (source-control adapter, real git).
7. A person approves (G2) and merges. Agents cannot merge or push.
8. The harness tags the release, redeploys the app and closes the Jira story.
9. Every handoff is in `observability/<run>/`, every deliverable in `results/<run>/`, one trace id across both. The console at http://localhost:3300 shows all of it live.
