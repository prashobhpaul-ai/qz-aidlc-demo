#!/usr/bin/env bun
// qz-platform-compliance.ts — one command that answers "is this change compliant with the
// QualiZeal platform guardrails?" the same way in three places: the qz-platform-compliance-gate
// stage, the qz-platform-compliance sensor, and the GitLab CI job.
//
// Checks (each is pass/fail with evidence; nothing here needs the network):
//   audit-chain    the signed audit chain verifies (no record edited, removed or reordered)
//   integrity      framework files agents must not change still match the manifest (advisory
//                  until the platform team writes a manifest)
//   guard-diff     no added line in the diff trips a deny rule, secret, personal-data or
//                  injection pattern
//   contracts      every contract JSON under the intent record validates against its schema
//   policy         the merged policy loads and the platform policy matches its schema
//   doctor         the plugin's own doctor checks (errors only)
//
//   bun qz-platform-compliance.ts [--base <git ref>] [--intent <dir>] [--json] [--strict]
//   bun qz-platform-compliance.ts --output-path <stage dir> --stage-slug <slug>   (sensor mode)
// Exit 0 when every blocking check passes, 1 otherwise. --strict turns advisories into blockers.

import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(process.env.AIDLC_PROJECT_DIR ?? process.cwd());
const H = process.env.AIDLC_HARNESS_DIR ?? ".kiro";
const TOOLS = existsSync(join(ROOT, H, "tools", "qz-platform-guard.ts")) ? join(ROOT, H, "tools") : HERE;

export interface Check { id: string; pass: boolean; blocking: boolean; detail: string; evidence?: unknown }

function run(tool: string, args: string[], input?: string) {
  return spawnSync(process.execPath, [join(TOOLS, tool), ...args], { cwd: ROOT, encoding: "utf-8", input, env: { ...process.env, AIDLC_PROJECT_DIR: ROOT, AIDLC_HARNESS_DIR: H } });
}
const tail = (s: string) => (s || "").trim().split("\n").filter(Boolean).pop() ?? "";

function defaultBase(): string {
  const env = process.env.CI_MERGE_REQUEST_DIFF_BASE_SHA || process.env.CI_MERGE_REQUEST_TARGET_BRANCH_SHA;
  if (env) return env;
  for (const ref of ["origin/main", "origin/master", "main", "master"]) {
    const r = spawnSync("git", ["rev-parse", "--verify", "--quiet", ref], { cwd: ROOT, encoding: "utf-8" });
    if (r.status === 0) return ref;
  }
  return "HEAD";
}

function findIntentDir(hint?: string): string | null {
  if (hint && existsSync(hint)) return resolve(hint);
  const space = existsSync(join(ROOT, "aidlc", "active-space")) ? readFileSync(join(ROOT, "aidlc", "active-space"), "utf-8").trim() || "default" : "default";
  const intents = join(ROOT, "aidlc", "spaces", space, "intents");
  if (!existsSync(intents)) return null;
  const dirs = readdirSync(intents).filter((n) => !n.startsWith(".") && statSync(join(intents, n)).isDirectory() && existsSync(join(intents, n, "aidlc-state.md"))).map((n) => join(intents, n));
  if (!dirs.length) return null;
  const active = join(ROOT, "aidlc", "spaces", space, "active-intent");
  if (existsSync(active)) { const a = join(intents, readFileSync(active, "utf-8").trim()); if (existsSync(join(a, "aidlc-state.md"))) return a; }
  return dirs.sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0];
}

export async function runChecks(opts: { base?: string; intent?: string; strict?: boolean } = {}): Promise<Check[]> {
  const checks: Check[] = [];
  const blocking = (adv: boolean) => (opts.strict ? true : !adv);

  const a = run("qz-platform-audit.ts", ["verify"]);
  checks.push({ id: "audit-chain", pass: a.status === 0, blocking: true, detail: tail(a.stdout) || tail(a.stderr) });

  const i = run("qz-platform-integrity.ts", ["check"]);
  const noManifest = /no integrity manifest/.test(i.stdout || "");
  checks.push({ id: "integrity", pass: i.status === 0, blocking: blocking(true), detail: noManifest ? "no manifest yet — platform team runs `qz-platform-integrity.ts write` after install" : tail(i.stdout) });

  const base = opts.base ?? defaultBase();
  const g = run("qz-platform-guard.ts", ["--scan-diff", base]);
  if (g.status === 2) checks.push({ id: "guard-diff", pass: true, blocking: false, detail: `git diff against ${base} unavailable (${tail(g.stderr)}); run inside a git checkout for this check` });
  else checks.push({ id: "guard-diff", pass: g.status === 0, blocking: true, detail: g.status === 0 ? `no policy finding in added lines vs ${base}` : tail(g.stdout) || tail(g.stderr), evidence: (g.stdout || "").trim().split("\n").filter((l) => /^(BLOCK|WARN)/.test(l)).slice(0, 50) });

  const intent = findIntentDir(opts.intent);
  if (intent) {
    const c = run("qz-platform-validate.ts", [intent, "--json"]);
    let results: Array<{ file: string; valid: boolean; errors: string[] }> = [];
    try { results = JSON.parse(c.stdout || "[]"); } catch { /* no output */ }
    const bad = results.filter((r) => !r.valid);
    checks.push({ id: "contracts", pass: bad.length === 0, blocking: true, detail: results.length ? `${results.length - bad.length}/${results.length} contract file(s) valid under ${intent}` : `no contract files under ${intent}`, evidence: bad.map((r) => ({ file: r.file, errors: r.errors.slice(0, 5) })) });
  } else checks.push({ id: "contracts", pass: true, blocking: false, detail: "no intent record found — nothing to validate" });

  const policyFile = existsSync(join(ROOT, H, "qz-platform", "policy", "platform-policy.json")) ? join(ROOT, H, "qz-platform", "policy", "platform-policy.json") : join(HERE, "..", "policy", "platform-policy.json");
  const p = run("qz-platform-validate.ts", [policyFile, "--schema", "policy"]);
  const e = run("qz-platform-guard.ts", ["--explain", "echo ok"]);
  checks.push({ id: "policy", pass: p.status === 0 && e.status === 0, blocking: true, detail: p.status === 0 && e.status === 0 ? "platform policy valid and merged policy loads" : tail(p.stdout) || tail(e.stderr) });

  const d = run("qz-platform-doctor.ts", []);
  let doctor: Array<{ pass: boolean; label: string; severity: string }> = [];
  try { doctor = JSON.parse(d.stdout || "{}").checks ?? []; } catch { /* unreadable */ }
  const failedErrors = doctor.filter((x) => !x.pass && x.severity === "error");
  checks.push({ id: "doctor", pass: failedErrors.length === 0 && doctor.length > 0, blocking: true, detail: doctor.length ? `${doctor.filter((x) => x.pass).length}/${doctor.length} checks pass` : "doctor produced no output", evidence: failedErrors.map((x) => x.label) });
  return checks;
}

