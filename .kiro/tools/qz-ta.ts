#!/usr/bin/env bun
// qz-ta.ts — Intelligent test automation commands (qz-test-automation plugin).
// Every command is deterministic and local: no model calls, no network, no writes outside the output folder
// (default <active intent record>/qz-test-automation/, else ./qz-ta-out/; override with --out-dir).
// Agents call these commands for anything a rule can decide, and spend model tokens only on judgement.

import { existsSync } from "node:fs";
import { join } from "node:path";
import { answersCmd, intakeCmd } from "./qz-ta-intake.ts";
import { designCmd } from "./qz-ta-design.ts";
import { coverageCmd, dedupeCmd, enrichCmd, qualityCmd } from "./qz-ta-enrich.ts";
import { scanCmd } from "./qz-ta-scan.ts";
import { impactCmd, suiteCmd } from "./qz-ta-suite.ts";
import { exportCmd } from "./qz-ta-export.ts";
import { scaffoldCmd, specLintCmd } from "./qz-ta-scaffold.ts";
import { healCmd, resultsCmd } from "./qz-ta-results.ts";
import { dataCmd, doctorCmd, metricsCmd } from "./qz-ta-data.ts";
import { type Args, type CaseSet, type Config, defaultOutDir, die, flag, loadConfig, parseArgs, readJson, str, validateContract, VERSION, writeJson } from "./qz-ta-lib.ts";

const HELP = `qz-ta ${VERSION} — intelligent test automation (deterministic commands)

Design
  intake <story.md|issue.json|story.feature>  story → test-basis.json + test-basis-questions.md (multiple choice)
  answers <test-basis.json> <questions.md>     apply filled [Answer]: tags back to the test basis
  design [test-basis.json]                     cases by technique: criteria, EP, BVA, decision table, all-pairs,
                                               state transition, authorisation, end to end, parity, accessibility
  scan <automation-repo>                       inventory + step library + suite health of the existing suite
  enrich [test-cases.json]                     one action per step, expected results, data, pre/cleanup,
                                               steps bound to existing fixtures/page objects/services
  quality [test-cases.json] [--min 70]         score each case 0-100 against the rubric
  dedupe [test-cases.json]                     duplicates within the set and against the existing suite
  coverage [test-cases.json] [--min 100]       criteria/rules/parameters/interfaces → cases (+ run results)
  data [test-basis.json]                       synthetic data and per-case scenario files (seeded)
  export [test-cases.json] [--format ...]      xlsx, xray-csv, gherkin, md
  mark <ids|all> <approved|reviewed|rejected|draft> [--by <name>] [--reason <text>]
Automate
  suite [test-cases.json] [--include-drafts]   smoke / regression / risk / change suites with commands
  impact --changed <files.txt> | --base <ref> --repo <app-repo>
  scaffold [test-cases.json]                   spec skeletons in the suite's style + test plan
  spec-lint <spec file|dir>...                 deterministic spec checks (exit 1 on errors)
Run and learn
  results <playwright-report.json> | --allure <dir>   honest statuses, failure clusters, Xray execution file
  heal                                         heal proposals for test-side failures, defect drafts otherwise
  metrics                                      six success measures + dashboard.html
Other
  pipeline <story> [--repo <suite>] [--allow-open-questions]   intake → design → scan → enrich → quality →
                                               dedupe → coverage → data → export → metrics (stops at open questions)
  validate <file.json> [--schema <name>]      check an artifact against its contract
  doctor                                       is this workspace ready?
Common options: --out-dir <dir>  --profile <team|file>  --basis <file>
`;

async function markCmd(a: Args, outDir: string): Promise<number> {
  const ids = a._[1], status = a._[2];
  if (!ids || !["approved", "reviewed", "rejected", "draft"].includes(status ?? "")) die("usage: qz-ta.ts mark <TC-ids comma-separated|all|P1|P2...> <approved|reviewed|rejected|draft> [--by <name>] [--reason <text>]");
  const file = str(a, "cases") || join(outDir, "test-cases.json");
  const set = readJson<CaseSet>(file);
  const want = ids.split(",").map((x) => x.trim());
  let n = 0;
  for (const c of set.cases) if (ids === "all" || want.includes(c.id) || want.includes(c.priority)) { c.status = status as any; n++; }
  writeJson(file, set);
  const log = join(outDir, "decisions.jsonl");
  const line = JSON.stringify({ ts: new Date().toISOString(), ids: want, status, count: n, by: str(a, "by") || "unrecorded", reason: str(a, "reason") || undefined }) + "\n";
  await Bun.write(log, (existsSync(log) ? await Bun.file(log).text() : "") + line);
  console.log(`${n} case(s) → ${status}${str(a, "by") ? ` (by ${str(a, "by")})` : ""}; decision logged in ${log}`);
  return 0;
}

