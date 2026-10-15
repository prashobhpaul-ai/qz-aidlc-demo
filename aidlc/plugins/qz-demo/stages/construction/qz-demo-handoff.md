---
slug: qz-demo-handoff
name: Team Handoff
plugin: qz-demo
phase: construction
execution: CONDITIONAL
condition: Execute after build-and-test when the change will become a merge request.
lead_agent: aidlc-developer-agent
support_agents: []
mode: inline
produces:
  - qz-demo-handoff-note
consumes: []
requires_stage:
  - build-and-test
sensors:
  - required-sections
  - qz-platform-contracts
scopes:
  - feature
  - mvp
inputs: The git working tree and the intent record
outputs: qz-demo-handoff-note.md plus handoff-note.json (validated against the handoff-note contract)
---

# Team Handoff

MANDATORY: Follow stage-protocol.md for approval gates, question format, and completion messages.

## Steps

### Step 1: Platform compliance first

```bash
bun {{HARNESS_DIR}}/tools/qz-platform-compliance.ts
```
Stop on a blocking failure and tell the person.

### Step 2: Write the handoff note

Write `<record>/handoff-note.json` to the `handoff-note` contract and validate it:

```bash
bun {{HARNESS_DIR}}/tools/qz-platform-validate.ts <record>/handoff-note.json
```

Then write `qz-demo-handoff-note.md` with sections `## Summary`, `## Changed files`, `## Risks`.

### Step 3: Approval gate

Present the note; a person approves before the stage completes.

### Step 4: Completion

Report completion per stage-protocol.md.
