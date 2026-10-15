// qz-ta-results.ts — make a run mean something, without changing what happened.
//   results : read a Playwright JSON report (or an Allure results folder); honest status per test,
//             failures grouped by root-cause signature, flaky tests, an Xray execution file for the QA lead
//             to import, and AC coverage when the case set is given. A failure is never turned into a skip.
//   heal    : for test-side failures (locator, timing), propose a fix with evidence as a heal-proposal;
//             for likely product defects, draft a defect report instead. Nothing is applied or filed.

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import type { LibEntry } from "./qz-ta-scan.ts";
import { type Args, type CaseSet, type Config, die, jaccard, mdTable, nowIso, sha256, shingles, str, tokens, tryJson, walk, writeJson, writeText } from "./qz-ta-lib.ts";

export interface TR { title: string; file: string; line?: number; project?: string; xrayKey?: string; status: "passed" | "failed" | "flaky" | "skipped" | "timedOut" | "interrupted"; retries: number; durationMs: number; error?: string; stack?: string; errorClass?: string; signature?: string; attachments?: string[] }

const DEFAULT_CLASSES: [string, string][] = [
  ["auth", "\\b(401|403)\\b|unauthori[sz]ed|forbidden|token (is )?expired|invalid_token|login failed"],
  ["environment", "ECONNREFUSED|ENOTFOUND|EAI_AGAIN|ECONNRESET|getaddrinfo|net::ERR_|\\b50[234]\\b|socket hang up|certificate|browserType\\.launch"],
  ["locator", "strict mode violation|waiting for (locator|getBy)|locator\\.(click|fill|check|selectOption|hover|press|type)|element is not (visible|attached|enabled)|resolved to \\d+ elements|No node found|getBy\\w+\\(.*\\) resolved to 0"],
  ["timing", "Timeout \\d+ms exceeded|timed out|Test timeout|navigation.*timeout"],
  ["data", "\\b409\\b|conflict|already exists|duplicate key|\\b404\\b|not found|no rows|test data"],
  ["assertion", "expect\\(|toBe|toEqual|toHaveText|toContainText|toHaveValue|toHaveCount|Expected|Received"],
];
export function classify(msg: string, cfg: Config): string {
  const classes: [string, string][] = cfg.results?.errorClasses ? Object.entries(cfg.results.errorClasses) as [string, string][] : DEFAULT_CLASSES;
  for (const [k, re] of classes) if (new RegExp(re, "i").test(msg)) return k;
  return msg ? "unknown" : "none";
}
export function signature(cls: string, msg: string): string {
  const norm = msg.split("\n").slice(0, 3).join(" ")
    .replace(/\x1b\[[0-9;]*m/g, "").replace(/(['"`])(?:(?!\1).){0,200}\1/g, "<s>").replace(/\b[0-9a-f]{8,}\b/gi, "<h>").replace(/\d+(\.\d+)?/g, "<n>")
    .replace(/(\/|\\)[\w./\\-]+/g, "<path>").replace(/\s+/g, " ").trim().slice(0, 240);
  return `${cls}:${sha256(norm).slice(0, 10)}`;
}

function fromPlaywright(rep: any, cfg: Config): TR[] {
  const out: TR[] = [];
  const keyRe = new RegExp(cfg.xray?.keyPattern ?? "[A-Z][A-Z0-9]+-\\d+");
  const visit = (s: any, prefix: string[]) => {
    for (const sp of s.specs ?? []) for (const t of sp.tests ?? []) {
      const results = t.results ?? [];
      const last = results[results.length - 1] ?? {};
      const errs = results.flatMap((r: any) => [r.error, ...(r.errors ?? [])]).filter(Boolean);
      const msg = (errs[0]?.message ?? "").replace(/\x1b\[[0-9;]*m/g, "");
      let status: TR["status"] = t.status === "flaky" ? "flaky" : t.status === "skipped" ? "skipped" : t.status === "expected" ? (t.expectedStatus === "skipped" ? "skipped" : "passed") : last.status === "timedOut" ? "timedOut" : last.status === "interrupted" ? "interrupted" : "failed";
      const title = sp.title as string;
      const tags = (sp.tags ?? []).map((x: string) => (x.startsWith("@") ? x : `@${x}`));
      const r: TR = { title: tags.length && !tags.every((g: string) => title.includes(g)) ? `${title} ${tags.join(" ")}` : title, file: sp.file ?? s.file ?? "", line: sp.line, project: t.projectName, xrayKey: title.match(keyRe)?.[0], status, retries: Math.max(0, results.length - 1), durationMs: results.reduce((n: number, x: any) => n + (x.duration ?? 0), 0) };
      if (msg) { r.error = msg.slice(0, 2000); r.stack = (errs[0]?.stack ?? "").slice(0, 3000); r.errorClass = classify(msg, cfg); r.signature = signature(r.errorClass, msg); }
      r.attachments = results.flatMap((x: any) => (x.attachments ?? []).map((at: any) => at.path).filter(Boolean)).slice(0, 10);
      out.push(r);
    }
    for (const c of s.suites ?? []) visit(c, [...prefix, c.title]);
  };
  for (const s of rep.suites ?? []) visit(s, [s.title]);
  return out;
}

function fromAllure(dir: string, cfg: Config): TR[] {
  const keyRe = new RegExp(cfg.xray?.keyPattern ?? "[A-Z][A-Z0-9]+-\\d+");
  const by = new Map<string, any[]>();
  for (const f of readdirSync(dir).filter((x) => x.endsWith("-result.json"))) { const j = tryJson(join(dir, f)); if (!j) continue; const k = j.historyId ?? j.fullName ?? j.name; by.set(k, [...(by.get(k) ?? []), j]); }
  const out: TR[] = [];
  for (const rs of by.values()) {
    rs.sort((a, b) => (a.start ?? 0) - (b.start ?? 0));
    const last = rs[rs.length - 1];
    const anyFail = rs.some((x) => x.status === "failed" || x.status === "broken");
    const status: TR["status"] = last.status === "passed" ? (anyFail ? "flaky" : "passed") : last.status === "skipped" ? "skipped" : "failed";
    const msg = rs.map((x) => x.statusDetails?.message).find(Boolean) ?? "";
    const file = (last.labels ?? []).find((l: any) => l.name === "suite" || l.name === "package")?.value ?? "";
    const r: TR = { title: last.name, file, project: (last.labels ?? []).find((l: any) => l.name === "parentSuite")?.value, xrayKey: String(last.name).match(keyRe)?.[0], status, retries: rs.length - 1, durationMs: rs.reduce((n, x) => n + ((x.stop ?? 0) - (x.start ?? 0)), 0) };
    if (msg) { r.error = msg.slice(0, 2000); r.stack = (rs.map((x) => x.statusDetails?.trace).find(Boolean) ?? "").slice(0, 3000); r.errorClass = classify(msg, cfg); r.signature = signature(r.errorClass, msg); }
    out.push(r);
  }
  return out;
}

const CAUSE: Record<string, string> = { locator: "test-side: the page changed or the locator is brittle (heal proposal)", timing: "test-side or environment: slow page, fixed wait, or missing wait-for-state", auth: "environment: credentials, token or role setup", environment: "environment: service or host unreachable — not a product or test defect until it is reachable", data: "test data: record missing, already present, or not cleaned up", assertion: "possible product defect: the app returned something other than expected (review before healing)", unknown: "needs a person to read the trace" };

export function insights(tests: TR[], runId: string, report: string, set: CaseSet | null): any {
  const failed = tests.filter((t) => ["failed", "timedOut", "interrupted"].includes(t.status));
  const clusters = new Map<string, TR[]>();
  for (const t of failed.concat(tests.filter((x) => x.status === "flaky"))) if (t.signature) clusters.set(t.signature, [...(clusters.get(t.signature) ?? []), t]);
  const sum = { total: tests.length, passed: tests.filter((t) => t.status === "passed").length, failed: failed.length, flaky: tests.filter((t) => t.status === "flaky").length, skipped: tests.filter((t) => t.status === "skipped").length, durationMs: tests.reduce((n, t) => n + t.durationMs, 0), passRate: 0 };
  sum.passRate = sum.total - sum.skipped ? Math.round((1000 * (sum.passed + sum.flaky)) / (sum.total - sum.skipped)) / 10 : 0;
  let acCoverage: any;
  if (set) {
    const map: Record<string, { cases: number; run: number; passed: number }> = {};
    for (const c of set.cases) for (const ac of c.trace.acIds) {
      map[ac] = map[ac] ?? { cases: 0, run: 0, passed: 0 };
      map[ac].cases++;
      const sig = shingles(c.automation.testTitle ?? c.title);
      const hit = tests.find((t) => (c.xrayKey !== "PENDING" && t.xrayKey === c.xrayKey) || jaccard(sig, shingles(t.title)) >= 0.6);
      if (hit) { map[ac].run++; if (hit.status === "passed" || hit.status === "flaky") map[ac].passed++; }
    }
    acCoverage = map;
  }
  return {
    runId, report, generatedAt: nowIso(), summary: sum,
    tests: tests.map(({ stack, attachments, error, ...t }) => t),
    clusters: [...clusters.entries()].map(([s, ts]) => ({ signature: s, errorClass: ts[0].errorClass ?? "unknown", count: ts.length, sample: (ts[0].error ?? "").split("\n")[0].slice(0, 240), tests: ts.map((t) => t.xrayKey ?? t.title).slice(0, 50), likelyCause: CAUSE[ts[0].errorClass ?? "unknown"] })).sort((a, b) => b.count - a.count),
    ...(acCoverage ? { acCoverage } : {}),
  };
}

export function xrayExecution(tests: TR[], cfg: Config, summary: string): any {
  const st: Record<string, string> = cfg.xray?.statusMap ?? { passed: "PASSED", flaky: "PASSED", failed: "FAILED", timedOut: "FAILED", interrupted: "ABORTED", skipped: "TODO" };
  const byKey = new Map<string, TR[]>();
  for (const t of tests) if (t.xrayKey) byKey.set(t.xrayKey, [...(byKey.get(t.xrayKey) ?? []), t]);
  return {
    info: { summary, description: "Generated locally by qz-ta results; import with the Xray execution import. Flaky = passed on retry (noted in the comment).", ...(cfg.xray?.testPlanKey ? { testPlanKey: cfg.xray.testPlanKey } : {}), startDate: nowIso(), finishDate: nowIso() },
    tests: [...byKey.entries()].map(([k, ts]) => {
      const worst = ts.find((t) => ["failed", "timedOut", "interrupted"].includes(t.status)) ?? ts.find((t) => t.status === "flaky") ?? ts[0];
      return { testKey: k, status: st[worst.status] ?? "TODO", comment: `${ts.length} run(s); ${worst.status}${worst.retries ? ` after ${worst.retries} retr${worst.retries > 1 ? "ies" : "y"}` : ""}${worst.error ? ` — ${worst.error.split("\n")[0].slice(0, 200)}` : ""}` };
    }),
  };
}

export async function resultsCmd(a: Args, cfg: Config, outDir: string): Promise<number> {
  const rep = a._[1];
  const allure = str(a, "allure");
  if (!rep && !allure) die("usage: qz-ta.ts results <playwright-report.json> | --allure <allure-results-dir> [--cases test-cases.json]");
  let tests: TR[];
  if (allure) { if (!existsSync(allure)) die(`not found: ${allure}`); tests = fromAllure(allure, cfg); }
  else { if (!existsSync(rep)) die(`not found: ${rep}`); tests = fromPlaywright(JSON.parse(readFileSync(rep, "utf-8")), cfg); }
  const set = tryJson<CaseSet>(str(a, "cases") || join(outDir, "test-cases.json"));
  const runId = str(a, "run-id") || `run-${nowIso().replace(/[:.]/g, "-")}`;
  const ins = insights(tests, runId, rep || allure, set);
  if (set) ins.workItem = set.workItem;
  writeJson(join(outDir, "run-insights.json"), ins);
  writeJson(join(outDir, "run-details.json"), { runId, tests });
  writeJson(join(outDir, "xray-execution.json"), xrayExecution(tests, cfg, `${set?.workItem ?? "Run"} ${runId}`));
  const s = ins.summary;
  writeText(join(outDir, "run-insights.md"), [`# Run insights — ${runId}`, "", `Total ${s.total} · passed ${s.passed} · failed ${s.failed} · flaky ${s.flaky} · skipped ${s.skipped} · pass rate ${s.passRate}% · ${Math.round(s.durationMs / 1000)} s`, "",
    "Statuses are reported as they happened: a retry pass is flaky, a failure stays a failure, and a skip is only what the suite itself skipped.", "",
    "## Failure clusters (same root-cause signature)", "", ins.clusters.length ? mdTable(["Signature", "Class", "Tests", "Likely cause", "Sample"], ins.clusters.map((c: any) => [c.signature, c.errorClass, c.count, c.likelyCause, c.sample])) : "No failures.", "",
    "## Flaky", "", tests.filter((t) => t.status === "flaky").map((t) => `- ${t.xrayKey ?? t.title} (${t.retries} retr${t.retries === 1 ? "y" : "ies"})`).join("\n") || "None.", "",
    ...(ins.acCoverage ? ["## Acceptance criteria executed", "", mdTable(["Criterion", "Cases", "Run", "Passed"], Object.entries(ins.acCoverage).map(([k, v]: any) => [k, v.cases, v.run, v.passed])), ""] : [])].join("\n"));
  console.log(`run ${runId}: ${s.total} tests · passed ${s.passed} · failed ${s.failed} · flaky ${s.flaky} · skipped ${s.skipped} · ${ins.clusters.length} failure cluster(s)`);
  for (const c of ins.clusters.slice(0, 5)) console.log(`  ${String(c.count).padStart(3)} × ${c.errorClass.padEnd(11)} ${c.likelyCause}`);
  console.log(`wrote ${join(outDir, "run-insights.json")}, run-insights.md, xray-execution.json`);
  return 0;
}

// ------------------------------------------------------------------ heal
function failingLocator(msg: string): string | null {
  const m = msg.match(/(locator\((['"`]).+?\2\)|getBy(?:Role|Text|Label|TestId|Placeholder|Title|AltText)\([^)]*\)(?:\.\w+\([^)]*\))*)/);
  return m ? m[1] : null;
}
function sourceLine(stack: string, repo: string): { file: string; line: number } | null {
  for (const m of stack.matchAll(/(?:at |\()([^\s()]+\.(?:ts|js)):(\d+):\d+/g)) {
    const f = m[1];
    if (/node_modules|playwright-core|@playwright/.test(f)) continue;
    const abs = existsSync(f) ? f : join(repo, f);
    if (existsSync(abs)) return { file: abs, line: Number(m[2]) };
  }
  return null;
}
const stemW = (w: string) => w.replace(/(ings|ing|ers|er|ed|es|s)$/, "").replace(/e$/, "");
function semanticAlternatives(loc: string, lib: LibEntry[], elementLib: any[] | null): { value: string; why: string; confidence: number }[] {
  const words = new Set([...tokens(loc.replace(/[#.\[\]=:'"`()>]/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2")).filter((w) => w.length > 2 && !["locator", "nth", "child", "div", "span", "xpath", "css", "button", "input"].includes(w))].map(stemW));
  const out: { value: string; why: string; confidence: number }[] = [];
  for (const e of elementLib ?? []) {
    if (e.verified === false) continue;
    const et = new Set(tokens(`${e.name ?? ""} ${e.label ?? ""} ${e.text ?? ""} ${e.testId ?? ""}`.replace(/[-_]/g, " ")).map(stemW));
    const shared = [...words].filter((w) => et.has(w)).length;
    if (shared) out.push({ value: e.locator ?? e.value ?? (e.role ? `getByRole('${e.role}', { name: '${e.name}' })` : ""), why: `probe element "${e.name ?? e.text}" (${shared} shared word${shared > 1 ? "s" : ""}, verified unique)`, confidence: Math.min(0.9, 0.4 + 0.2 * shared) });
  }
  for (const e of lib.filter((x) => x.kind === "page-object" || x.kind === "base-page")) {
    const shared = [...words].filter((w) => e.tokens.map(stemW).includes(w)).length;
    if (shared >= 1) out.push({ value: `${e.owner ? e.owner + "." : ""}${e.symbol}()`, why: `existing page-object method ${e.file}:${e.line} (${shared} shared word${shared > 1 ? "s" : ""})`, confidence: Math.min(0.7, 0.3 + 0.15 * shared) });
  }
  if (!out.length && /nth-child|xpath|\/\/|>/.test(loc)) out.push({ value: "page.getByRole('<role>', { name: '<accessible name>' })", why: "replace a structural locator with a role + name locator (fill in from the trace snapshot)", confidence: 0.3 });
  return out.sort((x, y) => y.confidence - x.confidence).slice(0, 3);
}

export async function healCmd(a: Args, cfg: Config, outDir: string): Promise<number> {
  const det = tryJson<{ tests: TR[] }>(str(a, "details") || join(outDir, "run-details.json"));
  if (!det) die("heal needs run-details.json from `results` (or --details <file>)");
  const repo = str(a, "repo") || cfg.suite?.repo || ".";
  const lib = tryJson<{ entries: LibEntry[] }>(str(a, "library") || join(outDir, "step-library.json"))?.entries ?? [];
  const elementLib = str(a, "elements") ? tryJson<any[]>(str(a, "elements")) : null;
  const failed = det.tests.filter((t) => ["failed", "timedOut", "flaky"].includes(t.status));
  const proposals: any[] = [];
  const defects: string[] = [];
  let n = 0;
  for (const t of failed) {
    const cls = t.errorClass ?? "unknown";
    const src = t.stack ? sourceLine(t.stack, repo) : null;
    const lineText = src ? readFileSync(src.file, "utf-8").split("\n")[src.line - 1] ?? "" : "";
    const evidence = [`${t.status}${t.retries ? ` after ${t.retries} retr${t.retries > 1 ? "ies" : "y"}` : ""}: ${(t.error ?? "").split("\n")[0].slice(0, 200)}`, ...(src ? [`${relative(process.cwd(), src.file)}:${src.line}: ${lineText.trim().slice(0, 160)}`] : []), ...(t.attachments ?? []).filter((x) => /trace|error-context|png/.test(x)).slice(0, 3).map((x) => `attachment ${x}`)];
    if (cls === "locator") {
      const loc = failingLocator(t.error ?? "") ?? (lineText.match(/(page\.locator\([^)]*\)|getBy\w+\([^)]*\))/)?.[1] ?? null);
      // A semantic locator that passed on retry is a timing problem, not a locator problem: do not replace it.
      if (loc && /^getBy/.test(loc) && t.status === "flaky") {
        proposals.push({ id: `HEAL-${String(++n).padStart(3, "0")}`, test: t.xrayKey ?? t.title, file: src ? relative(process.cwd(), src.file) : t.file, classification: "timing", confidence: 0.6, change: { kind: "none" }, evidence: [...evidence, `${loc} is already a role/label/test-id locator and the test passed on retry: the element appeared late. Wait for the state the step depends on (expect(...).toBeVisible()) or look at the page's load time; do not change the locator.`], status: "proposed" });
        continue;
      }
      // The locator is often declared on another line of the same file (a page-object property): patch it there.
      let srcFile = src?.file, srcLine = src?.line ?? 0, srcText = lineText;
      if (loc && src && !lineText.includes(loc)) {
        const bare = loc.replace(/^locator\((['"`])(.*)\1\)$/, "$2");
        const ls = readFileSync(src.file, "utf-8").split("\n");
        const k = ls.findIndex((l) => l.includes(bare));
        if (k >= 0) { srcLine = k + 1; srcText = ls[k]; }
      }
      const alts = loc ? semanticAlternatives(loc, lib, elementLib) : [];
      const best = alts[0];
      const bareLoc = loc ? loc.replace(/^locator\((['"`])(.*)\1\)$/, "$2") : "";
      const canPatch = !!(srcFile && loc && best && srcText.includes(bareLoc) && !best.value.includes("<"));
      const fileRel = srcFile ? relative(process.cwd(), srcFile) : t.file;
      proposals.push({ id: `HEAL-${String(++n).padStart(3, "0")}`, test: t.xrayKey ?? t.title, file: fileRel, classification: "locator", confidence: Math.round((best?.confidence ?? 0.2) * 100) / 100, change: { kind: best ? "replace-locator" : "none", ...(srcLine ? { line: srcLine } : {}), ...(loc ? { before: loc } : {}), ...(best ? { after: best.value } : {}), ...(canPatch ? { patch: `--- a/${fileRel}\n+++ b/${fileRel}\n@@ -${srcLine} +${srcLine} @@\n-${srcText}\n+${srcText.replace(srcText.includes(loc!) ? loc! : bareLoc, srcText.includes(loc!) && /(page|this\.page)\.$/.test(srcText.slice(0, srcText.indexOf(loc!))) ? best!.value.replace(/^(this\.)?page\./, "") : best!.value)}\n` } : {}) }, evidence: [...evidence, ...(srcLine && srcLine !== src?.line ? [`locator declared at ${fileRel}:${srcLine}: ${srcText.trim().slice(0, 160)}`] : []), ...alts.map((x) => `candidate ${x.value}: ${x.why}`)], status: "proposed" });
    } else if (cls === "timing" && /waitForTimeout|waitForNumberOfSeconds/.test(lineText)) {
      proposals.push({ id: `HEAL-${String(++n).padStart(3, "0")}`, test: t.xrayKey ?? t.title, file: relative(process.cwd(), src!.file), classification: "timing", confidence: 0.5, change: { kind: "replace-wait", line: src!.line, before: lineText.trim(), after: "await expect(<the element the next step uses>).toBeVisible();" }, evidence, status: "proposed" });
    } else if (cls === "assertion") {
      const exp = (t.error ?? "").match(/Expected[^:]*:\s*(.+)/)?.[1]?.trim(); const rec = (t.error ?? "").match(/Received[^:]*:\s*(.+)/)?.[1]?.trim();
      defects.push([`## Possible defect — ${t.xrayKey ?? t.title}`, "", `- Test: ${t.title}`, `- File: ${t.file}${src ? `:${src.line}` : ""}`, `- Expected: ${exp ?? "(see error)"}`, `- Actual: ${rec ?? "(see error)"}`, `- Status: ${t.status}${t.retries ? ` (retried ${t.retries}×)` : ""}`, `- Evidence: ${evidence.slice(1).join("; ") || "error message only"}`, "", "Not healed: an assertion failure on a business value is reported, not patched. Confirm against the acceptance criterion before raising it in Jira.", ""].join("\n"));
    }
  }
  for (const p of proposals) { if (!p.change.patch) delete p.change.patch; writeJson(join(outDir, "heal", `${p.id}.heal-proposal.json`), p); }
  writeText(join(outDir, "heal", "heal-summary.md"), [`# Heal proposals`, "", "Every proposal changes a test and therefore goes back through the same approval as the test plan. Nothing here has been applied.", "", proposals.length ? mdTable(["Proposal", "Test", "Class", "Confidence", "Before", "After"], proposals.map((p) => [p.id, p.test, p.classification, p.confidence, p.change.before ?? "", p.change.after ?? ""])) : "No test-side failures to heal.", ""].join("\n"));
  if (defects.length) writeText(join(outDir, "heal", "defect-drafts.md"), [`# Defect drafts (not filed)`, "", ...defects].join("\n"));
  console.log(`heal: ${failed.length} failing/flaky test(s) → ${proposals.length} heal proposal(s), ${defects.length} defect draft(s); nothing applied. See ${join(outDir, "heal")}`);
  return 0;
}
