---
target: code-generation
plugin: qz-demo
adds:
  sensors:
    - qz-platform-contracts
fragments:
  - anchor: after-step:4
    order: 100
---

# qz-demo overlay — code-generation

## fragment: after-step:4

### Step 4a (qz-demo): team rules and brand

Before writing code, read `{{HARNESS_DIR}}/knowledge/qz-demo-shared/team-rules.md` and `{{HARNESS_DIR}}/knowledge/qz-demo-shared/product.md`. Code goes in `apps/defect-intake/` following those rules (Node.js 22, no new dependencies, JSON storage, `node:test`). Any screen change uses the `qz-brand` skill. Name each test after the acceptance criterion it proves, then run `npm test` in `apps/defect-intake` and fix failures before moving on.
