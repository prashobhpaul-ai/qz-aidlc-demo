---
id: qz-platform-compliance
kind: deterministic
command: bun {{HARNESS_DIR}}/tools/qz-platform-compliance.ts
default_severity: advisory
description: Runs the platform compliance checks (audit chain, framework integrity, policy scan of the diff, contracts, policy, doctor) and writes the report beside the stage output (qz-platform plugin, advisory)
category: document-shape
matches: "**/intents/**"
input_schema:
  output_path: string
  stage_slug: string
output_schema:
  pass: boolean
  findings_count: integer
  failed: array
timeout_seconds: 60
---

# qz-platform-compliance sensor (qz-platform)

ADVISORY as a sensor. The same tool is the blocking step of the
`qz-platform-compliance-gate` stage and the GitLab CI job, where its exit code decides.
