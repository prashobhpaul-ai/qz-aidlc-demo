---
id: qz-test-automation-spec-lint
kind: deterministic
command: bun {{HARNESS_DIR}}/tools/qz-test-automation-spec-lint.ts
default_severity: advisory
description: Lints the spec files named in the approved test plan (keys in titles, tags, focus/pause, fixed waits, fixture imports, env access, fragile locators, secrets, cleanup) (qz-test-automation plugin, advisory)
category: code-quality
matches: "**/intents/**"
input_schema:
  output_path: string
  stage_slug: string
output_schema:
  pass: boolean
  findings_count: integer
  files: integer
  errors: array
timeout_seconds: 30
---

# qz-test-automation-spec-lint sensor

ADVISORY. Reads the test plan (`<record>/qz-test-automation/test-plan.json` or the team plan)
and lints each listed spec file that exists in the workspace. Passes when there is no plan yet.
