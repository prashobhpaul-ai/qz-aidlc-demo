---
slug: qz-test-automation-test-design
name: Test Design
plugin: qz-test-automation
phase: construction
execution: ALWAYS
condition: Always executes in the qz-test-automation-intelligent scope — turns the approved story into an approved, traceable set of test cases before any script exists.
lead_agent: aidlc-quality-agent
support_agents:
  - qz-test-automation-analyst-agent
  - qz-test-automation-designer-agent
  - qz-test-automation-reviewer-agent
mode: inline
produces:
  - qz-test-automation-test-design
consumes:
  - artifact: requirements
    required: false
requires_stage:
  - requirements-analysis
sensors:
  - required-sections
  - qz-test-automation-case-quality
scopes:
  - qz-test-automation-intelligent
inputs: The approved story (requirements.md from requirements-analysis, a Jira issue JSON export, a Markdown story or a Gherkin feature), the team's automation suite next to .kiro
outputs: qz-test-automation-test-design.md (under this stage's record dir, engine-resolved) plus test-basis.json, test-cases.json, test-cases.md, test-cases.xlsx, xray-import.csv, <work-item>.feature, coverage.md, case-quality.md, duplicates.md and synthetic data under <record>/qz-test-automation/
---

# Test Design

MANDATORY: Follow stage-protocol.md for approval gates, question format, and completion messages.

Deterministic commands do everything a rule can decide; the agents spend judgement only on what
the rules cannot settle. All commands write under `<record>/qz-test-automation/` and change nothing
else.

## Steps

### Step 1: Load Agent Personas

Load aidlc-quality-agent persona from `agents/aidlc-quality-agent.md` and knowledge from `{{HARNESS_DIR}}/knowledge/aidlc-quality-agent/`.
Load qz-test-automation-analyst-agent and qz-test-automation-designer-agent personas from `agents/` and knowledge from `{{HARNESS_DIR}}/knowledge/qz-test-automation-shared/`.

### Step 2: Workspace check

```bash
bun {{HARNESS_DIR}}/tools/qz-ta.ts doctor
```

On any FAIL, stop and tell the person exactly what is missing (for example the automation repository is not next to `.kiro`). Do not continue on a guess.

### Step 3: Test basis and questions

Pick the story source: the requirements artifact if it exists, otherwise the story file or Jira export the person names.

```bash
bun {{HARNESS_DIR}}/tools/qz-ta.ts intake <story> --work-item <KEY> --questions <this stage's record dir>/qz-test-automation-test-design-questions.md
```

The analyst reads `test-basis.json`, adds only what the command could not parse (marked `"inferred": true`), and makes sure every ambiguity is a question in the questions file. Run the question flow from stage-protocol.md §3 on that file. When all are answered:

```bash
bun {{HARNESS_DIR}}/tools/qz-ta.ts answers <record>/qz-test-automation/test-basis.json <this stage's record dir>/qz-test-automation-test-design-questions.md
```

### Step 4: Design, bind, check

```bash
bun {{HARNESS_DIR}}/tools/qz-ta.ts design
bun {{HARNESS_DIR}}/tools/qz-ta.ts scan <automation-repo>
bun {{HARNESS_DIR}}/tools/qz-ta.ts enrich
bun {{HARNESS_DIR}}/tools/qz-ta.ts quality
bun {{HARNESS_DIR}}/tools/qz-ta.ts dedupe
bun {{HARNESS_DIR}}/tools/qz-ta.ts coverage
```

The designer reads `coverage.md`, `duplicates.md` and `case-quality.md`, adds cases for real gaps (technique `agent:<name>`, traced, quality 70 or more), and re-runs `quality` and `coverage`.

### Step 5: Data and hand-off formats

```bash
bun {{HARNESS_DIR}}/tools/qz-ta.ts data
bun {{HARNESS_DIR}}/tools/qz-ta.ts export
bun {{HARNESS_DIR}}/tools/qz-ta.ts validate <record>/qz-test-automation/test-cases.json
```

### Step 6: Stage artifact

Write `qz-test-automation-test-design.md` with sections `## Summary` (cases by priority, level and technique; automation candidates; quality average), `## Coverage` (copy the headline and the gaps from coverage.md), `## Decisions` (questions and answers), `## Possible duplicates`, `## Files` (paths to test-cases.md, test-cases.xlsx, xray-import.csv, the feature file).

### Step 7: Independent review and approval

As the qz-test-automation-reviewer-agent (persona from `agents/`), read the test basis, `test-cases.md`, `coverage.md`, `duplicates.md` and `case-quality.md`, and add findings under `## Reviewer Notes` in the stage artifact. Tool findings stay; the reviewer only adds. Then the person approves, edits or rejects cases at the gate. Record the decision with the command (never before the person answers):

```bash
bun {{HARNESS_DIR}}/tools/qz-ta.ts mark <case ids|P1,P2|all> approved --by "<name>"
```

### Step 8: Completion

Report completion per stage-protocol.md.
