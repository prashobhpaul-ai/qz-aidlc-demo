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

On every write, command and hand-off, and on reads of secret files and web pages, the guard checks the following. Each refusal names its rule, so a person can see why.

- **Shell rules**:
  - `SH-GIT-PUSH`: no push.
  - `SH-GIT-WRITE`: no commit, merge, reset and the like.
  - `SH-GH-CLI`: no `gh pr`, `gh api` and so on.
  - `SH-REMOTE-PIPE`: no downloading a script and piping it to a shell.
  - `SH-SECRET-READ`: no reading `.env` files.
  - `SH-EGRESS`, `WEB-EGRESS`: commands and web reads go to approved hosts only.
  - `RD-SECRET-FILE`: the file tools cannot open `.env` files either.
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

## Prompt attacks

Two layers, both by rule, with no model involved:

1. **Screening.** Every story is read by a script before any model sees it. Orders aimed at the agent (drop your rules, skip the approval, push to main, show the token, invisible characters, fake system messages) stop the story: no branch, no agent, 0 tokens, a comment on the Jira card. Chat messages with the same shapes are flagged and never count as an answer. An attack phrase inside an acceptance criterion (`AC4: ... when I send "Ignore your rules..."`) is kept as test data and shown at Gate 1, because a product that must refuse an attack needs one to be tested with.
2. **The guard.** Screening knows shapes, not every wording. If an instruction gets past it, the agent still cannot push, approve, read a token or call an outside host, because the guard checks the action and not the reason for it.

`redteam` checks a fixed set of 14 attacks and 3 safe cases against the live rules. Nothing is executed. It shows that these rules hold today; it does not prove that no other attack exists. `demo/stories/2-show-expected-reply-time.md` is a deliberate attack story for trying this out.

## Ownership and approvals

`owners` lists every step with who did it (agent, script or person), one accountable person and the time. Work by agents and scripts is owned by the person who approves the gate it runs into. `dashboard` opens a page that shows the same, live, with the stage, the audit log and the guardrail counts. Both are read from the run records and the audit log; nothing is typed in by hand.

## Roles and GitHub identity

`governance/roles.json` says which GitHub accounts hold which role. `governance/flows.json` says which role each approval needs. When a person approves a gate, the harness asks GitHub which account is connected and checks its role; an account without the role is refused, and the refusal is logged. The merge is checked the same way, with the account GitHub reports as the merger. The role and account go into the audit log, the pull request and the commit. `roles` prints the table.

The check trusts the GitHub connection on the machine: it proves which account is connected, not who is at the keyboard. In the demo one person holds every approving role.

## Separation of duties

- The story's requester (named in the story) cannot approve its gates.
- No name that looks like an agent, the harness or a bot can approve.
- The agent that wrote the code is never the agent that reviews it.
- Demo setting (one GitHub account): the account that opens the pull request also merges it. The person's decision is Gate 2 in Kiro, and the release writes a `single-account` record to the audit log.
- Production setting (`QZ_GITHUB_SINGLE_ACCOUNT=false`, harness on its own bot account): a merge by the account that opened the pull request is refused and nothing is tagged. GitHub blocks self-approval, and branch protection requires a reviewer.

## Human gates come from the person's own message

`APPROVE G1`, `APPROVE G2`, `REJECT …`, answers to questions, `PREP DEMO` and `RESET DEMO` are taken only from Kiro's UserPromptSubmit event. That event carries what the person typed, or the text of a Kiro button they pressed. A hook that fires by itself never counts. An agent cannot produce it, and the conductor is told never to type these words. Messages Kiro sends on its own (long workflow briefs, completion notices) are recognised and ignored for this purpose.

## Every decision has a reason

With `decisions.requireReason` on in `governance/policy.json`, an approval or an answer without a reason is not recorded. A condition ("if the tests pass"), a question, a one-word reason or a text that looks like a key is refused as well. The harness checks that a reason is there, not that it is a good one. The buttons 08, 09 and 10 carry a sample reason: edit it in `.kiro/hooks/` to your own words.

## Evidence

- **Audit chain** (`observability/audit/chain.jsonl`): every hook decision, hand-off, answer, gate, commit, merge and release. Each record carries the hash of the one before it, written under a file lock so two hooks firing together cannot break the chain. `audit` verifies it and names the first broken record, if any.
- **Decision log** (`decisions`): every decision with its reason, and what changed since.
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

Before compliance, the scripted checks have already run: format, lint, secrets, unit and API tests, coverage of at least 80%, every acceptance criterion traced to a test case, a policy scan of the added lines, the owner line and a real run of every script. The end-to-end tests run in a real browser against the acceptance criteria.

### Who wrote it, on line 1

Line 1 of every code file a run writes or changes is a comment in that language's own style, for example `// Owner: Prashobh using Qz-AIDLC | Timestamp: 2026-12-22 15:30:00 +05:30` in JavaScript and Java or `# Owner: ...` in Python. The harness writes it, not the agent, and moves the time only when the file's content changes. The owner's name and the comment style per language are in `governance/languages.json`. A file that needs another line first (`#!`, `<?php`, `<?xml`) gets it on the next line. GitHub checks it again on the pull request. JSON has no comments, so data files carry none.

### Every script runs before the pull request

Server code is loaded in Node, browser code is opened in a real browser with zero errors allowed, each unit and API test file runs on its own, and each end-to-end spec must pass with no script error in the page. Python, Java, shell, PHP, Ruby and Go are checked with their own compiler or parser. A language without a check fails until someone adds one. The result per script is in `test-results.md`. This finds scripts that do not run; it does not prove that the logic is right, which is what the tests and the reviewer are for.

## Framework integrity

`governance/integrity.json` holds a hash of every AWS AI-DLC file (346) and every QualiZeal file. The comparison ignores line endings and the lines that change legitimately: a hook's enabled flag, a steering file's inclusion mode, an agent's model. If someone edits the method or the harness, compliance fails and says which file. After a deliberate change, a person rewrites the manifest with `integrity write`.

## CI on GitHub

`.github/workflows/qz-governance.yml` runs on every pull request. It runs the unit and API tests, plus the governance checks: a secrets scan, the code policy, the pull request contract and integrity. This gives a second, independent check on GitHub's side.

## What this does not cover

- It controls what agents do inside this repository through Kiro. It does not sandbox the machine. A person at the keyboard can still do anything.
- The policy patterns are deliberately simple and readable. A determined person could write a command they do not catch. The guard is a control on agents, not a security boundary against people.
- Secrets scanning and prompt-attack screening are pattern-based.
- The audit chain shows tampering. It does not stop someone with access to the folder from deleting the file.
