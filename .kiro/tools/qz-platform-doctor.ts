#!/usr/bin/env bun
// qz-platform-doctor.ts — /aidlc --doctor checks for the qz-platform plugin (upstream contract: JSON {checks:[...]}).
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
const root = process.env.AIDLC_PROJECT_DIR ?? process.cwd();
const H = process.env.AIDLC_HARNESS_DIR ?? ".kiro";
const h = join(root, H);
const fix = "Run `bun aidlc/plugins/qz-platform/install.ts` again.";
const checks: Array<{ pass: boolean; label: string; fix: string; severity: "error" | "advisory" }> = [];
const has = (rel: string, label: string, severity: "error" | "advisory" = "error") => checks.push({ pass: existsSync(join(h, rel)), label, fix, severity });
has("tools/qz-platform-guard.ts", "qz-platform guard installed");
has("tools/qz-platform-audit.ts", "qz-platform audit chain tool installed");
has("qz-platform/policy/platform-policy.json", "platform policy installed");
// Harness-aware: upstream 2.10.0 ships one harness per workspace (kiro = CLI, kiro-ide = IDE).
let harnessName = "both";
try { harnessName = JSON.parse(readFileSync(join(h, "tools", "data", "harness.json"), "utf-8")).name ?? "both"; } catch { /* older build: no name field */ }
const ideSev = harnessName === "kiro" ? "advisory" : "error", cliSev = harnessName === "kiro-ide" ? "advisory" : "error";
has("hooks/qz-platform-guard.json", `guard registered for Kiro IDE (PreToolUse)${harnessName === "kiro" ? " [CLI workspace: informational]" : ""}`, ideSev);
has("hooks/qz-platform-audit.json", `audit registered for Kiro IDE (PostToolUse)${harnessName === "kiro" ? " [CLI workspace: informational]" : ""}`, ideSev);
try {
  const agents = ["aidlc.json", "aidlc-developer-agent.json", "aidlc-quality-agent.json"].map((a) => existsSync(join(h, "agents", a)) ? JSON.parse(readFileSync(join(h, "agents", a), "utf-8")) : null).filter(Boolean);
  checks.push({ pass: agents.length > 0 && agents.every((a) => JSON.stringify(a.hooks ?? {}).includes("qz-platform-guard")), label: `guard wired into Kiro CLI agents (preToolUse)${harnessName === "kiro-ide" ? " [IDE workspace: informational]" : ""}`, fix, severity: cliSev });
} catch { checks.push({ pass: false, label: "Kiro CLI agent files readable", fix, severity: cliSev }); }
const env = { ...process.env, AIDLC_PROJECT_DIR: root, AIDLC_HARNESS_DIR: H };
const run = (t: string, args: string[]) => spawnSync(process.execPath, [join(h, "tools", t), ...args], { cwd: root, encoding: "utf-8", env });
const v = run("qz-platform-audit.ts", ["verify"]); checks.push({ pass: v.status === 0, label: `audit chain verifies (${(v.stdout || "").trim()})`, fix: "Investigate: a broken chain means records were edited or removed.", severity: "error" });
const i = run("qz-platform-integrity.ts", ["check"]); checks.push({ pass: i.status === 0, label: `framework integrity (${(i.stdout || "").trim().split("\n").pop()})`, fix: "If the change is intended, re-run `bun .kiro/tools/qz-platform-integrity.ts write`.", severity: "advisory" });
const p = run("qz-platform-validate.ts", [join(h, "qz-platform", "policy", "platform-policy.json"), "--schema", "policy"]); checks.push({ pass: p.status === 0, label: "platform policy matches its schema", fix: "Fix policy/platform-policy.json.", severity: "error" });
process.stdout.write(JSON.stringify({ checks }) + "\n");
