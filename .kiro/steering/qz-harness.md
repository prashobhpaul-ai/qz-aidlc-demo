---
inclusion: always
description: How the QualiZeal harness runs a work item in this workspace - folders, stages, gates, what agents may and may not do.
---

# QualiZeal harness rules

- **Two folders.** Every handoff, trace, gate decision and credit ledger goes to `observability/<run>/`. Every deliverable (requirements, design, code, test cases, scripts, reports) goes to `results/<run>/` and the app under `apps/`. Nothing else is a valid place for stage output.
- **One trace id per run.** `node harness/run.js status` shows it. Put it in commit messages as `Trace: <id>`.
- **Stages are fixed** in `harness/harness.json`. A model runs only the stages the router marked `model`; everything else is a command. Do not run a command stage "by hand" in chat.
- **Finish a model stage** with `node harness/run.js done <stage> "<summary>" --turns <n>`. Then stop. `node harness/run.js next` says what comes next.
- **Gates are human-only.** `gate approve` is refused for the requester and for agent identities. Never run it.
- **Jira and source control go through the harness.** Stories are pulled and moved by the work-tracker adapter; the harness commits to the feature branch, opens the merge request, and tags the release. Agents never run git write commands, never write `integrations/`, never call the console's approve/merge endpoints. A person approves (G2) and merges.
- **Tool tiers.** Tier 0 read, tier 1 sandbox edits and test runs, tier 2 shared systems (logged), tier 3 push/merge/deploy/delete (a person). The qz-platform guard enforces this on every call.
- **Knowledge.** `node harness/run.js knowledge find|tag|scope` to read; `knowledge propose` to suggest. `knowledge/records/` is never edited by an agent.
- **No external services.** No MCP servers, no Jira, Confluence, GitHub or model APIs from application code.