async function pipeline(a: Args, cfg: Config, outDir: string): Promise<number> {
  const story = a._[1];
  if (!story) die("usage: qz-ta.ts pipeline <story> [--repo <automation-repo>] [--allow-open-questions]");
  const step = async (name: string, f: () => Promise<number>) => { console.log(`\n── ${name}`); const r = await f(); if (r !== 0 && r !== 3) throw new Error(`${name} failed (${r})`); return r; };
  await step("intake", () => intakeCmd({ ...a, _: ["intake", story] }, cfg, outDir));
  const basis = readJson(join(outDir, "test-basis.json"));
  const open = basis.clarifications.filter((c: any) => c.status === "open").length;
  if (open && !flag(a, "allow-open-questions")) { console.log(`\nStopped: ${open} open question(s) in ${join(outDir, "test-basis-questions.md")}. Answer them, run \`answers\`, then \`pipeline\` again with the same story, or continue with --allow-open-questions.`); return 3; }
  await step("design", () => designCmd({ ...a, _: ["design"], "allow-open-questions": true }, cfg, outDir));
  const repo = str(a, "repo") || cfg.suite?.repo;
  if (repo && existsSync(repo)) await step("scan", () => scanCmd({ ...a, _: ["scan", repo] }, cfg, outDir));
  await step("enrich", () => enrichCmd({ ...a, _: ["enrich"] }, cfg, outDir));
  await step("quality", () => qualityCmd({ ...a, _: ["quality"] }, cfg, outDir));
  await step("dedupe", () => dedupeCmd({ ...a, _: ["dedupe"] }, cfg, outDir));
  await step("coverage", () => coverageCmd({ ...a, _: ["coverage"] }, cfg, outDir));
  await step("data", () => dataCmd({ ...a, _: ["data"] }, cfg, outDir));
  await step("suite (preview)", () => suiteCmd({ ...a, _: ["suite"], "include-drafts": true }, cfg, outDir));
  await step("export", () => exportCmd({ ...a, _: ["export"] }, cfg, outDir));
  await step("metrics", () => metricsCmd(a, cfg, outDir));
  for (const f of ["test-basis.json", "test-cases.json", "test-suites.json"]) { const r = await validateContract(join(outDir, f)); console.log(`${r.valid ? "VALID  " : "INVALID"} ${f}${r.valid ? "" : ": " + r.errors.slice(0, 3).join("; ")}`); if (!r.valid) return 1; }
  console.log(`\nReady for review: ${join(outDir, "test-cases.md")} (and test-cases.xlsx). Approve at the gate, then: mark <ids> approved → suite → scaffold.`);
  return 0;
}

async function main(): Promise<number> {
  const a = parseArgs(process.argv.slice(2));
  const cmd = a._[0];
  if (!cmd || cmd === "help" || flag(a, "help")) { console.log(HELP); return 0; }
  const cfg = loadConfig(a);
  const outDir = defaultOutDir(a);
  switch (cmd) {
    case "intake": return intakeCmd(a, cfg, outDir);
    case "answers": return answersCmd(a);
    case "design": return designCmd(a, cfg, outDir);
    case "scan": return scanCmd(a, cfg, outDir);
    case "enrich": return enrichCmd(a, cfg, outDir);
    case "quality": return qualityCmd(a, cfg, outDir);
    case "dedupe": return dedupeCmd(a, cfg, outDir);
    case "coverage": return coverageCmd(a, cfg, outDir);
    case "data": return dataCmd(a, cfg, outDir);
    case "export": return exportCmd(a, cfg, outDir);
    case "mark": return markCmd(a, outDir);
    case "suite": return suiteCmd(a, cfg, outDir);
    case "impact": return impactCmd(a, cfg, outDir);
    case "scaffold": return scaffoldCmd(a, cfg, outDir);
    case "spec-lint": return specLintCmd(a, cfg, outDir);
    case "results": return resultsCmd(a, cfg, outDir);
    case "heal": return healCmd(a, cfg, outDir);
    case "metrics": return metricsCmd(a, cfg, outDir);
    case "pipeline": return pipeline(a, cfg, outDir);
    case "doctor": return doctorCmd(a, cfg);
    case "validate": {
      const f = a._[1]; if (!f || !existsSync(f)) die("usage: qz-ta.ts validate <file.json> [--schema <name>]");
      const r = await validateContract(f, str(a, "schema") || undefined);
      console.log(`${r.valid ? "VALID" : "INVALID"} ${f}`); for (const e of r.errors.slice(0, 20)) console.log(`  ${e}`);
      return r.valid ? 0 : 1;
    }
    default: console.error(`unknown command '${cmd}'\n`); console.log(HELP); return 2;
  }
}

main().then((c) => process.exit(c)).catch((e) => { console.error(`✗ ${e instanceof Error ? e.message : String(e)}`); process.exit(1); });
