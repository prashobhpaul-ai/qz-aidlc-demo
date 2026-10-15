// qz-ta-scan.ts — read an existing automation suite (Playwright TypeScript/JavaScript) without running it:
// inventory of specs and tests (titles, Xray keys, tags, projects), a step library of reusable automation
// code (fixtures, page-object methods, flows, services, base-page helpers, request objects, enums),
// and a health report (hard waits, focused tests, fragile locators, missing keys, duplicate titles).

import { existsSync, readFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { type Args, type Config, die, matchesAny, mdTable, nowIso, str, tokens, walk, writeJson, writeText } from "./qz-ta-lib.ts";

export interface TestEntry { title: string; line: number; xray: string[]; tags: string[]; describe?: string; skipped?: boolean }
export interface SpecEntry { file: string; project?: string; tests: TestEntry[]; hardWaits: number[]; focused: number[]; fragile: { line: number; text: string }[]; imports: string[]; processEnv: number[]; pauses: number[] }
export interface LibEntry { kind: string; symbol: string; owner?: string; file: string; line: number; params?: string; tokens: string[] }
export interface Inventory { repo: string; scannedAt: string; projects: { name: string; testDir?: string }[]; specs: SpecEntry[]; totals: Record<string, number>; tagCounts: Record<string, number>; duplicateTitles: { title: string; where: string[] }[]; reusedKeys: { key: string; where: string[] }[] }

const splitCamel = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/[_\-.]+/g, " ");
const symTokens = (sym: string, owner = "", file = "") => [...new Set(tokens(`${splitCamel(sym)} ${splitCamel(owner)} ${splitCamel(file.split("/").pop()?.replace(/\.(spec|test)?\.?[tj]s$/, "") ?? "")}`))];

function stringLiteralAt(src: string, idx: number): { value: string; end: number } | null {
  let i = idx;
  while (i < src.length && /\s/.test(src[i])) i++;
  const q = src[i];
  if (q !== "'" && q !== '"' && q !== "`") return null;
  let out = "";
  for (let j = i + 1; j < src.length; j++) {
    const c = src[j];
    if (c === "\\") { out += src[j + 1] ?? ""; j++; continue; }
    if (c === q) return { value: out, end: j };
    out += c;
  }
  return null;
}
const lineOf = (src: string, idx: number) => src.slice(0, idx).split("\n").length;

