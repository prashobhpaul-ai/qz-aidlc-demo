# What runs where (cost and consistency)

Anything a rule can decide runs as a command with no model: parsing a story, the design techniques, step checks, duplicates, coverage, suites, change impact, spec lint, run classification, heal candidates, data, exports and metrics. The same input gives the same output, and it costs no tokens. This is where most of the saving is.

Models are used for judgement only. Two levers set the tier:

1. **AI-DLC model policy (enforced on Kiro).** The stages are led by `aidlc-quality-agent`; set its tier with the framework's own policy, committed for the team:
   `bun .kiro/tools/aidlc.ts config models --preset balanced --project --yes`
   `bun .kiro/tools/aidlc.ts config models --agent quality --effort medium --project --yes`
2. **Persona `model:` fields (intended tier).** The plugin personas declare the tier they need. On Kiro they are adopted inline by the stage lead, so they run at the lead's tier; on a harness that dispatches them separately the field applies.

| Persona | Intended tier | Why |
|---|---|---|
| qz-test-automation-analyst-agent | sonnet | reading intent, wording questions |
| qz-test-automation-designer-agent | sonnet | scenarios and risks rules cannot derive |
| qz-test-automation-automation-agent | sonnet | writing code in the suite's style |
| qz-test-automation-triage-agent | haiku | summarising deterministic results |
| qz-test-automation-reviewer-agent | opus | independent critique where a miss is expensive |
