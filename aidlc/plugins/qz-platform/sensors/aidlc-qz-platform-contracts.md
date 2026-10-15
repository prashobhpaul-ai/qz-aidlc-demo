---
id: qz-platform-contracts
kind: deterministic
command: bun {{HARNESS_DIR}}/tools/qz-platform-validate.ts
default_severity: advisory
description: Validates every contract JSON file under the active intent record against its JSON Schema (draft 2020-12) from any installed plugin's contracts folder (qz-platform plugin, advisory)
category: document-shape
matches: "**/intents/**"
input_schema:
  output_path: string
  stage_slug: string
output_schema:
  pass: boolean
  findings_count: integer
  validated: integer
  invalid: array
timeout_seconds: 20
---

# qz-platform-contracts sensor (qz-platform)

ADVISORY. Finds `<name>.json` files whose stem matches a `<name>.schema.json` in any
`{{HARNESS_DIR}}/<plugin>/contracts/` folder and validates them. Team plugins add
contracts by shipping schemas; no code change is needed here.
