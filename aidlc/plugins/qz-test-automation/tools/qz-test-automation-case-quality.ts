#!/usr/bin/env bun
// Sensor script: contract validity + rubric score of the case set in the active intent record.
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { scoreCase } from "./qz-ta-enrich.ts";
import { type CaseSet, loadConfig, readJson, validateContract } from "./qz-ta-lib.ts";

function recordDir(out: string): string | null {
  let rec = resolve(out);
  for (let i = 0; i < 5; i++) { if (existsSync(join(rec, "qz-test-automation"))) return rec; if (dirname(rec) === rec) break; rec = dirname(rec); }
  return null;
}
const args = process.argv.slice(2);
const out = args[args.indexOf("--output-path") + 1] ?? process.cwd();
const rec = args.includes("--output-path") ? recordDir(out) : recordDir(process.cwd());
const dir = rec ? join(rec, "qz-test-automation") : null;
const result: Record<string, unknown> = { pass: true, findings_count: 0, cases: 0, below_threshold: [], invalid: [] };
if (dir && existsSync(join(dir, "test-cases.json"))) {
  const cfg = loadConfig({ _: [] });
  const invalid: unknown[] = [];
  for (const f of ["test-basis.json", "test-cases.json", "test-suites.json"]) {
    if (!existsSync(join(dir, f))) continue;
    const r = await validateContract(join(dir, f));
    if (!r.valid) invalid.push({ file: f, errors: r.errors.slice(0, 10) });
  }
  const set = readJson<CaseSet>(join(dir, "test-cases.json"));
  const min = cfg.quality?.minScore ?? 70;
  const below = set.cases.map((c) => ({ id: c.id, ...scoreCase(c, cfg, set.cases) })).filter((x) => x.score < min).map((x) => ({ id: x.id, score: x.score, findings: x.findings.slice(0, 5) }));
  Object.assign(result, { pass: invalid.length === 0 && below.length === 0, findings_count: invalid.length + below.length, cases: set.cases.length, below_threshold: below, invalid });
}
process.stdout.write(JSON.stringify(result, null, 2) + "\n");
