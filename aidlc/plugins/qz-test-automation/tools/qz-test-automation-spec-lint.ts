#!/usr/bin/env bun
// Sensor script: lint the spec files named in the approved test plan.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { lintSpec } from "./qz-ta-scaffold.ts";
import { loadConfig, projectRoot, tryJson } from "./qz-ta-lib.ts";

const args = process.argv.slice(2);
const out = args.includes("--output-path") ? args[args.indexOf("--output-path") + 1] : process.cwd();
let rec = resolve(out);
for (let i = 0; i < 5 && !existsSync(join(rec, "qz-test-automation")) && !existsSync(join(rec, "team-plan")) && dirname(rec) !== rec; i++) rec = dirname(rec);
const plan = tryJson(join(rec, "qz-test-automation", "test-plan.json")) ?? tryJson(join(rec, "team-plan", "test-plan.json"));
const result: Record<string, unknown> = { pass: true, findings_count: 0, files: 0, errors: [] };
if (plan?.specFiles?.length) {
  const cfg = loadConfig({ _: [] });
  const root = projectRoot();
  const suite = cfg.suite?.repo ? resolve(root, cfg.suite.repo) : root;
  const errors: unknown[] = [];
  let files = 0;
  for (const s of plan.specFiles) {
    const f = [join(suite, s.path), join(root, s.path)].find(existsSync);
    if (!f) continue;
    files++;
    for (const x of lintSpec(s.path, readFileSync(f, "utf-8"), cfg)) if (x.severity === "error") errors.push(x);
  }
  Object.assign(result, { pass: errors.length === 0, findings_count: errors.length, files, errors: errors.slice(0, 50) });
}
process.stdout.write(JSON.stringify(result, null, 2) + "\n");
