---
id: qz-test-automation-case-quality
kind: deterministic
command: bun {{HARNESS_DIR}}/tools/qz-test-automation-case-quality.ts
default_severity: advisory
description: Validates test-basis.json and test-cases.json against their contracts and scores every case against the written rubric (qz-test-automation plugin, advisory)
category: document-shape
matches: "**/intents/**"
input_schema:
  output_path: string
  stage_slug: string
output_schema:
  pass: boolean
  findings_count: integer
  cases: integer
  below_threshold: array
  invalid: array
timeout_seconds: 20
---

# qz-test-automation-case-quality sensor

ADVISORY. Looks for `<record>/qz-test-automation/test-cases.json`; passes when there is none yet.
Fails when a contract is invalid or any case scores below the profile's `quality.minScore`.
