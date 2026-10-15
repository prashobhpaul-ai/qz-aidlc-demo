---
slug: qz-test-automation-run-insights
name: Test Run Insights
plugin: qz-test-automation
phase: construction
execution: CONDITIONAL
condition: Executes after test automation when a run report exists — explains the run, proposes heals for test-side failures, drafts defects for product-side failures, and updates the success measures.
lead_agent: aidlc-quality-agent
support_agents:
  - qz-test-automation-triage-agent
mode: inline
produces:
  - qz-test-automation-run-report
consumes:
  - artifact: qz-test-automation-automation-report
    required: true
requires_stage:
  - qz-test-automation-automation
sensors:
  - required-sections
scopes:
  - qz-test-automation-intelligent
inputs: A Playwright JSON report or an Allure results folder from a real run, the case set, the step library
outputs: qz-test-automation-run-report.md (under this stage's record dir, engine-resolved) plus run-insights.json, xray-execution.json, heal proposals, defect drafts, metrics.json and dashboard.html under <record>/qz-test-automation/
---

# Test Run Insights

MANDATORY: Follow stage-protocol.md for approval gates, question format, and completion messages.

## Steps

### Step 1: Load Agent Personas

Load aidlc-quality-agent and qz-test-automation-triage-agent personas from `agents/` and knowledge from `{{HARNESS_DIR}}/knowledge/qz-test-automation-shared/`.

### Step 2: Read the run

```bash
bun {{HARNESS_DIR}}/tools/qz-ta.ts results <run report> --cases <record>/qz-test-automation/test-cases.json
bun {{HARNESS_DIR}}/tools/qz-ta.ts heal --repo <automation-repo>
bun {{HARNESS_DIR}}/tools/qz-ta.ts coverage
bun {{HARNESS_DIR}}/tools/qz-ta.ts metrics
```

### Step 3: Stage artifact

Write `qz-test-automation-run-report.md` with sections `## Result` (counts exactly as reported), `## Failure clusters`, `## Heal proposals`, `## Possible defects`, `## Success measures`.

### Step 4: Decisions

Present each heal proposal and each defect draft. The person accepts or rejects each one; record it in the proposal file (`status`, `decidedBy`, `reason`). An accepted heal is a change to a test: it goes back through the Test Automation stage.

### Step 5: Completion

Report completion per stage-protocol.md. The QA lead imports `xray-execution.json` into Xray; nothing is pushed by the agent.
