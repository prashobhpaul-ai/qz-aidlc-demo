---
target: reverse-engineering
plugin: qz-test-automation
adds:
  scopes:
    - qz-test-automation-intelligent
fragments:
  - anchor: after-step:2
    order: 120
---

# qz-test-automation overlay — reverse-engineering

## fragment: after-step:2

### Step 2b (qz-test-automation): Read the automation suite

- In the qz-test-automation-intelligent scope, also read the team's automation suite without running it: `bun {{HARNESS_DIR}}/tools/qz-ta.ts scan <automation-repo>`. Note the suite health score and its findings in the reverse-engineering summary; the step library it writes is what later stages bind test steps to.
