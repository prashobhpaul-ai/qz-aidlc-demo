#!/usr/bin/env bun
// qz-platform-validate.ts — one JSON Schema validator for every plugin's contracts.
//
// Uses the vendored @cfworker/json-schema (MIT, zero dependencies, draft 2020-12).
// A contract is picked by file-name stem: feature-plan.json -> feature-plan.schema.json.
// Contract folders searched, in order: $QZ_CONTRACTS (path-delimiter separated), every
// <harness>/<plugin>/contracts/ folder, this plugin's own contracts/.
//
//   bun qz-platform-validate.ts <file.json | dir> [--schema <name>] [--json]
//   bun qz-platform-validate.ts --output-path <stage dir> --stage-slug <slug>   (sensor mode)
//   bun qz-platform-validate.ts --list                                          (contracts found)
// Exit 0 all VALID (or nothing to validate), 1 INVALID, 2 usage.

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, delimiter, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Validator, type Schema } from "../third_party/cfworker-json-schema/index.ts";

const HERE = dirname(fileURLToPath(import.meta.url));

export function contractDirs(): string[] {
  const dirs: string[] = [];
  for (const d of (process.env.QZ_CONTRACTS ?? "").split(delimiter).filter(Boolean)) dirs.push(d); // ";" on Windows, ":" elsewhere
  // installed: <harness>/tools/this -> <harness>/<plugin>/contracts
  const harness = join(HERE, "..");
  if (existsSync(harness)) {
    for (const n of readdirSync(harness)) {
      const c = join(harness, n, "contracts");
      if (existsSync(c) && statSync(c).isDirectory()) dirs.push(c);
    }
  }
  dirs.push(join(HERE, "..", "contracts")); // plugin source tree
  return [...new Set(dirs.filter(existsSync))];
}

export function findSchema(name: string): { file: string; schema: Schema } | null {
  for (const d of contractDirs()) {
    const f = join(d, `${name}.schema.json`);
    if (existsSync(f)) return { file: f, schema: JSON.parse(readFileSync(f, "utf-8")) };
  }
  return null;
}

export function knownContracts(): string[] {
  const out = new Set<string>();
  for (const d of contractDirs()) for (const f of readdirSync(d)) if (f.endsWith(".schema.json")) out.add(f.replace(".schema.json", ""));
  return [...out].sort();
}

export interface FileResult { file: string; contract: string; valid: boolean; errors: string[] }

export function validateValue(value: unknown, schema: Schema): string[] {
  const v = new Validator(schema, "2020-12", false);
  const r = v.validate(value);
  return r.valid ? [] : r.errors.map((e) => `${e.instanceLocation}: ${e.error}`);
}

export function validateFile(file: string, schemaName?: string): FileResult {
  const contract = schemaName ?? basename(file).split(".")[0];
  const found = findSchema(contract);
  if (!found) return { file, contract, valid: false, errors: [`no contract named '${contract}' (searched ${contractDirs().join(", ")})`] };
  let data: unknown;
  try { data = JSON.parse(readFileSync(file, "utf-8")); }
  catch (e) { return { file, contract, valid: false, errors: [`not valid JSON: ${e instanceof Error ? e.message : String(e)}`] }; }
  const errors = validateValue(data, found.schema);
  return { file, contract, valid: errors.length === 0, errors };
}

export function contractFilesIn(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const known = new Set(knownContracts());
  const out: string[] = [];
  const walk = (d: string) => {
    for (const n of readdirSync(d)) {
      const p = join(d, n);
      if (statSync(p).isDirectory()) walk(p);
      else if (n.endsWith(".json") && known.has(n.split(".")[0])) out.push(p);
    }
  };
  walk(dir);
  return out.sort();
}

function arg(a: string[], f: string): string | undefined { const i = a.indexOf(f); return i >= 0 ? a[i + 1] : undefined; }

function main(): number {
  const args = process.argv.slice(2);
  if (args.includes("--list")) { for (const c of knownContracts()) process.stdout.write(c + "\n"); return 0; }
  const out = arg(args, "--output-path");
  if (out) {
    let rec = resolve(out);
    for (let i = 0; i < 4 && !existsSync(join(rec, "aidlc-state.md")) && dirname(rec) !== rec; i++) rec = dirname(rec);
    const files = existsSync(join(rec, "aidlc-state.md")) ? readdirSync(rec).filter((n) => statSync(join(rec, n)).isDirectory()).flatMap((n) => contractFilesIn(join(rec, n))) : [];
    const results = files.map((f) => validateFile(f));
    const invalid = results.filter((r) => !r.valid);
    process.stdout.write(JSON.stringify({ pass: invalid.length === 0, findings_count: invalid.reduce((n, r) => n + r.errors.length, 0), validated: results.length, invalid: invalid.map((r) => ({ file: r.file, errors: r.errors.slice(0, 10) })) }, null, 2) + "\n");
    return 0;
  }
  const schema = arg(args, "--schema");
  const target = args.find((x) => !x.startsWith("--") && x !== schema);
  if (!target) { process.stderr.write("usage: qz-platform-validate.ts <file.json|dir> [--schema <name>] [--json] | --list\n"); return 2; }
  const files = existsSync(target) && statSync(target).isDirectory() ? contractFilesIn(target) : [target];
  const results = files.map((f) => validateFile(f, schema));
  if (args.includes("--json")) process.stdout.write(JSON.stringify(results, null, 2) + "\n");
  else {
    if (!results.length) process.stdout.write(`No contract files found under ${target}\n`);
    for (const r of results) { process.stdout.write(`${r.valid ? "VALID" : "INVALID"}  ${r.file}  (${r.contract})\n`); for (const e of r.errors.slice(0, 20)) process.stdout.write(`  - ${e}\n`); }
  }
  return results.every((r) => r.valid) ? 0 : 1;
}

if (import.meta.main) process.exit(main());
