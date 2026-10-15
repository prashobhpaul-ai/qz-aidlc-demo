// qz-ta-scaffold.ts — turn approved cases into spec skeletons in the suite's own style, and lint specs.
//   scaffold : one spec per level for the work item, written under <out>/scaffold/<suite path>; data-driven
//              cases become loops, authorisation cases become the profile's auth checks, steps bound to
//              existing code become calls to that code, everything else is a TODO the agent fills.
//              Also emits a team test-plan.json when the profile asks for it.
//   spec-lint: deterministic checks on spec files (keys in titles, tags, focus/pause, fixed waits, fixture
//              imports, env access, fragile locators, secrets, cleanup, duplicate titles).

import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import type { Basis } from "./qz-ta-intake.ts";
import { type Args, type CaseSet, type Config, type TestCase, activeRecordDir, camel, die, flag, matchesAny, mdTable, nowIso, pascal, readJson, str, tryJson, walk, writeJson, writeText } from "./qz-ta-lib.ts";

const q = (s: string) => s.replace(/\\/g, "\\\\").replace(/`/g, "\\`").replace(/\$\{/g, "\\${");

export function testTitle(c: TestCase, cfg: Config, suffix = ""): string {
  const fmt: string = cfg.scaffold?.titleFormat ?? "{key} | {title} {tags}";
  const key = c.xrayKey !== "PENDING" ? c.xrayKey : `${cfg.xray?.project ?? "KEY"}-PENDING`;
  return fmt.replace("{key}", key).replace("{domain}", cfg.scaffold?.domain ?? "").replace("{title}", c.title.replace(/\s*\([^)]*\)\s*$/, "") + suffix).replace("{tags}", c.tags.join(" ")).replace(/\s+-\s+-/, " -").replace(/\s+/g, " ").trim();
}

function importPath(fromDir: string, file: string, repoPrefix = ""): string {
  const target = join(repoPrefix, file.split(":")[0]).replace(/\.(ts|js)$/, "");
  let r = relative(fromDir, target).split("\\").join("/");
  if (!r.startsWith(".")) r = "./" + r;
  return r;
}

function body(c: TestCase, cfg: Config, specDir: string, indent: string, loopVar?: string): string[] {
  const L: string[] = [];
  const level = c.level;
  const usesAny = cfg.scaffold?.api?.invalidPayloadAsAny !== false;
  if (c.level === "parity") {
    L.push(`${indent}// Arrange — the same synthetic input for both implementations`, `${indent}const payload = { /* TODO: a valid payload built with the suite's request object */ };`);
    L.push(`${indent}// Act`, `${indent}const current = await request.post(/* TODO: current implementation endpoint (ENV) */ '', { data: payload });`, `${indent}const next = await request.post(/* TODO: new implementation endpoint (ENV) */ '', { data: payload });`);
    L.push(`${indent}// Assert — field by field, within the agreed tolerance; list every difference`, `${indent}expect(current.ok() && next.ok()).toBeTruthy();`, `${indent}const [a, b] = [await current.json(), await next.json()];`, `${indent}// TODO: compare the business fields (base rate, each surcharge, fees, total) with the agreed tolerance`, `${indent}expect(b).toEqual(a);`);
    return L;
  }
  if (level === "api" || level === "contract" || level === "parity") {
    L.push(`${indent}// Arrange${c.preconditions.length ? " — " + c.preconditions.join("; ") : ""}`);
    const negative = ["negative", "boundary"].includes(c.type) && /^Rejects/i.test(c.title);
    L.push(`${indent}const payload${negative && usesAny ? ": any" : ""} = { /* TODO: a valid payload built with the suite's request object */ ${loopVar && c.trace.parameters[0] ? `${c.trace.parameters[0]}: ${loopVar}` : ""} };`);
    if (loopVar && c.trace.parameters[0] && JSON.stringify(c.data.values ?? {}).includes("<absent>")) L.push(`${indent}if (${loopVar} === '<absent>') delete payload.${c.trace.parameters[0]}; // the 'missing' class: field left out`);
    L.push(`${indent}// Act`);
    const svc = c.steps.find((s) => s.binding && (s.binding.kind === "service" || s.binding.kind === "helper"))?.binding;
    if (svc) L.push(`${indent}const response = await ${svc.symbol}(request, payload); // bound: ${svc.file} (${Math.round(svc.confidence * 100)}%) — check the signature`);
    else L.push(`${indent}const response = await request.post(/* TODO: endpoint via the suite's environment accessor */ '', { data: payload });`);
    L.push(`${indent}// Assert`);
    for (const s of c.steps) L.push(`${indent}// step ${s.n}: ${s.action} → ${s.expected}`);
    L.push(negative ? `${indent}expect(response.status()).toBe(${cfg.scaffold?.api?.validationStatus ?? 400});` : `${indent}expect(response.ok()).toBeTruthy();`);
    L.push(`${indent}// TODO: assert the business result named in the expected results above`);
    if (c.cleanup?.length && !negative) L.push(`${indent}// Cleanup — ${c.cleanup[0]}`, `${indent}// TODO: delete what was created (by id), in a finally block or afterEach`);
  } else {
    const fx = c.steps.find((s) => s.binding?.kind === "fixture")?.binding;
    if (fx) L.push(`${indent}// fixture ${fx.symbol} (${fx.file}) is requested in the test signature`);
    for (const s of c.steps) {
      const b = s.binding;
      if (b && (b.kind === "page-object" || b.kind === "flow" || b.kind === "base-page")) {
        const [owner, method] = b.symbol.includes(".") ? b.symbol.split(".") : ["page", b.symbol];
        const fx = c.steps.find((x) => x.binding?.kind === "fixture" && x.binding.symbol.toLowerCase() === owner.toLowerCase())?.binding?.symbol;
        const v = fx ?? owner[0].toLowerCase() + owner.slice(1);
        L.push(`${indent}// step ${s.n}: ${s.action}`, `${indent}await ${v}.${method}(/* TODO */); // bound: ${b.file} (${Math.round(b.confidence * 100)}%)${fx ? "" : ` — obtain ${owner} the way the suite does (page manager or fixture)`}`, `${indent}// expect: ${s.expected}`);
      } else L.push(`${indent}// step ${s.n}: ${s.action}${s.data ? ` [${s.data}]` : ""}`, `${indent}// TODO: implement with the suite's page objects; expect: ${s.expected}`);
    }
  }
  return L;
}

export function scaffoldSpecs(set: CaseSet, basis: Basis | null, cfg: Config): { files: { path: string; content: string; cases: string[] }[]; plan: any } {
  const sc = cfg.scaffold ?? {};
  const domain = sc.domain ?? basis?.title ?? set.workItem;
  const wiCompact = set.workItem.replace(/[^A-Za-z0-9]/g, "");
  const chosen = set.cases.filter((c) => c.status === "approved" && c.automation.candidate);
  const byLevel = new Map<string, TestCase[]>();
  for (const c of chosen) { const l = c.level === "contract" || c.level === "parity" ? "api" : c.level; if (l === "manual") continue; byLevel.set(l, [...(byLevel.get(l) ?? []), c]); }
  const files: { path: string; content: string; cases: string[] }[] = [];
  const mappings: any[] = [];
  for (const [level, cases] of byLevel) {
    const lc = sc[level] ?? {};
    const dir = (lc.dir ?? (level === "ui" ? "tests/ui" : "tests/api")).replace("{area}", camel(domain));
    const name = (lc.fileName ?? `{domainCamel}{wi}.${level}.spec.ts`).replace("{domainCamel}", camel(domain)).replace("{Domain}", pascal(domain)).replace("{wi}", wiCompact);
    const path = `${dir}/${name}`;
    const fixtures = [...new Set(cases.flatMap((c) => c.steps.filter((s) => s.binding?.kind === "fixture").map((s) => s.binding!.symbol)))];
    const owners = [...new Set(cases.flatMap((c) => c.steps.filter((s) => s.binding && ["service", "helper", "page-object", "flow"].includes(s.binding.kind)).map((s) => ({ owner: s.binding!.symbol.split(".")[0], file: s.binding!.file ?? "", kind: s.binding!.kind }))).map((x) => JSON.stringify(x)))].map((x) => JSON.parse(x));
    const L: string[] = [
      `// Generated by qz-ta scaffold (qz-test-automation) from the approved case set for ${set.workItem}, ${nowIso().slice(0, 10)}.`,
      `// Cases: ${cases.map((c) => c.id).join(", ")}. Fill every TODO, replace each PENDING key with the Xray key,`,
      `// then run: bun .kiro/tools/qz-ta.ts spec-lint ${path}`,
      lc.testImport ?? "import { test, expect } from '@playwright/test';",
    ];
    for (const o of owners.filter((x) => x.kind === "service" || x.kind === "helper")) if (o.file) L.push(`import { ${o.owner} } from '${importPath(dir, o.file)}';`);
    if (lc.extraImports) L.push(...lc.extraImports);
    L.push("", `test.describe('${q(domain)} — ${set.workItem}', () => {`);
    for (const c of cases) {
      const v = c.data.values ?? {};
      const listKey = Object.keys(v).find((k) => Array.isArray(v[k]) && k !== "rows" && k !== "checks");
      const uiFx = [...new Set([...c.steps.filter((s) => s.binding?.kind === "fixture").map((s) => s.binding!.symbol), ...(lc.defaultFixtures ?? ["page"])])];
      const sig = level === "ui" ? `{ ${(uiFx.length ? uiFx : ["page"]).join(", ")} }` : `{ ${lc.requestFixture ?? "request"} }`;
      L.push("", `  // ${c.id} [${c.technique}, ${c.priority}, risk ${c.risk.score}] traces ${[...c.trace.acIds, ...c.trace.ruleIds].join(", ") || c.trace.parameters.join(", ") || "-"}`);
      if (c.type === "auth" && Array.isArray(v.checks)) {
        for (const chk of v.checks as any[]) {
          const title = testTitle(c, cfg, ` — ${chk.status} ${chk.label}`);
          L.push(`  test(\`${q(title)}\`, async (${sig}) => {`, `    // ${chk.how}`, `    const response = await request.post(/* TODO: endpoint */ '', { data: { /* TODO: valid payload */ }${chk.header ? `, headers: ${chk.header}` : ""} });`, `    expect(response.status()).toBe(${chk.status});`, "  });");
          mappings.push({ c, title, path });
        }
        continue;
      }
      if (listKey) {
        const vals = (v[listKey] as unknown[]).map((x) => (typeof x === "object" && x !== null ? (x as any).value : x));
        const title = testTitle(c, cfg);
        L.push(`  for (const value of ${JSON.stringify(vals)} as any[]) {`, `    test(\`${q(testTitle(c, cfg)).replace(/(\s@|$)/, " (${String(value)})$1")}\`, async (${sig}) => {`, ...body(c, cfg, dir, "      ", "value"), "    });", "  }");
        mappings.push({ c, title, path });
      } else {
        const title = testTitle(c, cfg);
        L.push(`  test(\`${q(title)}\`, async (${sig}) => {`, ...body(c, cfg, dir, "    "), "  });");
        mappings.push({ c, title, path });
      }
    }
    L.push("});", "");
    files.push({ path, content: L.join("\n"), cases: cases.map((c) => c.id) });
  }
  const levelMap: Record<string, string> = { api: "api", ui: "ui", contract: "contract", parity: "parity", unit: "contract" };
  const plan = {
    workItem: set.workItem,
    mappings: mappings.map((m) => ({ acId: m.c.trace.acIds[0] ?? m.c.trace.ruleIds[0] ?? `AC-${m.c.trace.parameters[0] ?? "0"}`, xrayKey: m.c.xrayKey, level: levelMap[m.c.level] ?? "api", specFile: m.path, testTitle: m.title.length >= 5 ? m.title : `${m.title} test` })),
    specFiles: [...new Set(mappings.map((m) => m.path))].map((p) => ({ path: p, action: "create" })),
    testData: { synthetic: true, notes: "Synthetic values from qz-ta data; no real customer data" },
    environments: cfg.environments ?? ["dev", "qa"],
    provenance: { agent: "qz-test-automation-automation-agent", sources: ["test-cases.json"] },
  };
  return { files, plan };
}

export async function scaffoldCmd(a: Args, cfg: Config, outDir: string): Promise<number> {
  const setFile = a._[1] ?? join(outDir, "test-cases.json");
  if (!existsSync(setFile)) die(`test cases not found: ${setFile}`);
  const set = readJson<CaseSet>(setFile);
  if (flag(a, "include-drafts")) for (const c of set.cases) if (c.status === "draft") c.status = "approved";
  const approved = set.cases.filter((c) => c.status === "approved" && c.automation.candidate);
  if (!approved.length) { console.error("! no approved automation candidates: approve cases at the gate first (or --include-drafts for a preview)"); return 3; }
  const basis = tryJson<Basis>(str(a, "basis") || join(outDir, "test-basis.json"));
  const { files, plan } = scaffoldSpecs(set, basis, cfg);
  for (const f of files) writeText(join(outDir, "scaffold", f.path), f.content);
  if (cfg.scaffold?.emitTeamTestPlan) {
    const rec = activeRecordDir();
    const where = rec && resolve(outDir) === resolve(join(rec, "qz-test-automation")) ? join(rec, String(cfg.team ?? "team"), "test-plan.json") : join(outDir, "test-plan.json");
    writeJson(where, plan);
    console.log(`Team test plan (test-plan contract): ${where}`);
  } else writeJson(join(outDir, "test-plan.json"), plan);
  for (const f of files) console.log(`scaffold ${join(outDir, "scaffold", f.path)} (${f.cases.length} case(s))`);
  console.log(`${plan.mappings.length} test(s) mapped. Copy into the suite only after the plan is approved; then fill the TODOs and run spec-lint.`);
  return 0;
}

// ------------------------------------------------------------------ spec-lint
export interface LintFinding { file: string; line: number; rule: string; severity: "error" | "warn"; message: string }
export function lintSpec(file: string, src: string, cfg: Config): LintFinding[] {
  const sl = cfg.specLint ?? {};
  const sev = (rule: string, d: "error" | "warn"): "error" | "warn" | null => { const v = sl.rules?.[rule]; return v === "off" ? null : v === "error" || v === "warn" ? v : d; };
  const out: LintFinding[] = [];
  const add = (line: number, rule: string, d: "error" | "warn", message: string) => { const s = sev(rule, d); if (s) out.push({ file, line, rule, severity: s, message }); };
  const lines = src.split("\n");
  const titlePat = sl.titlePattern ? new RegExp(sl.titlePattern) : new RegExp(cfg.xray?.keyPattern ?? "[A-Z][A-Z0-9]+-\\d+");
  const titles = new Map<string, number>();
  const describeTagged = /\bdescribe(?:\.\w+)?\s*\(\s*(['"`])[^'"`]*@[A-Za-z]/.test(src) || /\btag\s*:\s*\[?\s*['"`]@/.test(src);
  lines.forEach((l, i) => {
    const n = i + 1;
    if (/^\s*\/\//.test(l)) return;
    if (/\b(test|describe|it)\.only\s*\(/.test(l)) add(n, "focus", "error", "focused test (.only) silences the rest of the suite");
    if (/\bpage\.pause\s*\(/.test(l)) add(n, "pause", "error", "page.pause() hangs an unattended run");
    for (const p of sl.hardWaitPatterns ?? ["waitForTimeout("]) if (l.includes(p)) add(n, "hard-wait", "warn", `fixed wait ${p.replace("(", "")}: wait for a state or use expect(...).toBeVisible()`);
    for (const p of sl.fragileLocatorPatterns ?? [":nth-child\\(", "xpath=\\/\\/", "locator\\(['\"`]\\/\\/"]) if (new RegExp(p).test(l)) add(n, "fragile-locator", "warn", "fragile locator: prefer role, label or test id");
    if (/\bprocess\.env\./.test(l) && sl.forbidProcessEnv !== false) add(n, "process-env", "warn", sl.envAccessorHint ?? "read environment values through the suite's environment accessor");
    if (/(Bearer\s+eyJ[A-Za-z0-9_-]{10,}|password\s*[:=]\s*['"][^'"]{4,}['"]|client_secret\s*[:=]\s*['"][^'"]{6,})/i.test(l)) add(n, "secret", "error", "credential or token literal in a spec");
    if (/\btest\.skip\s*\(\s*\)/.test(l) || /\btest\.skip\s*\(\s*true\s*\)/.test(l)) add(n, "skip-reason", "warn", "skip without a reason");
    if (/PENDING/.test(l) && /\btest\s*\(/.test(l)) add(n, "pending-key", "error", "test-management key still PENDING: create the Xray test and put its key in the title");
    const m = l.match(/\b(?:test|it)(?:\.(?:only|skip|fixme|fail|slow))?\s*\(\s*(['"`])(.+?)\1/);
    if (m) {
      const t = m[2];
      if (!titlePat.test(t) && !/PENDING/.test(t)) add(n, "key-in-title", "error", `title has no test-management key matching ${titlePat.source}`);
      if (sl.requireTag !== false && !describeTagged && !/@[A-Za-z]/.test(t) && !/tag\s*:/.test(l)) add(n, "tag", "warn", "title has no tag (smoke/regression) and its describe block has none");
      if (!/\$\{/.test(t)) { if (titles.has(t)) add(n, "duplicate-title", "error", `same title as line ${titles.get(t)}`); else titles.set(t, n); }
    }
  });
  for (const r of sl.importRules ?? []) {
    if (!matchesAny(file, r.files)) continue;
    if (r.mustImport && !new RegExp(r.mustImport).test(src)) add(1, "fixture-import", "warn", r.message ?? `must import from ${r.mustImport}`);
    if (r.mustNotImport && new RegExp(r.mustNotImport).test(src)) add(1, "fixture-import", "warn", r.message ?? `must not import ${r.mustNotImport}`);
  }
  for (const r of sl.noLocatorsInSpecs ?? []) if (matchesAny(file, [r])) lines.forEach((l, i) => { if (/\bpage\.(locator|getBy\w+)\(/.test(l)) add(i + 1, "locator-in-spec", "warn", "locators belong in page objects, not specs"); });
  if (sl.requireCleanup !== false && /\b(create\w*|post)\s*\(/i.test(src) && !/\b(delete\w*|cleanup|afterEach|afterAll)\b/i.test(src) && /request\b/.test(src)) add(1, "cleanup", "warn", "creates data but never deletes it");
  return out;
}

export async function specLintCmd(a: Args, cfg: Config, outDir: string): Promise<number> {
  const targets = a._.slice(1);
  if (!targets.length) die("usage: qz-ta.ts spec-lint <spec file or folder>...");
  const globs: string[] = cfg.suite?.testGlobs ?? ["**/*.spec.ts", "**/*.spec.js", "**/*.test.ts"];
  const files: string[] = [];
  for (const t of targets) {
    if (!existsSync(t)) die(`not found: ${t}`);
    if (statSync(t).isDirectory()) for (const f of walk(t)) { const r = relative(t, f).split("\\").join("/"); if (matchesAny(r, globs) || /\.(spec|test)\.[cm]?[jt]s$/.test(r)) files.push(f); }
    else files.push(t);
  }
  const findings = files.flatMap((f) => lintSpec(relative(process.cwd(), f).split("\\").join("/"), readFileSync(f, "utf-8"), cfg));
  const errors = findings.filter((x) => x.severity === "error").length;
  writeJson(join(outDir, "spec-lint.json"), { files: files.length, errors, warnings: findings.length - errors, findings });
  writeText(join(outDir, "spec-lint.md"), [`# Spec lint`, "", `${files.length} file(s) · ${errors} error(s) · ${findings.length - errors} warning(s)`, "", findings.length ? mdTable(["File", "Line", "Rule", "Severity", "Message"], findings.slice(0, 500).map((f) => [f.file, f.line, f.rule, f.severity, f.message])) : "No findings.", ""].join("\n"));
  for (const f of findings.slice(0, 25)) console.log(`${f.severity === "error" ? "✗" : "!"} ${f.file}:${f.line} [${f.rule}] ${f.message}`);
  if (findings.length > 25) console.log(`… ${findings.length - 25} more in ${join(outDir, "spec-lint.md")}`);
  console.log(`spec-lint: ${files.length} file(s), ${errors} error(s), ${findings.length - errors} warning(s)`);
  return errors ? 1 : 0;
}
