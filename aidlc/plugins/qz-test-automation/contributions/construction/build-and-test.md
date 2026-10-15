---
target: build-and-test
plugin: qz-test-automation
fragments:
  - anchor: after-step:1
    order: 120
  - anchor: after-step:9
    order: 120
---

# qz-test-automation overlay — build-and-test

## fragment: after-step:1

### Step 1c (qz-test-automation): Design the tests with the deterministic commands

- When the qz-test-automation plugin is installed, design this unit's tests from the requirements with `bun {{HARNESS_DIR}}/tools/qz-ta.ts intake`, `design`, `enrich`, `quality` and `coverage` before writing any test code; the case set and `coverage.md` are part of what this stage's approval covers. `scaffold` then writes skeletons in the suite's style (and the team test plan when the team profile asks for one).

## fragment: after-step:9

### Step 9d (qz-test-automation): Read the run honestly

- Feed the JSON report of every run to `bun {{HARNESS_DIR}}/tools/qz-ta.ts results <report>`; report the counts exactly as written there. Test-side failures go to `heal` as proposals; assertion failures on business values are possible defects, never heals.
