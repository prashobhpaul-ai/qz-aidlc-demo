# Integrations (adapters)

The harness talks to the team's tools through two adapters with a fixed interface. This demo ships local stand-ins so it runs on a laptop with no connections; a client deployment swaps the backend, not the harness.

| Adapter | Interface | Demo backend | Client backend |
|---|---|---|---|
| Work tracker (`harness/lib/tracker.js`) | get, list, transition, comment, link | Jira Cloud when `.env.jira` exists (`harness/lib/jira-cloud.js`, REST v3); otherwise `jira-local/issues.json` | Jira Cloud / Data Center with a service account, Azure Boards |
| Source control (`harness/lib/scm.js`) | startBranch, openMergeRequest, diff, approve, merge, release | real git in this repo + `scm-local/merge-requests.json` | GitHub, GitLab, Bitbucket (API); branch, commit and tag stay git |

Rules that do not change with the backend:
- The harness (not an agent) moves the story and opens the merge request, under a service identity (`qualizeal-harness[bot]`).
- Approving and merging are human-only. The guard blocks agents from `git merge`, `git tag`, the console's approve/merge endpoints and from writing these files.
- Every call is recorded in the run's trace (`observability/<run>/trace.jsonl`).

## Connecting a real Jira (Cloud)

1. Create an API token at https://id.atlassian.com/manage-profile/security/api-tokens.
2. Create `.env.jira` in the repository root (it is git-ignored; the guard blocks agents from reading it):

```
JIRA_BASE_URL=https://<site>.atlassian.net
JIRA_EMAIL=<token owner's email>
JIRA_API_TOKEN=<token>
JIRA_PROJECT=<project key>
```

3. `node harness/run.js jira check` (connection, project, statuses), then `node harness/run.js jira seed` (creates the three demo stories and maps WI-201/WI-202/WI-999 to the real keys).

The harness then pulls the story from Jira, writes it out as `work-items/<KEY>.md` for the readiness check, moves it (To Do -> In Progress -> In Review -> Done, matched by status name), comments at every step and adds web links to the merge request and the release. `node demo/reset.js` deletes exactly the comments and links the harness added and moves the stories back to To Do. Delete or rename `.env.jira` to go back to the local stand-in. The WI-201 reference replay always uses the local stand-in.

Demo shortcut to name honestly: the token is a person's token, so comments show that person as author (prefixed "QualiZeal harness —"). In production the harness uses its own service account.
