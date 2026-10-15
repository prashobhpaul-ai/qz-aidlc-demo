---
id: KR-001
type: decision
scope: global
tags: [architecture, dependencies, node]
owner: platform-team
status: accepted
---

# Demo apps have no runtime dependencies

Every app under `apps/` uses Node.js 22 built-ins only. Adding an npm package is an architecture decision a person makes, recorded here, never an agent's shortcut. Reason: zero-cost, zero-install demos that run on any laptop, and a smaller attack surface for the guard to police.
