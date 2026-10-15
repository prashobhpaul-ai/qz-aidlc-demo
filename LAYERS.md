# Layers: what is AWS and what is QualiZeal

This workspace is a composition, not a fork. The base under `.kiro/` is the published AWS AI-DLC 2.10.0 build for Kiro IDE (`awslabs/aidlc-workflows`, MIT-0), used unmodified. The QualiZeal plugins were added through AI-DLC's own plugin composer, and each one records exactly what it added or changed (`aidlc/plugins/<plugin>/.install-manifest.json`). `--uninstall` on a plugin restores the workspace byte for byte.

| | Files under `.kiro/` | Notes |
|---|---|---|
| AWS AI-DLC 2.10.0 (base) | 321 | conductor, 14 agents, 33 stages, scopes, sensors, hooks, knowledge, tools |
| + qz-platform 1.2.1 | 44 added, 5 base files composed | guard, signed audit chain, integrity manifest, contracts + validator, compliance gate stage, 2 sensors, steering |
| + qz-test-automation 1.3.0 | 53 added, 7 base files composed | 5 agents, 5 skills, 4 construction stages, 2 sensors, 15 deterministic commands, contracts |
| + qz-demo 1.0.0 | 23 added, 5 base files composed | product knowledge and local requirements, team rules, QualiZeal brand skill, test-automation profile, handoff stage, team policy |
| **Total** | **441** | |

"Composed" means the AI-DLC composer spliced a plugin's overlay between `plugin:<name>` markers in a base stage file and regenerated the stage graph and registries. No base file was edited by hand.

## Why the split matters

- The AWS layer is the method. It is open source and free, and we keep it upgradeable: a new AI-DLC release replaces the base, and the plugins install on top again.
- The QualiZeal layer is what makes it run in a real team: guardrails that block unsafe actions before they happen, evidence that the rules held, test engineering that turns stories into traceable test cases and suites, and the team's own knowledge, standards and brand.

Check it yourself:

```
bun aidlc/plugins/qz-platform/install.ts --status
bun aidlc/plugins/qz-platform/scripts/install-team-plugin.ts qz-test-automation --status
bun aidlc/plugins/qz-platform/scripts/install-team-plugin.ts qz-demo --status
```
