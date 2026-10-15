---
slug: qz-test-automation-automation
name: Test Automation
plugin: qz-test-automation
phase: construction
execution: ALWAYS
condition: Always executes in the qz-test-automation-intelligent scope after suite assembly — writes the approved automation candidates as code into the existing suite and proves it with a real run.
lead_agent: aidlc-quality-agent
support_agents:
  - qz-test-automation-automation-agent
  - qz-test-automation-reviewer-agent
mode: inline
produces:
  - qz-test-automation-automation-report
consumes:
  - artifact: qz-test-automation-suite-plan
    required: true
requires_stage:
  - qz-test-automation-suite-assembly
sensors:
  - required-sections
  - qz-test-automation-spec-lint
scopes:
  - qz-test-automation-intelligent
inputs: The approved case set and suites, the automation suite next to .kiro
outputs: qz-test-automation-automation-report.md (under this stage's record dir, engine-resolved), spec files in the automation suite, test-plan.json, spec-lint.json, the run report
---

# Test Automation

MANDATORY: Follow stage-protocol.md for approval gates, question format, and completion messages.

## Steps

### Step 1: Load Agent Personas

Load aidlc-quality-agent and qz-test-automation-automation-agent personas from `agents/` and knowledge from `{{HARNESS_DIR}}/knowledge/qz-test-automation-shared/` and `{{HARNESS_DIR}}/knowledge/qz-test-automation-automation-agent/`.

### Step 2: Skeletons and plan

```bash
bun {{HARNESS_DIR}}/tools/qz-ta.ts scaffold
```

The test plan lists the only spec files that may be written. Present it; continue after the person approves it.

### Step 3: Write the tests

Copy each skeleton to its path in the suite and fill every TODO with the suite's own code. Then:

```bash
bun {{HARNESS_DIR}}/tools/qz-ta.ts spec-lint <spec files>
```

Repeat until 0 errors. Run the suite's type check.

### Step 4: Run

Run through the suite's own scripts on the approved runner with a JSON reporter (for example `PLAYWRIGHT_JSON_OUTPUT_NAME=<record>/qz-test-automation/runs/<name>.json npx playwright test <specs> --project=<project> --reporter=json,line`). If the run cannot happen here (no runner, no environment access), stop and say so; never describe a run that did not happen.

### Step 5: Stage artifact

Write `qz-test-automation-automation-report.md` with sections `## Specs written`, `## Spec checks` (spec-lint result), `## Run` (command, report path, counts exactly as reported), `## Open items`.

### Step 6: Independent review and approval

As the qz-test-automation-reviewer-agent, compare each script's assertions with the approved expected results and add findings under `## Reviewer Notes`. The person approves at the gate; the engineer pushes the branch and opens the merge request.

### Step 7: Completion

Report completion per stage-protocol.md.
