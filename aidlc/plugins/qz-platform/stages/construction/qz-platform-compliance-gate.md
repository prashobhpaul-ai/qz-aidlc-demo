---
slug: qz-platform-compliance-gate
name: QualiZeal Platform Compliance Gate
plugin: qz-platform
phase: construction
execution: CONDITIONAL
condition: Execute after build-and-test for every change that will become a merge request; skip for spikes and proofs of concept that are not merged.
lead_agent: aidlc-devsecops-agent
support_agents:
  - aidlc-compliance-agent
mode: inline
produces:
  - qz-platform-compliance-report
consumes: []
requires_stage:
  - build-and-test
sensors:
  - required-sections
  - qz-platform-contracts
  - qz-platform-compliance
scopes:
  - enterprise
  - feature
  - mvp
inputs: The git working tree, the intent record (contract JSON files), the audit chain, the integrity manifest, the policy in force
outputs: qz-platform-compliance-report.md (under this stage's record dir, engine-resolved)
---

# QualiZeal Platform Compliance Gate

MANDATORY: Follow stage-protocol.md for approval gates, question format, and completion messages.

This stage proves, by code rather than by opinion, that a change respects the
platform guardrails before a person opens the merge request: the audit chain is
intact, no framework file was altered, no secret, personal data, production host or
prompt-injection text was added, every handoff contract validates against its schema,
and the plugin doctor is healthy. The same command runs in the GitLab CI job, so the
pipeline re-checks what the agent reported.

## Steps

### Step 1: Load Agent Personas

Load aidlc-devsecops-agent persona from `agents/aidlc-devsecops-agent.md` and knowledge from `{{HARNESS_DIR}}/knowledge/aidlc-devsecops-agent/`.
Load aidlc-compliance-agent support persona from `agents/aidlc-compliance-agent.md`.
Read `{{HARNESS_DIR}}/knowledge/qz-platform-shared/guardrails.md` for what each check means.

### Step 2: Run the compliance command

```bash
bun {{HARNESS_DIR}}/tools/qz-platform-compliance.ts --markdown
```

Write the output verbatim as `qz-platform-compliance-report.md` under this stage's
record directory. Do not edit the result table; append notes below it.

### Step 3: Read the result

- **COMPLIANT** — go to Step 5.
- **NOT COMPLIANT** — for each failed check, read the evidence block in the report:
  - `guard-diff`: remove the offending line (secret, personal data, production host,
    MCP configuration, injection text). Never add a placeholder that hides it.
  - `contracts`: fix the contract JSON file named, re-run its producer stage if the
    content is wrong, then re-run this command.
  - `audit-chain` or `integrity`: stop. These mean a record was edited or a framework
    file was changed; tell the person and do not attempt to repair the chain or the
    manifest yourself.
  - `policy` or `doctor`: the installation is damaged; tell the person to re-run
    `bun aidlc/plugins/qz-platform/install.ts`.

### Step 4: Re-run after fixes

Repeat Step 2 until the result is COMPLIANT or a check is one you must not repair.
Record every re-run under `## Re-runs` in the report with the time and what changed.

### Step 5: Approval gate

Present the result table to the person. Ask for explicit approval before marking the
stage complete. A NOT COMPLIANT result can only be accepted by a person, who records
the reason under `## Accepted exceptions` in the report.

### Step 6: Completion

Report completion per stage-protocol.md. The report is consumed by the merge request
pipeline (`qz-platform.gitlab-ci.yml`), which runs the same command again.
