# Governance, security and safety

## Tiers of action

| Tier | What | Who |
|---|---|---|
| 0 | Read | any agent |
| 1 | Write inside the current stage's scope | the agent assigned to that stage |
| 2 | Harness actions: branch, commit, push a feature branch, open a pull request, move Jira | the harness only |
| 3 | Approve a gate, answer a question, push main, merge, release, reset | people only |

`governance/policy.json` holds the rules. The guard hook applies them to every agent tool call before it runs.

## The guard

On every write, command and hand-off, the guard checks the following. Each refusal names its rule, so a person can see why.

- **Shell rules**:
  - `SH-GIT-PUSH`: no push.
  - `SH-GIT-WRITE`: no commit, merge, reset and the like.
  - `SH-GH-CLI`: no `gh pr`, `gh api` and so on.
  - `SH-REMOTE-PIPE`: no downloading a script and piping it to a shell.
  - `SH-SECRET-READ`: no reading `.env` files.
  - `SH-DESTRUCTIVE`: no recursive deletes of the repository or the disk.
  - `QZ-HUMAN-ONLY`: no gate, answer, merge or reset commands.
  - `QZ-TAMPER`: no changing the harness's own records or configuration.
- **Write rules**:
  - `WR-PROTECTED`: agents never change `.kiro/`, `harness/`, `governance/`, `plugins/`, `observability/`, `integrations/` or `.env` files.
  - `WR-SECRET-FILE`: and never write secrets. The text being written is scanned for keys and tokens.
- **Run rules**:
  - `QZ-NO-ACTIVE-STAGE`: no writes when no stage is with an agent.
  - `QZ-STAGE-SCOPE`: a stage writes only where it may (the developer cannot touch the end-to-end tests, the reviewer cannot touch code).
  - `QZ-ASSIGNED-AGENT`: only the agent the router chose is delegated to.
  - `QZ-PLAN-NOT-APPROVED`: no Construction writes before Gate 1.
  - `QZ-WAIT-FOR-ANSWER`: nothing changes while a question is open.

A refused call never runs (exit 2 from the PreToolUse hook). The reason is shown in the chat and written to the audit log. `node harness/run.js guard push` (or `merge`, `commit`, `approve`, `secret`, `pipe-script`, `edit-policy`) shows the verdict for a named example.

## Separation of duties

- The story's requester (its Jira reporter) cannot approve its gates.
- No name that looks like an agent, the harness or a bot can approve.
- The agent that wrote the code is never the agent that reviews it.
- Demo setting (one GitHub account): the account that opens the pull request also merges it. The person's decision is Gate 2 in Kiro, and the release writes a `single-account` record to the audit log.
- Production setting (`QZ_GITHUB_SINGLE_ACCOUNT=false`, harness on its own bot account): a merge by the account that opened the pull request is refused and nothing is tagged. GitHub blocks self-approval, and branch protection requires a reviewer.

## Human gates come from the person's own message

`APPROVE G1`, `APPROVE G2`, `REJECT …`, answers to questions, `PREP DEMO` and `RESET DEMO` are taken only from Kiro's UserPromptSubmit event. That event carries what the person typed. An agent cannot produce it, and the conductor is told never to type these words. Messages Kiro sends on its own (long workflow briefs, completion notices) are recognised and ignored for this purpose.

## Evidence

- **Audit chain** (`observability/audit/chain.jsonl`): every hook decision, hand-off, answer, gate, commit, merge and release. Each record carries the hash of the one before it, written under a file lock so two hooks firing together cannot break the chain. `audit` verifies it and names the first broken record, if any.
- **Timeline** (`timeline`): the run's events in order, with who did what on which model.
- **Hand-off ledger** (`observability/runs/<run>/handoffs/`): one record per stage with its inputs, outputs and agent.
- **Deliverables** (`results/<run>/`): requirements, test cases, traceability, test results, diff, review notes, pull request description and comment. They are committed with the change, so they travel with the pull request.

## Compliance before any pull request

The compliance stage runs 7 checks. A failure stops the pull request.

1. The audit chain is intact.
2. People passed the gates, from their own messages.
3. The required stages are done, and the checks and tests passed.
4. The evidence is complete: the deliverables and a token record for every agent stage.
5. Framework integrity: AWS AI-DLC and QualiZeal files match the hash manifest.
6. Policy held: no secrets or policy hits in the change. Guard refusals are counted.
7. Separation of duties held.

Before compliance, the scripted checks have already run: format, lint, secrets, unit and API tests, coverage of at least 80%, every acceptance criterion traced to a test case, and a policy scan of the added lines. The end-to-end tests run in a real browser against the acceptance criteria.

## Framework integrity

`governance/integrity.json` holds a hash of every AWS AI-DLC file (346) and every QualiZeal file (44). The comparison ignores line endings and the lines that change legitimately: a hook's enabled flag, a steering file's inclusion mode, an agent's model. If someone edits the method or the harness, compliance fails and says which file. After a deliberate change, a person rewrites the manifest with `integrity write`.

## CI on GitHub

`.github/workflows/qz-governance.yml` runs on every pull request. It runs the unit and API tests, plus the governance checks: a secrets scan, the code policy, the pull request contract and integrity. This gives a second, independent check on GitHub's side.

## What this does not cover

- It controls what agents do inside this repository through Kiro. It does not sandbox the machine. A person at the keyboard can still do anything.
- The policy patterns are deliberately simple and readable. A determined person could write a command they do not catch. The guard is a control on agents, not a security boundary against people.
- Secrets scanning is pattern-based.
