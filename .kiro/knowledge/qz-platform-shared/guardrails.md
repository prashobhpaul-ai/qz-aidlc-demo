# QualiZeal platform guardrails — what each compliance check means

| Check | What it proves | Who fixes a failure |
|---|---|---|
| audit-chain | Every record in `aidlc/spaces/<space>/audit/qz-platform/chain.jsonl` still hashes to the next one; nothing was edited, removed or reordered. The head can be signed (Ed25519) by CI. | A person. An agent never repairs the chain. |
| integrity | Files under `.kiro/{hooks,agents,steering,settings,tools,aidlc-common,skills/aidlc}`, `AGENTS.md` and `org.md` match the SHA-256 manifest written at install. | The platform team re-writes the manifest after an intended upgrade. |
| guard-diff | No added line in `git diff <base>...HEAD` contains a secret, SSN or card number, a production host, an MCP server configuration or prompt-injection text. | The agent removes the line; never a placeholder that hides it. |
| contracts | Each `<name>.json` under the intent record validates against `<name>.schema.json` from any plugin's `contracts/` folder. | The agent fixes the file or re-runs the stage that produced it. |
| policy | `platform-policy.json` matches `policy.schema.json` and the merged policy (platform + team) loads. | The platform or team owner of the policy file. |
| doctor | The plugin's doctor checks report no error. | A person re-runs the installer. |

## Policy layering

`.kiro/qz-platform/policy/platform-policy.json` is the floor. A team plugin ships
`.kiro/<plugin>/policy/<plugin>-policy.json`; the guard merges it at load time. Team
files can add `deny`, `ask`, `write.denyPaths`, `secretPatterns`, hosts and injection
patterns; they cannot remove a platform `deny`. `--explain '<command>'` shows which rules a
command would trip.

## Audit records

One JSON object per line, `{seq, ts, prev, hash, event, gen_ai.operation.name,
gen_ai.tool.name, gen_ai.agent.name, decision, rules, args_sha256, preview, actor}`.
Arguments are never stored raw: a SHA-256 and a 160-character redacted preview only.
`qz-platform-audit.ts export --out <dir>` produces the JSONL plus a manifest for the
governance evidence store.