export function summarise(checks: Check[]): { pass: boolean; findings_count: number; failed: string[] } {
  const failed = checks.filter((c) => !c.pass && c.blocking).map((c) => c.id);
  return { pass: failed.length === 0, findings_count: checks.filter((c) => !c.pass).length, failed };
}

export function renderMarkdown(checks: Check[], base: string): string {
  const s = summarise(checks);
  const lines = [
    "# QualiZeal Platform Compliance Report", "",
    `**Result:** ${s.pass ? "PASS" : "FAIL"} — ${checks.filter((c) => c.pass).length}/${checks.length} checks pass, diff base \`${base}\`, generated ${new Date().toISOString()}`, "",
    "## Checks", "", "| Check | Result | Blocking | Detail |", "|---|---|---|---|",
    ...checks.map((c) => `| ${c.id} | ${c.pass ? "pass" : "FAIL"} | ${c.blocking ? "yes" : "advisory"} | ${c.detail.replace(/\|/g, "\\|")} |`), "",
    "## Findings", "",
    ...(checks.some((c) => !c.pass) ? checks.filter((c) => !c.pass).flatMap((c) => [`### ${c.id}`, "", c.detail, "", ...(Array.isArray(c.evidence) && c.evidence.length ? ["```json", JSON.stringify(c.evidence, null, 2), "```", ""] : [])]) : ["None.", ""]),
    "## Evidence", "",
    "- Audit chain: `aidlc/spaces/<space>/audit/qz-platform/chain.jsonl` (export with `bun .kiro/tools/qz-platform-audit.ts export --out <dir>`)",
    "- Policy in force: `.kiro/qz-platform/policy/platform-policy.json` plus any `.kiro/<plugin>/policy/*-policy.json`",
    "- Re-run: `bun .kiro/tools/qz-platform-compliance.ts --base " + base + "`", "",
  ];
  return lines.join("\n");
}

function arg(a: string[], f: string): string | undefined { const i = a.indexOf(f); return i >= 0 ? a[i + 1] : undefined; }

async function main(): Promise<number> {
  const args = process.argv.slice(2);
  const base = arg(args, "--base") ?? defaultBase();
  const out = arg(args, "--output-path");
  const checks = await runChecks({ base, intent: arg(args, "--intent"), strict: args.includes("--strict") });
  const s = summarise(checks);
  if (out) {
    // sensor mode: JSON contract on stdout, report file beside the stage output, never a non-zero exit
    try { mkdirSync(out, { recursive: true }); writeFileSync(join(out, "qz-platform-compliance-report.md"), renderMarkdown(checks, base)); } catch { /* read-only record dir */ }
    process.stdout.write(JSON.stringify({ ...s, checks: checks.map(({ id, pass, blocking, detail }) => ({ id, pass, blocking, detail })) }, null, 2) + "\n");
    return 0;
  }
  if (args.includes("--json")) process.stdout.write(JSON.stringify({ ...s, base, checks }, null, 2) + "\n");
  else if (args.includes("--markdown")) process.stdout.write(renderMarkdown(checks, base));
  else {
    for (const c of checks) process.stdout.write(`${c.pass ? "PASS" : c.blocking ? "FAIL" : "WARN"}  ${c.id.padEnd(12)} ${c.detail}\n`);
    process.stdout.write(`\n${s.pass ? "COMPLIANT" : "NOT COMPLIANT"}: ${checks.filter((c) => c.pass).length}/${checks.length} checks pass${s.failed.length ? ` (failed: ${s.failed.join(", ")})` : ""}\n`);
  }
  return s.pass ? 0 : 1;
}

if (import.meta.main) process.exit(await main());
