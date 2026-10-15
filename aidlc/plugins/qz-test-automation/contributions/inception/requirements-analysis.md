---
target: requirements-analysis
plugin: qz-test-automation
adds:
  scopes:
    - qz-test-automation-intelligent
fragments:
  - anchor: after-step:10
    order: 120
---

# qz-test-automation overlay — requirements-analysis

## fragment: after-step:10

### Step 10b (qz-test-automation): Testable requirements

- In the qz-test-automation-intelligent scope, write every acceptance criterion as Given/When/Then with a checkable Then, list input limits in a `## Parameters` table (name, type, required, range, values, unit), and name the API endpoints and screens. The Test Design stage reads these mechanically; anything left vague becomes a question there.
