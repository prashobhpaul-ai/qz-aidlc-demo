---
slug: qz-test-automation-suite-assembly
name: Test Suite Assembly
plugin: qz-test-automation
phase: construction
execution: ALWAYS
condition: Always executes in the qz-test-automation-intelligent scope after test design — assembles smoke, regression, risk and change suites from the approved cases and the existing suite.
lead_agent: aidlc-quality-agent
support_agents:
  - qz-test-automation-designer-agent
mode: inline
produces:
  - qz-test-automation-suite-plan
consumes:
  - artifact: qz-test-automation-test-design
    required: true
requires_stage:
  - qz-test-automation-test-design
sensors:
  - required-sections
scopes:
  - qz-test-automation-intelligent
inputs: The approved case set, the suite inventory, the test history (if any) and the changed files (if any)
outputs: qz-test-automation-suite-plan.md (under this stage's record dir, engine-resolved) plus test-suites.json, test-suites.md and impact.json under <record>/qz-test-automation/
---

# Test Suite Assembly

MANDATORY: Follow stage-protocol.md for approval gates, question format, and completion messages.

## Steps

### Step 1: Load Agent Personas

Load aidlc-quality-agent and qz-test-automation-designer-agent personas from `agents/` and knowledge from `{{HARNESS_DIR}}/knowledge/qz-test-automation-shared/`.

### Step 2: Change impact (when there is a code change)

```bash
bun {{HARNESS_DIR}}/tools/qz-ta.ts impact --base <base-branch> --repo <application-repo>
```

Skip when the work item has no code change.

### Step 3: Assemble suites

```bash
bun {{HARNESS_DIR}}/tools/qz-ta.ts suite
bun {{HARNESS_DIR}}/tools/qz-ta.ts validate <record>/qz-test-automation/test-suites.json
bun {{HARNESS_DIR}}/tools/qz-ta.ts export
```

Each suite has members, a runtime estimate, a budget and the exact command for the suite's runner and CI. Flaky tests from history are held out and listed.

### Step 4: Stage artifact

Write `qz-test-automation-suite-plan.md` with sections `## Suites` (name, members, minutes, command), `## Held out` (flaky, manual), `## Change impact`.

### Step 5: Approval gate

The person approves the suites (or adjusts budgets) at the gate.

### Step 6: Completion

Report completion per stage-protocol.md.
