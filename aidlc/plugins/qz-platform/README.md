# qz-platform 1.2.1 — QualiZeal platform guardrails for the AI-DLC workflows on Kiro

Runs on upstream AWS AI-DLC 2.10.0 (Kiro CLI or Kiro IDE harness).

Team-neutral hardening that every team plugin builds on. It is a normal AI-DLC v2
plugin (`.aidlc-plugin/plugin.json`, stages, overlays, sensors, tools, knowledge) and
installs through the framework's own composer. No base file is edited by hand;
`--uninstall` restores the workspace byte-for-byte.

## What it adds

| Kind | Items | Lands in |
|---|---|---|
| Guard (PreToolUse) | `qz-platform-guard.ts` — policy-driven block of git push/merge, destructive and privileged commands, remote script execution, Playwright MCP and MCP configuration changes, blanket trust, AWS/Terraform/Jira writes, exfiltration, instance metadata, credential reads, framework tampering, secrets, personal data, production hosts and environments, prompt-injection wording (warn). Kiro's reject contract: exit 2 + reason. | `.kiro/tools/`, `.kiro/hooks/qz-platform-guard.json`, every `.kiro/agents/*.json` (`hooks.preToolUse`) |
| Audit (PostToolUse) | `qz-platform-audit.ts` — hash-chained JSONL of every guard decision and tool call (OpenTelemetry GenAI attribute names; argument hash + redacted preview, never raw), `verify`, Ed25519 head signing (`keygen`/`sign`), `export` for the evidence store | `aidlc/spaces/<space>/audit/qz-platform/chain.jsonl`, `.kiro/hooks/qz-platform-audit.json`, every agent (`hooks.postToolUse`) |
| Policy | `platform-policy.json` (+ `policy.schema.json`) — the floor; team plugins ship `.kiro/<plugin>/policy/<plugin>-policy.json` which the guard merges (teams add deny/ask/lists, never remove a platform deny, never grant an allow) | `.kiro/qz-platform/policy/` |
| Integrity | `qz-platform-integrity.ts` — SHA-256 manifest of hooks, agents, steering, settings, tools, aidlc-common, aidlc skills, policy, AGENTS.md, org.md | `.kiro/qz-platform/integrity.json` |
| Contracts | `qz-platform-validate.ts` — one JSON Schema 2020-12 validator (vendored @cfworker/json-schema, MIT) for every plugin's `contracts/*.schema.json`; 9 handoff contracts + policy + audit-record schemas | `.kiro/qz-platform/contracts/`, `.kiro/third_party/` |
| Compliance | `qz-platform-compliance.ts` — audit chain, integrity, diff scan, contracts, policy, doctor in one command; markdown report; the same command runs in the stage, the sensor and CI | `.kiro/tools/` |
| Stage (1) | `qz-platform-compliance-gate` (construction, after build-and-test, lead aidlc-devsecops-agent, scopes enterprise/feature/mvp) | `.kiro/aidlc-common/stages/construction/` |
| Overlay (1) | build-and-test Step 10a: pre-check before completion handoff | spliced between `plugin:qz-platform` sentinels |
| Sensors (2) | `qz-platform-contracts`, `qz-platform-compliance` (advisory, as the framework allows) | `.kiro/sensors/` |
| Doctor | `qz-platform-doctor.ts` — 11 checks in the upstream `{checks:[...]}` contract | `.kiro/tools/` |
| Steering (1) | `qz-platform-rules.md` (always included; ~350 tokens) | `.kiro/steering/` |
| Knowledge | `qz-platform-shared/guardrails.md` — what each check means, policy layering, audit record format | `.kiro/knowledge/` |
| CI | `ci/qz-platform.gitlab-ci.yml` — tests, doctor, gitleaks (binary, not vendored), compliance, signed audit evidence | included from `.gitlab-ci.yml` |
| Scripts, docs | `scripts/install-team-plugin.ts` (generic installer for any team plugin), `scripts/bootstrap-evidence.sh`; `docs/key-custody.md` | platform team |
| Evals | `evals/promptfooconfig.yaml` — deterministic guard regression (also run by `bun test`); agent-behaviour template, disabled until a provider is approved | run by the platform team |

## Install, check, remove

```bash
bun aidlc/plugins/qz-platform/install.ts                 # compose, enable, wire agents, write integrity manifest
bun .kiro/tools/aidlc-utility.ts doctor                   # framework doctor (40 checks)
bun .kiro/tools/qz-platform-compliance.ts                # 6 checks, exit 0 when compliant
bun aidlc/plugins/qz-platform/install.ts --status
bun aidlc/plugins/qz-platform/install.ts --uninstall     # byte-for-byte restore
```

Kiro IDE reads the hooks from `.kiro/hooks/*.json`; Kiro CLI reads them from the agent
definitions. Both run the same two scripts.

## Daily use

```bash
bun .kiro/tools/qz-platform-guard.ts --explain 'git push origin x'     # which rule would trip
bun .kiro/tools/qz-platform-guard.ts --scan-diff origin/main           # CI diff scan
bun .kiro/tools/qz-platform-audit.ts verify                            # chain intact?
bun .kiro/tools/qz-platform-audit.ts export --out evidence/            # JSONL + manifest
bun .kiro/tools/qz-platform-validate.ts <file.json|dir> [--schema x]   # contracts
bun .kiro/tools/qz-platform-validate.ts --list
bun .kiro/tools/qz-platform-integrity.ts write|check
QZ_GUARD=off            # session off switch (recorded in the chain)
QZ_GUARD_CONFIRM=1      # a person confirmed one "ask" call
```

## Writing a team plugin on top

1. `dependencies: ["core", "qz-platform"]` in `.aidlc-plugin/plugin.json`.
2. Ship `policy/<plugin>-policy.json` (schema: `policy.schema.json`) and copy it to
   `.kiro/<plugin>/policy/` at install. The guard picks it up on the next call.
3. Ship `contracts/*.schema.json`; copy to `.kiro/<plugin>/contracts/`. The validator and the
   compliance gate pick them up by file-name stem.
4. Point your Kiro CLI agent JSON `hooks` at `qz-platform-guard.ts` / `qz-platform-audit.ts hook`.
5. Add your stages to the compliance gate's scopes with an overlay (`adds.scopes`).

`qz-demo` (the demo team plugin) is the reference implementation.

## Tests

```bash
cd aidlc/plugins/qz-platform && bun test     # 66 tests (incl. Kiro payload conformance for CLI 2.6, CLI 2.16 and IDE): conformance, guard regression (same cases as the eval), audit, validator, integrity, installer
```

## Known limits

- Sensors are advisory in this framework version; the compliance-gate stage and the CI job
  carry the enforcement.
- Kiro IDE sends empty tool inputs on some builds; the guard allows such a call and records
  it as `unverifiable` so the gap is visible. Set `settings.unverifiableCalls` to `deny` to
  refuse instead.
- Kiro CLI hook matchers are tool names; MCP tools are governed by the agent's `tools` list
  (no MCP server is listed) rather than by the hook.
- The audit chain is appended by the hook process, so a person with shell access can still
  rewrite it; head signing in CI and the exported evidence are what make tampering visible.
- The integrity manifest is advisory until the platform team writes it after an intended
  upgrade; `--strict` makes it blocking.
