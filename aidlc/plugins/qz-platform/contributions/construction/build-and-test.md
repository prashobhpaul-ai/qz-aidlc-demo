---
target: build-and-test
plugin: qz-platform
adds:
  sensors:
    - qz-platform-contracts
    - qz-platform-compliance
fragments:
  - anchor: after-step:10
    order: 50
---

# QualiZeal platform overlay — build-and-test

## fragment: after-step:10

### Step 10a (qz-platform): Pre-check the platform guardrails

Before the completion handoff, run the compliance command once so findings are fixed
while the change is still open rather than at the gate:

```bash
bun {{HARNESS_DIR}}/tools/qz-platform-compliance.ts
```

Fix any `guard-diff` or `contracts` finding now (see
`{{HARNESS_DIR}}/knowledge/qz-platform-shared/guardrails.md`). Do not touch a failing
`audit-chain` or `integrity` check — report it to the person.