export function parseSpec(src: string, cfg: Config): Omit<SpecEntry, "file" | "project"> {
  const keyRe = new RegExp(cfg.xray?.keyPattern ?? "[A-Z][A-Z0-9]+-\\d+", "g");
  const tests: TestEntry[] = [];
  let describe = "";
  for (const m of src.matchAll(/\b(test|it)(\.(?:describe|skip|only|fixme|fail|slow)(?:\.(?:serial|parallel|only|skip))?)?\s*\(/g)) {
    const lit = stringLiteralAt(src, (m.index ?? 0) + m[0].length);
    if (!lit) continue;
    const kind = m[2] ?? "";
    if (kind.startsWith(".describe")) { describe = lit.value; continue; }
    const title = lit.value.replace(/\$\{[^}]*\}/g, "{…}");
    tests.push({ title, line: lineOf(src, m.index ?? 0), xray: [...new Set(title.match(keyRe) ?? [])], tags: [...new Set(title.match(/@[A-Za-z][\w-]*/g) ?? [])], describe: describe || undefined, skipped: /skip|fixme/.test(kind) || undefined });
  }
  for (const m of src.matchAll(/tag\s*:\s*\[([^\]]*)\]/g)) { const tags = m[1].match(/@[A-Za-z][\w-]*/g) ?? []; const t = tests.filter((x) => x.line <= lineOf(src, m.index ?? 0)).pop(); if (t) t.tags = [...new Set([...t.tags, ...tags])]; }
  const lines = src.split("\n");
  const hits = (re: RegExp) => lines.flatMap((l, i) => (re.test(l) && !/^\s*\/\//.test(l) ? [i + 1] : []));
  const hard = (cfg.specLint?.hardWaitPatterns ?? ["waitForTimeout("]).map((p: string) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  const fragilePats: string[] = cfg.specLint?.fragileLocatorPatterns ?? [":nth-child\\(", "nth-of-type", "xpath=\\/\\/", "locator\\(['\"`]\\/\\/", "locator\\(['\"`](?:div|span)\\s*>", "\\.css-[a-z0-9]{5,}"];
  const fragile = lines.flatMap((l, i) => (fragilePats.some((p) => new RegExp(p).test(l)) && !/^\s*\/\//.test(l) ? [{ line: i + 1, text: l.trim().slice(0, 140) }] : []));
  return {
    tests,
    hardWaits: hard ? hits(new RegExp(hard)) : [],
    focused: hits(/\b(test|describe|it)\.only\s*\(/),
    pauses: hits(/\bpage\.pause\s*\(/),
    fragile,
    processEnv: hits(/\bprocess\.env\./),
    imports: [...src.matchAll(/^\s*import\s+[^;]*?from\s+['"]([^'"]+)['"]/gm)].map((m) => m[1]),
  };
}

function projectsFromConfig(repo: string): { name: string; testDir?: string }[] {
  for (const f of ["playwright.config.ts", "playwright.config.js", "playwright.config.mjs"]) {
    const p = join(repo, f);
    if (!existsSync(p)) continue;
    const src = readFileSync(p, "utf-8");
    const block = src.slice(src.indexOf("projects"));
    const out: { name: string; testDir?: string }[] = [];
    for (const m of block.matchAll(/name\s*:\s*['"`]([^'"`]+)['"`]([\s\S]*?)(?=name\s*:|\]\s*,?\s*\}\s*\)?;?\s*$)/g)) {
      const td = m[2].match(/testDir\s*:\s*['"`]([^'"`]+)['"`]/)?.[1];
      out.push({ name: m[1], testDir: td?.replace(/^\.\//, "") });
    }
    return out;
  }
  return [];
}

export function buildLibrary(repo: string, files: string[], cfg: Config): LibEntry[] {
  const out: LibEntry[] = [];
  const g = cfg.suite ?? {};
  const relp = (f: string) => relative(repo, f).split(sep).join("/");
  for (const f of files) {
    const r = relp(f);
    if (!/\.(ts|js|mjs)$/.test(r) || /\.(spec|test)\.[tj]s$/.test(r)) continue;
    const src = readFileSync(f, "utf-8");
    const isFixture = matchesAny(r, g.fixtureGlobs ?? ["**/fixtures/**"]);
    const isPage = matchesAny(r, g.pageObjectGlobs ?? ["**/page-objects*/**", "**/pages/**"]);
    const isFlow = matchesAny(r, g.flowGlobs ?? ["**/flows/**"]);
    const isService = matchesAny(r, g.serviceGlobs ?? ["**/services/**"]);
    const isRequest = matchesAny(r, g.requestObjectGlobs ?? ["**/requestResponseObjects/**", "**/request*/**"]);
    const isEnum = matchesAny(r, g.enumGlobs ?? ["**/enums/**"]);
    if (isFixture) {
      for (const m of src.matchAll(/^\s{2,}([a-zA-Z_][\w]*)\s*:\s*async\s*\(/gm)) out.push({ kind: "fixture", symbol: m[1], file: r, line: lineOf(src, m.index ?? 0), tokens: symTokens(m[1], "", r) });
    }
    for (const cm of src.matchAll(/export\s+(?:default\s+)?(?:abstract\s+)?class\s+([A-Za-z_]\w*)(?:\s+extends\s+([A-Za-z_]\w*))?/g)) {
      const owner = cm[1];
      const start = cm.index ?? 0;
      const next = src.slice(start + 1).search(/export\s+(?:default\s+)?(?:abstract\s+)?class\s+/);
      const body = src.slice(start, next < 0 ? undefined : start + 1 + next);
      const kind = /BasePage$/i.test(owner) || owner === "BasePage" ? "base-page" : isPage ? "page-object" : isFlow ? "flow" : isService ? "service" : isRequest ? "request-object" : isFixture ? "fixture" : "helper";
      if (kind === "request-object") { out.push({ kind, symbol: owner, file: r, line: lineOf(src, start), tokens: symTokens(owner, "", r) }); continue; }
      for (const mm of body.matchAll(/^\s+(?:public\s+|protected\s+)?(?:static\s+)?(?:async\s+)?([a-zA-Z_]\w*)\s*\(([^)]*)\)\s*(?::\s*[^{]+)?\{/gm)) {
        const name = mm[1];
        if (["constructor", "if", "for", "while", "switch", "catch", "function"].includes(name) || /^private/.test(mm[0].trim())) continue;
        const params = mm[2].replace(/\s+/g, " ").trim().slice(0, 160);
        const paramNames = params.split(",").map((x) => x.split(":")[0].replace(/[?\s]/g, "")).filter((x) => /^[a-zA-Z_]\w*$/.test(x)).join(" ");
        out.push({ kind, symbol: name, owner, file: r, line: lineOf(src, start + (mm.index ?? 0)), params, tokens: [...new Set([...symTokens(name, owner, r), ...tokens(splitCamel(paramNames))])] });
      }
    }
    if (isEnum) for (const m of src.matchAll(/export\s+(?:enum|const)\s+([A-Za-z_]\w*)/g)) out.push({ kind: "enum", symbol: m[1], file: r, line: lineOf(src, m.index ?? 0), tokens: symTokens(m[1], "", r) });
    if (!isPage && !isFlow && !isService && !isFixture) for (const m of src.matchAll(/export\s+(?:async\s+)?function\s+([a-zA-Z_]\w*)\s*\(([^)]*)\)/g)) out.push({ kind: "helper", symbol: m[1], file: r, line: lineOf(src, m.index ?? 0), params: m[2].slice(0, 160), tokens: symTokens(m[1], "", r) });
  }
  return out;
}

export function scan(repo: string, cfg: Config): { inventory: Inventory; library: LibEntry[] } {
  const g = cfg.suite ?? {};
  const all = walk(repo);
  const relp = (f: string) => relative(repo, f).split(sep).join("/");
  const specGlobs: string[] = g.testGlobs ?? ["**/*.spec.ts", "**/*.spec.js", "**/*.test.ts", "**/*.test.js"];
  const specFiles = all.filter((f) => matchesAny(relp(f), specGlobs) && !matchesAny(relp(f), g.excludeGlobs ?? []));
  const projects = projectsFromConfig(repo);
  const specs: SpecEntry[] = specFiles.map((f) => {
    const r = relp(f);
    const p = projects.filter((x) => x.testDir && r.startsWith(x.testDir.replace(/\/$/, "") + "/")).sort((a, b) => (b.testDir!.length - a.testDir!.length))[0];
    return { file: r, project: p?.name, ...parseSpec(readFileSync(f, "utf-8"), cfg) };
  }).sort((a, b) => a.file.localeCompare(b.file));
  const titles = new Map<string, string[]>();
  const keys = new Map<string, string[]>();
  const tagCounts: Record<string, number> = {};
  for (const s of specs) for (const t of s.tests) {
    const k = t.title.toLowerCase().replace(/\s+/g, " ");
    titles.set(k, [...(titles.get(k) ?? []), `${s.file}:${t.line}`]);
    for (const x of t.xray) keys.set(x, [...(keys.get(x) ?? []), `${s.file}:${t.line}`]);
    for (const x of t.tags) tagCounts[x] = (tagCounts[x] ?? 0) + 1;
  }
  const tests = specs.flatMap((s) => s.tests);
  const inventory: Inventory = {
    repo: repo.split(sep).slice(-1)[0], scannedAt: nowIso(), projects, specs,
    totals: {
      specFiles: specs.length, tests: tests.length, testsWithXray: tests.filter((t) => t.xray.length).length, testsWithTag: tests.filter((t) => t.tags.length).length,
      uniqueXrayKeys: keys.size, skipped: tests.filter((t) => t.skipped).length, hardWaits: specs.reduce((n, s) => n + s.hardWaits.length, 0), focused: specs.reduce((n, s) => n + s.focused.length, 0),
      fragileLocators: specs.reduce((n, s) => n + s.fragile.length, 0), pauses: specs.reduce((n, s) => n + s.pauses.length, 0), processEnvInSpecs: specs.reduce((n, s) => n + s.processEnv.length, 0),
    },
    tagCounts: Object.fromEntries(Object.entries(tagCounts).sort((a, b) => b[1] - a[1])),
    duplicateTitles: [...titles.entries()].filter(([, w]) => w.length > 1 && !/\{…\}/.test(w[0])).map(([title, where]) => ({ title, where })).slice(0, 200),
    reusedKeys: [...keys.entries()].filter(([, w]) => w.length > 1).map(([key, where]) => ({ key, where })).slice(0, 200),
  };
  // Hard waits and fragile locators also live in page objects; count them for the health view.
  const nonSpec = all.filter((f) => /\.(ts|js)$/.test(f) && !specFiles.includes(f));
  const library = buildLibrary(repo, nonSpec, cfg);
  let poHard = 0, poFragile = 0;
  for (const f of nonSpec) { const p = parseSpec(readFileSync(f, "utf-8"), cfg); poHard += p.hardWaits.length; poFragile += p.fragile.length; }
  inventory.totals.hardWaitsOutsideSpecs = poHard;
  inventory.totals.fragileLocatorsOutsideSpecs = poFragile;
  inventory.totals.libraryEntries = library.length;
  return { inventory, library };
}

export function healthScore(inv: Inventory): { score: number; findings: string[] } {
  const t = inv.totals;
  const findings: string[] = [];
  let score = 100;
  const pct = (a: number, b: number) => (b ? Math.round((100 * a) / b) : 0);
  const noKey = t.tests - t.testsWithXray;
  if (noKey) { const p = pct(noKey, t.tests); score -= Math.min(20, Math.ceil(p / 2)); findings.push(`${noKey} test(s) (${p}%) have no test-management key in the title; results cannot be traced`); }
  if (t.focused) { score -= 15; findings.push(`${t.focused} focused test(s) (.only) would silence the rest of the suite in CI`); }
  if (t.pauses) { score -= 10; findings.push(`${t.pauses} page.pause() call(s) would hang an unattended run`); }
  const waits = t.hardWaits + (t.hardWaitsOutsideSpecs ?? 0);
  if (waits) { score -= Math.min(20, waits); findings.push(`${waits} fixed wait(s) (${t.hardWaits} in specs, ${t.hardWaitsOutsideSpecs ?? 0} in page objects/helpers): main source of slow and flaky runs`); }
  const frag = t.fragileLocators + (t.fragileLocatorsOutsideSpecs ?? 0);
  if (frag) { score -= Math.min(15, Math.ceil(frag / 2)); findings.push(`${frag} fragile locator(s) (nth-child, XPath, generated CSS classes): first to break on a UI change`); }
  if (inv.duplicateTitles.length) { score -= Math.min(10, inv.duplicateTitles.length); findings.push(`${inv.duplicateTitles.length} duplicated test title(s): reports and Xray sync become ambiguous`); }
  if (inv.reusedKeys.length) findings.push(`${inv.reusedKeys.length} test-management key(s) used by more than one test (data-driven variants or copy-paste; review)`);
  if (t.skipped) findings.push(`${t.skipped} skipped/fixme test(s): confirm each has a reason and an owner`);
  if (t.processEnvInSpecs) { score -= Math.min(5, t.processEnvInSpecs); findings.push(`${t.processEnvInSpecs} direct process.env read(s) in specs (use the suite's environment accessor)`); }
  return { score: Math.max(0, score), findings };
}

export function healthMarkdown(inv: Inventory): string {
  const h = healthScore(inv);
  const t = inv.totals;
  const topTags = Object.entries(inv.tagCounts).slice(0, 10).map(([k, v]) => [k, v]);
  return [
    `# Automation suite health — ${inv.repo}`, "", `Scanned ${inv.scannedAt}. Static read only: nothing was executed.`, "",
    `**Health score: ${h.score}/100**`, "",
    mdTable(["Measure", "Value"], [
      ["Spec files", t.specFiles], ["Tests", t.tests], ["Tests with a test-management key", `${t.testsWithXray} (${t.tests ? Math.round((100 * t.testsWithXray) / t.tests) : 0}%)`],
      ["Unique keys", t.uniqueXrayKeys], ["Tests with a tag", t.testsWithTag], ["Skipped / fixme", t.skipped], ["Focused (.only)", t.focused], ["page.pause()", t.pauses],
      ["Fixed waits in specs / elsewhere", `${t.hardWaits} / ${t.hardWaitsOutsideSpecs ?? 0}`], ["Fragile locators in specs / elsewhere", `${t.fragileLocators} / ${t.fragileLocatorsOutsideSpecs ?? 0}`],
      ["Reusable automation symbols found", t.libraryEntries ?? 0],
    ]), "",
    "## Findings", "", ...(h.findings.length ? h.findings.map((f) => `- ${f}`) : ["- None."]), "",
    "## Projects", "", inv.projects.length ? mdTable(["Project", "Test dir", "Specs"], inv.projects.map((p) => [p.name, p.testDir ?? "", inv.specs.filter((s) => s.project === p.name).length])) : "No projects found in playwright.config.", "",
    "## Tags", "", topTags.length ? mdTable(["Tag", "Tests"], topTags) : "No tags.", "",
    "## Worst files", "", mdTable(["File", "Tests", "Fixed waits", "Fragile locators", "Without key"], inv.specs.map((s) => [s.file, s.tests.length, s.hardWaits.length, s.fragile.length, s.tests.filter((x) => !x.xray.length).length]).sort((a, b) => (Number(b[2]) + Number(b[3]) + Number(b[4])) - (Number(a[2]) + Number(a[3]) + Number(a[4]))).slice(0, 15)), "",
  ].join("\n");
}

export async function scanCmd(a: Args, cfg: Config, outDir: string): Promise<number> {
  const repo = resolve(a._[1] ?? str(a, "repo") ?? cfg.suite?.repo ?? "");
  if (!repo || !existsSync(repo)) die(`automation repo not found: ${repo || "(none)"} — pass the path, or set suite.repo in the profile`);
  const { inventory, library } = scan(repo, cfg);
  writeJson(join(outDir, "suite-inventory.json"), inventory);
  writeJson(join(outDir, "step-library.json"), { repo: inventory.repo, generatedAt: inventory.scannedAt, entries: library });
  writeText(join(outDir, "suite-health.md"), healthMarkdown(inventory));
  const h = healthScore(inventory);
  const kinds = library.reduce((m: Record<string, number>, e) => ((m[e.kind] = (m[e.kind] ?? 0) + 1), m), {});
  console.log(`suite ${inventory.repo}: ${inventory.totals.specFiles} spec files, ${inventory.totals.tests} tests, ${inventory.totals.uniqueXrayKeys} keys, health ${h.score}/100`);
  console.log(`step library: ${library.length} symbols (${Object.entries(kinds).map(([k, v]) => `${k} ${v}`).join(", ")})`);
  for (const f of h.findings.slice(0, 5)) console.log(`  - ${f}`);
  console.log(`wrote ${join(outDir, "suite-inventory.json")}, step-library.json, suite-health.md`);
  return 0;
}
