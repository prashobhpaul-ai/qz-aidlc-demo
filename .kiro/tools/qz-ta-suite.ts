// qz-ta-suite.ts — assemble runnable suites and pick tests for a change.
//   suite  : smoke / regression / risk-based / change-based (and nightly) from the approved cases plus
//            related tests the suite already has, each with a runtime estimate, a budget and the exact
//            command to run it in the existing framework and CI.
//   impact : which existing tests a code change touches (path rules from the profile + name matching + history).

import { existsSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, resolve } from "node:path";
import type { Basis } from "./qz-ta-intake.ts";
import type { Inventory } from "./qz-ta-scan.ts";
import { type Args, type CaseSet, type Config, type TestCase, die, flag, jaccard, matchesAny, mdTable, nowIso, num, readJson, shingles, str, tokens, tryJson, writeJson, writeText } from "./qz-ta-lib.ts";

export interface HistoryRow { title: string; file: string; xray?: string; status: string; retry?: number; durationMs?: number; mode?: string; ts?: string }
export function loadHistory(file: string): HistoryRow[] {
  if (!file || !existsSync(file)) return [];
  return readFileSync(file, "utf-8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((r) => r && r.mode !== "fallback" && r.mode !== "cached");
}
export function historyStats(rows: HistoryRow[]): Map<string, { runs: number; fails: number; flaky: number; medianMs: number }> {
  const by = new Map<string, HistoryRow[]>();
  for (const r of rows) { const k = r.xray || `${r.file}::${r.title}`; by.set(k, [...(by.get(k) ?? []), r]); }
  const out = new Map<string, { runs: number; fails: number; flaky: number; medianMs: number }>();
  for (const [k, rs] of by) {
    const d = rs.map((r) => r.durationMs ?? 0).filter(Boolean).sort((a, b) => a - b);
    out.set(k, { runs: rs.length, fails: rs.filter((r) => r.status === "failed" || r.status === "timedOut").length, flaky: rs.filter((r) => r.status === "flaky" || (r.status === "passed" && (r.retry ?? 0) > 0)).length, medianMs: d.length ? d[Math.floor(d.length / 2)] : 0 });
  }
  return out;
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/"/g, '\\"');

interface Member { ref: string; source: "new" | "existing"; level?: string; priority?: string; why?: string; minutes: number; risk: number; grep: string; project?: string; title: string }

function minutesFor(level: string | undefined, cfg: Config, hist?: { medianMs: number }): number {
  if (hist?.medianMs) return Math.round((hist.medianMs / 60000) * 100) / 100;
  return cfg.suites?.minutesPerTest?.[level ?? "api"] ?? (level === "ui" ? 2.5 : level === "manual" ? 10 : 0.3);
}

export function commandFor(members: Member[], cfg: Config): { command: string; grep: string; project?: string; ciParameters: Record<string, string> } {
  const tmpl: string = cfg.run?.command ?? 'npx playwright test{project} --grep "{grep}"';
  const byProject = new Map<string, Member[]>();
  for (const m of members.filter((x) => x.level !== "manual")) { const p = m.project ?? ""; byProject.set(p, [...(byProject.get(p) ?? []), m]); }
  const cmds: string[] = [];
  let grepAll = "";
  for (const [p, ms] of byProject) {
    const grep = [...new Set(ms.map((m) => m.grep))].join("|");
    grepAll = grepAll ? `${grepAll}|${grep}` : grep;
    cmds.push(tmpl.replace("{project}", p ? ` --project=${p}` : "").replace("{grep}", grep));
  }
  const projects = [...byProject.keys()].filter(Boolean);
  return { command: cmds.join(" && ") || "(no automated members)", grep: grepAll, project: projects.length === 1 ? projects[0] : undefined, ciParameters: { ...(cfg.run?.ciParameters ?? {}), GREP: grepAll, PROJECTS: projects.join(",") } };
}

export function assemble(set: CaseSet, basis: Basis | null, inv: Inventory | null, history: HistoryRow[], impacted: string[], cfg: Config, includeDrafts: boolean) {
  const stats = historyStats(history);
  const projectFor = (level?: string) => cfg.projects?.[level ?? ""] ?? undefined;
  const newCases = set.cases.filter((c) => c.status === "approved" || c.status === "reviewed" || (includeDrafts && c.status === "draft"));
  const asMember = (c: TestCase, why: string): Member => {
    const known = c.xrayKey !== "PENDING";
    const title = c.automation.testTitle ?? c.title;
    return { ref: known ? c.xrayKey : c.id, source: "new", level: c.level, priority: c.priority, why, minutes: minutesFor(c.level, cfg, stats.get(c.xrayKey)), risk: c.risk.score, grep: known ? c.xrayKey : esc(title.slice(0, 80)), project: projectFor(c.level), title };
  };
  // Existing tests related to this work item: by key, by words of the title/interfaces/parameters, or by impact.
  const camelSplit = (t: string) => t.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[/_.-]/g, " ");
  const GENERIC = new Set(["test", "tests", "spec", "create", "update", "delete", "data", "reference", "happy", "case", "invalid", "valid", "type", "types", "code", "name", "value"]);
  const words = new Set(tokens(camelSplit([basis?.title ?? "", ...(basis?.interfaces ?? []).map((i) => i.name)].join(" "))).filter((t) => t.length > 3 && !GENERIC.has(t)));
  const ws = shingles([...words].join(" "));
  const existing: Member[] = [];
  for (const sp of inv?.specs ?? []) for (const t of sp.tests) {
    const key = t.xray[0];
    const ref = key ?? `${sp.file}:${t.line}`;
    const tt = new Set(tokens(camelSplit(`${t.title} ${sp.file.split("/").pop()}`)));
    const overlap = [...words].filter((w) => tt.has(w)).length;
    const sim = jaccard(ws, shingles(camelSplit(`${t.title} ${sp.file.split("/").pop()}`)));
    const isImpacted = impacted.includes(ref) || impacted.includes(sp.file);
    if (!(isImpacted || overlap >= (cfg.suites?.relatedMinWordOverlap ?? 2) || sim >= 0.3)) continue;
    const st = stats.get(key ?? `${sp.file}::${t.title}`);
    const lvl = (Object.entries(cfg.projects ?? {}).find(([, p]) => p === sp.project)?.[0]) ?? (/\/ui\//.test(sp.file) ? "ui" : "api");
    const failRate = st && st.runs ? st.fails / st.runs : 0;
    const literal = t.title.split("{…}").map((x) => x.trim()).sort((x, y) => y.length - x.length)[0] ?? t.title;
    existing.push({ ref, source: "existing", level: lvl, priority: t.tags.some((x) => /smoke/i.test(x)) ? "P1" : "P3", why: isImpacted ? "touched by the change" : `related (${overlap} shared words)`, minutes: minutesFor(lvl, cfg, st), risk: Math.round(Math.min(9, 3 + failRate * 6 + (isImpacted ? 2 : 0))), grep: key ?? esc(literal.slice(0, 80)), project: sp.project, title: t.title });
  }
  const flakyRefs = new Set([...stats.entries()].filter(([, s]) => s.runs >= 3 && s.flaky / s.runs >= (cfg.suites?.flakyThreshold ?? 0.1)).map(([k]) => k));
  const budgetFit = (ms: Member[], budget?: number) => {
    if (!budget) return { kept: ms, dropped: [] as Member[] };
    const sorted = [...ms].sort((a, b) => b.risk - a.risk || a.minutes - b.minutes);
    const kept: Member[] = [], dropped: Member[] = [];
    let t = 0;
    for (const m of sorted) { if (t + m.minutes <= budget) { kept.push(m); t += m.minutes; } else dropped.push(m); }
    return { kept, dropped };
  };
  const sCfg = cfg.suites ?? {};
  const defs: { id: string; kind: string; purpose: string; pick: () => Member[]; budget?: number }[] = [
    { id: "smoke", kind: "smoke", purpose: "Fast confidence after every deploy: P1 cases for this work item plus related smoke tests the suite already has.", pick: () => [...newCases.filter((c) => c.priority === "P1" && c.automation.candidate && (sCfg.smoke?.types ?? ["functional", "e2e", "parity", "auth"]).includes(c.type)).map((c) => asMember(c, "P1 happy path for this work item")), ...existing.filter((e) => e.priority === "P1")], budget: sCfg.smoke?.budgetMinutes ?? 15 },
    { id: "regression", kind: "regression", purpose: "Everything approved for this work item plus every related existing test.", pick: () => [...newCases.filter((c) => c.automation.candidate).map((c) => asMember(c, "approved case")), ...existing], budget: sCfg.regression?.budgetMinutes },
    { id: "risk", kind: "risk", purpose: "Highest-risk tests first (risk score from the test basis and failure history); run first when time is short.", pick: () => [...newCases.filter((c) => c.automation.candidate).map((c) => asMember(c, `risk ${c.risk.score}`)), ...existing].sort((a, b) => b.risk - a.risk).slice(0, sCfg.risk?.top ?? 20), budget: sCfg.risk?.budgetMinutes },
  ];
  if (impacted.length) defs.push({ id: "change", kind: "change", purpose: "Tests touched by the code change (path rules, name matching, history).", pick: () => existing.filter((e) => e.why === "touched by the change"), budget: sCfg.change?.budgetMinutes });
  const manual = newCases.filter((c) => !c.automation.candidate);
  const suites = defs.map((d) => {
    const all = d.pick().filter((m) => !flakyRefs.has(m.ref));
    const { kept, dropped } = budgetFit(all, d.budget);
    const est = Math.round(kept.reduce((n, m) => n + m.minutes, 0) * 10) / 10;
    const cmd = commandFor(kept, cfg);
    return {
      id: `${set.workItem}-${d.id}`, name: `${set.workItem} ${d.id}`, kind: d.kind, purpose: d.purpose,
      members: kept.map((m) => ({ ref: m.ref, source: m.source, level: m.level, priority: m.priority, why: m.why })),
      tags: d.kind === "smoke" ? [cfg.tags?.api?.smoke ?? "@smoke"] : undefined,
      ...(cmd.project ? { project: cmd.project } : {}), grep: cmd.grep, command: cmd.command, estimatedMinutes: est,
      ...(d.budget ? { budgetMinutes: d.budget, overBudget: dropped.length > 0 } : {}), ciParameters: cmd.ciParameters,
      $dropped: dropped.map((m) => m.ref),
    };
  });
  return { suites, manual, flaky: [...flakyRefs], existingRelated: existing.length };
}

export async function suiteCmd(a: Args, cfg: Config, outDir: string): Promise<number> {
  const setFile = a._[1] ?? join(outDir, "test-cases.json");
  if (!existsSync(setFile)) die(`test cases not found: ${setFile}`);
  const set = readJson<CaseSet>(setFile);
  const basis = tryJson<Basis>(str(a, "basis") || join(outDir, "test-basis.json"));
  const inv = tryJson<Inventory>(str(a, "inventory") || join(outDir, "suite-inventory.json"));
  const histFile = str(a, "history") || cfg.history?.file || "";
  const history = loadHistory(histFile ? resolve(histFile) : "");
  const impact = tryJson<{ impacted: { ref: string }[] }>(str(a, "impact") || join(outDir, "impact.json"));
  const includeDrafts = flag(a, "include-drafts");
  const approved = set.cases.filter((c) => c.status === "approved" || c.status === "reviewed").length;
  if (!approved && !includeDrafts) { console.error("! no reviewed or approved cases yet; approve the case set at the gate first, or pass --include-drafts for a preview"); return 3; }
  const r = assemble(set, basis, inv, history, (impact?.impacted ?? []).map((x) => x.ref), cfg, includeDrafts);
  const out = { workItem: set.workItem, generatedAt: nowIso(), suites: r.suites.map(({ $dropped, ...s }) => s) };
  writeJson(join(outDir, "test-suites.json"), out);
  const md = [`# Suites — ${set.workItem}`, "", `${includeDrafts ? "**Preview from draft cases.** " : ""}Related existing tests found: ${r.existingRelated}. Flaky tests held out: ${r.flaky.length ? r.flaky.join(", ") : "none"}. Manual cases (run by a person): ${r.manual.length}.`, "",
    ...r.suites.flatMap((s) => [`## ${s.name} (${s.kind})`, "", s.purpose, "", `Members ${s.members.length} · estimated ${s.estimatedMinutes} min${s.budgetMinutes ? ` · budget ${s.budgetMinutes} min${s.overBudget ? ` · **over budget: dropped ${s.$dropped.length} lowest-risk test(s)**` : ""}` : ""}`, "", "```", s.command, "```", "", s.members.length ? mdTable(["Ref", "Source", "Level", "Priority", "Why"], s.members.slice(0, 60).map((m) => [m.ref, m.source, m.level ?? "", m.priority ?? "", m.why ?? ""])) : "No members.", ""]),
    ...(r.manual.length ? ["## Manual cases", "", mdTable(["Case", "Title", "Why manual"], r.manual.map((c) => [c.id, c.title.slice(0, 80), c.automation.reasons.slice(-1)[0] ?? ""])), ""] : [])].join("\n");
  writeText(join(outDir, "test-suites.md"), md);
  for (const s of r.suites) console.log(`${s.kind.padEnd(10)} ${String(s.members.length).padStart(4)} tests  ~${s.estimatedMinutes} min${s.overBudget ? " (budget applied)" : ""}`);
  console.log(`wrote ${join(outDir, "test-suites.json")} and test-suites.md`);
  return 0;
}

export async function impactCmd(a: Args, cfg: Config, outDir: string): Promise<number> {
  let changed: string[] = [];
  const list = str(a, "changed");
  if (list) changed = readFileSync(list, "utf-8").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  else if (str(a, "base")) {
    const repo = resolve(str(a, "repo") || ".");
    const r = spawnSync("git", ["-C", repo, "diff", "--name-only", `${str(a, "base")}...HEAD`], { encoding: "utf-8" });
    if (r.status !== 0) die(`git diff failed in ${repo}: ${(r.stderr || "").trim()}`);
    changed = r.stdout.split("\n").filter(Boolean);
  } else die("usage: qz-ta.ts impact --changed <file-list.txt> | --base <ref> [--repo <app-repo>] [--inventory <suite-inventory.json>]");
  const inv = tryJson<Inventory>(str(a, "inventory") || join(outDir, "suite-inventory.json"));
  if (!inv) die("impact needs the suite inventory (run scan first)");
  const rules: { paths: string[]; tags?: string[]; specs?: string[]; words?: string[] }[] = cfg.impact?.map ?? [];
  const hits = new Map<string, { ref: string; file: string; title: string; reasons: Set<string>; score: number }>();
  const hit = (ref: string, file: string, title: string, reason: string, w: number) => { const h = hits.get(ref) ?? { ref, file, title, reasons: new Set<string>(), score: 0 }; h.reasons.add(reason); h.score += w; hits.set(ref, h); };
  for (const ch of changed) {
    const matched = rules.filter((r) => matchesAny(ch, r.paths));
    const chWords = new Set(tokens(ch.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[/_.-]/g, " ")).filter((w) => w.length > 4 && !(cfg.impact?.ignoreWords ?? ["java", "main", "src", "test", "tests", "impl", "service", "controller", "spec", "index"]).includes(w)));
    for (const sp of inv.specs) for (const t of sp.tests) {
      const ref = t.xray[0] ?? `${sp.file}:${t.line}`;
      for (const r of matched) {
        if (r.specs?.some((g) => matchesAny(sp.file, [g]))) hit(ref, sp.file, t.title, `rule: ${r.paths[0]} → ${sp.file}`, 3);
        if (r.tags?.some((tg) => t.tags.includes(tg))) hit(ref, sp.file, t.title, `rule: ${r.paths[0]} → ${r.tags.join(",")}`, 3);
        if (r.words?.some((w) => t.title.toLowerCase().includes(w.toLowerCase()))) hit(ref, sp.file, t.title, `rule: ${r.paths[0]} → "${r.words.join("/")}"`, 2);
      }
      const tt = new Set(tokens(`${t.title} ${sp.file}`.replace(/([a-z])([A-Z])/g, "$1 $2")));
      const shared = [...chWords].filter((w) => tt.has(w));
      if (shared.length >= (cfg.impact?.minSharedWords ?? 1)) hit(ref, sp.file, t.title, `name: ${ch.split("/").pop()} ~ ${shared.join(",")}`, shared.length);
    }
  }
  const ranked = [...hits.values()].sort((x, y) => y.score - x.score).slice(0, num(a, "top", cfg.impact?.top ?? 200));
  writeJson(join(outDir, "impact.json"), { changed, generatedAt: nowIso(), impacted: ranked.map((h) => ({ ref: h.ref, file: h.file, title: h.title, score: h.score, reasons: [...h.reasons] })) });
  writeText(join(outDir, "impact.md"), [`# Change impact`, "", `Changed files: ${changed.length}. Tests selected: ${ranked.length}.`, "", mdTable(["Test", "File", "Score", "Why"], ranked.slice(0, 80).map((h) => [h.ref, h.file, h.score, [...h.reasons].slice(0, 2).join("; ")])), ""].join("\n"));
  console.log(`impact: ${changed.length} changed file(s) → ${ranked.length} test(s); wrote ${join(outDir, "impact.json")}`);
  return 0;
}
