---
inclusion: always
description: Working rules for the QualiZeal demo workspace (qz-demo plugin). The platform rules already cover the guardrails.
---

# QualiZeal demo rules

- **Knowledge is local.** Requirements are files in `.kiro/knowledge/qz-demo-shared/requirements/`. There is no Jira, Confluence, GitHub API or MCP server in this workspace; do not ask for one or try to reach one.
- **The product** is the Defect Intake web app in `apps/defect-intake/`. Read `.kiro/knowledge/qz-demo-shared/product.md` before designing.
- **Code** follows `.kiro/knowledge/qz-demo-shared/team-rules.md`: Node.js 22, no runtime dependencies, JSON-file storage, `node:test`.
- **UI** uses the `qz-brand` skill (QualiZeal logo, colours, type). Never invent other branding.
- Test names start with the acceptance criterion id they prove (`AC-1.2 ...`).
