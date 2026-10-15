---
inclusion: always
description: QualiZeal platform guardrails that apply to every agent in this workspace (qz-platform plugin).
---

# QualiZeal platform guardrails

These rules are enforced by code (`qz-platform-guard.ts` before every tool call,
`qz-platform-compliance.ts` before every merge request). Knowing them avoids blocked calls.

- Pushing, merging, approving and anything on AWS, Terraform or Jira that writes is a
  human step. Commit locally; draft text for a person to post.
- No command reads credentials or the whole environment, reaches instance metadata,
  uploads local files, pipes a download into a shell, or runs with `sudo`.
- Playwright MCP and any MCP server change are not permitted; the platform team owns
  `.kiro/settings/mcp.json`. Tests are written as code into the existing suite.
- Never write a secret, a personal identifier (SSN, card number), a production host
  or a `prod` environment token into a file. Use the project's secrets manager and
  environment variables.
- Framework files under `.kiro/{hooks,agents,steering,settings,tools,aidlc-common,skills/aidlc}`,
  `AGENTS.md` and `org.md` are read-only for agents; the integrity manifest detects changes.
- Adding a runtime dependency pauses for a person to confirm licence and source.
- Handoffs between stages are JSON files that validate against a contract schema
  (`bun .kiro/tools/qz-platform-validate.ts <file>`); team plugins add their own schemas.
- Every tool call is recorded in the signed audit chain; never edit
  `aidlc/spaces/*/audit/qz-platform/chain.jsonl`.
- If a guard message says a person must confirm, stop and ask; do not rephrase the
  command to get around the rule.
