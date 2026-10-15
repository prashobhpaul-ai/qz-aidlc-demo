// qz-ta-data.ts — synthetic test data from the parameter model, deterministic per seed.
//   data    : valid and invalid values per parameter, N complete valid records, and optional per-case
//             scenario files in the suite's own layout. Domain generators (AWB with check digit, stations,
//             names, contact details) come from the profile; no real customer values are ever produced.
//   metrics : the six success measures (speed, quality, coverage, maintainability, reusability, human
//             intervention) from the artifacts on disk, plus a static HTML dashboard.
//   doctor  : is this workspace ready (plugin installed, profile, contracts, suite repo next to .kiro)?

import { existsSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import type { Basis, Param } from "./qz-ta-intake.ts";
import { boundaryValues, invalidClasses, representative } from "./qz-ta-design.ts";
import { coverage } from "./qz-ta-enrich.ts";
import { healthScore, type Inventory } from "./qz-ta-scan.ts";
import { type Args, type CaseSet, type Config, die, harnessDir, mdTable, nowIso, num, pad, PLUGIN, projectRoot, readJson, rng, str, tryJson, VERSION, writeJson, writeText } from "./qz-ta-lib.ts";

// ------------------------------------------------------------------ generators
export function awb(prefix: string, r: () => number): string {
  const serial = Math.floor(r() * 9_000_000) + 1_000_000;
  return `${prefix}-${serial}${serial % 7}`;
}
export function awbValid(s: string): boolean { const m = s.match(/^(\d{3})-?(\d{7})(\d)$/); return !!m && Number(m[2]) % 7 === Number(m[3]); }

function generate(name: string, p: Param | null, cfg: Config, r: () => number): unknown {
  const d = cfg.data ?? {};
  const pickFrom = (xs: string[]) => xs[Math.floor(r() * xs.length)];
  const first = ["Alex", "Sam", "Jordan", "Taylor", "Casey", "Riley", "Morgan", "Jamie"], last = ["Testwell", "Sample", "Example", "Fixture", "Synth", "Mockley"];
  switch (name) {
    case "awb": return awb(d.awbPrefix ?? "999", r);
    case "station": return pickFrom([...(d.stations?.domestic ?? ["AAA", "BBB", "CCC"]), ...(d.stations?.international ?? [])]);
    case "stationDomestic": return pickFrom(d.stations?.domestic ?? ["AAA", "BBB", "CCC"]);
    case "stationInternational": return pickFrom(d.stations?.international ?? ["XXX", "YYY"]);
    case "personName": return `${pickFrom(first)} ${pickFrom(last)}`;
    case "company": return `${pickFrom(last)} Test Freight ${Math.floor(r() * 90) + 10}`;
    case "email": return `qa.${Math.floor(r() * 1e6)}@example.test`;
    case "phone": return `555-01${String(Math.floor(r() * 100)).padStart(2, "0")}`;
    case "zip": return String(Math.floor(r() * 90000) + 10000);
    case "account": return `${d.accountPrefix ?? "TEST"}${Math.floor(r() * 90000) + 10000}`;
    case "text": return `Synthetic ${Math.floor(r() * 1e5)}`;
    default:
      if (/^date\+(\d+)$/.test(name)) { const t = new Date(Date.UTC(2030, 0, 1)); t.setUTCDate(t.getUTCDate() + Number(name.split("+")[1])); return t.toISOString().slice(0, 10); }
      if (p?.values?.length) return p.values[Math.floor(r() * p.values.length)];
      if (p && (p.type === "integer" || p.type === "number")) { const lo = p.min ?? 1, hi = p.max ?? lo + 100; const v = lo + r() * (hi - lo); return p.type === "integer" ? Math.round(v) : Math.round(v * 100) / 100; }
      if (p?.type === "boolean") return r() < 0.5;
      if (p?.type === "date") return generate("date+30", null, cfg, r);
      return `Synthetic ${p?.name ?? "value"} ${Math.floor(r() * 1e4)}`;
  }
}
function genName(p: Param, cfg: Config): string {
  if (p.generator) return p.generator;
  const map: Record<string, string> = cfg.data?.nameGenerators ?? {};
  for (const [re, g] of Object.entries(map)) if (new RegExp(re, "i").test(p.name) || new RegExp(re, "i").test(p.label ?? "")) return g;
  return "";
}

export async function dataCmd(a: Args, cfg: Config, outDir: string): Promise<number> {
  const bf = a._[1] ?? join(outDir, "test-basis.json");
  if (!existsSync(bf)) die(`test basis not found: ${bf}`);
  const b = readJson<Basis>(bf);
  const seed = num(a, "seed", cfg.data?.seed ?? 20261015);
  const r = rng(seed);
  const params: Record<string, any> = {};
  for (const p of b.parameters) {
    const g = genName(p, cfg);
    const valid = new Set<string>();
    const vals: unknown[] = [];
    const push = (v: unknown) => { const k = JSON.stringify(v); if (!valid.has(k)) { valid.add(k); vals.push(v); } };
    push(g ? generate(g, p, cfg, r) : (() => { const v = representative(p); return typeof v === "string" && v.startsWith("{{") ? generate("", p, cfg, r) : v; })());
    if (p.type === "integer" || p.type === "number") boundaryValues(p).valid.forEach(push);
    if (p.values) p.values.forEach(push);
    params[p.name] = { generator: g || p.type, valid: vals, invalid: [...invalidClasses(p).map((x) => ({ class: x.label, value: x.value })), ...((p.type === "integer" || p.type === "number") ? boundaryValues(p).invalid.map((v) => ({ class: "outside limit", value: v })) : [])] };
  }
  const n = num(a, "records", cfg.data?.records ?? 5);
  const records = Array.from({ length: n }, () => Object.fromEntries(b.parameters.map((p) => { const g = genName(p, cfg); return [p.name, g ? generate(g, p, cfg, r) : generate("", p, cfg, r)]; })));
  const file = writeJson(join(outDir, "test-data", `${b.workItem}.json`), { workItem: b.workItem, seed, generatedAt: nowIso(), synthetic: true, parameters: params, records });
  let scen = 0;
  const set = tryJson<CaseSet>(str(a, "cases") || join(outDir, "test-cases.json"));
  const dir = cfg.data?.scenarioDir;
  if (set && dir) {
    for (const c of set.cases.filter((x) => x.automation.candidate)) {
      const scalars = Object.fromEntries(Object.entries(c.data.values ?? {}).filter(([, v]) => !Array.isArray(v) && typeof v !== "object").map(([k, v]) => [k, typeof v === "string" && v.startsWith("{{") ? records[0][k] : v]));
      writeJson(join(outDir, "test-data", dir, `${c.xrayKey !== "PENDING" ? c.xrayKey : c.id}.json`), { ...records[0], ...scalars, _case: c.id, _synthetic: true });
      scen++;
    }
  }
  console.log(`synthetic data (seed ${seed}): ${b.parameters.length} parameter(s), ${n} record(s)${scen ? `, ${scen} scenario file(s) under ${dir}` : ""}; wrote ${file}`);
  return 0;
}

// ------------------------------------------------------------------ metrics
export function computeMetrics(outDir: string): any {
  const basis = tryJson<Basis>(join(outDir, "test-basis.json"));
  const set = tryJson<CaseSet>(join(outDir, "test-cases.json"));
  const suites = tryJson(join(outDir, "test-suites.json"));
  const ins = tryJson(join(outDir, "run-insights.json"));
  const lint = tryJson(join(outDir, "spec-lint.json"));
  const inv = tryJson<Inventory>(join(outDir, "suite-inventory.json"));
  const heals = existsSync(join(outDir, "heal")) ? readdirSync(join(outDir, "heal")).filter((f) => f.endsWith(".heal-proposal.json")).map((f) => tryJson(join(outDir, "heal", f))).filter(Boolean) : [];
  const t = (x?: string) => (x ? Date.parse(x) : NaN);
  const mins = (a?: string, b?: string) => { const d = (t(b) - t(a)) / 60000; return Number.isFinite(d) && d >= 0 ? Math.round(d * 10) / 10 : null; };
  const cov = basis && set ? coverage(basis, set.cases, ins) : null;
  const cases = set?.cases ?? [];
  return {
    generatedAt: nowIso(), workItem: set?.workItem ?? basis?.workItem ?? "",
    speed: { storyToCasesMin: mins(basis?.provenance.generatedAt, set?.generatedAt), casesToSuitesMin: mins(set?.generatedAt, suites?.generatedAt), suitesToFirstRunMin: mins(suites?.generatedAt, ins?.generatedAt), note: "minutes between artifact timestamps; approval waits included" },
    quality: ins ? { passRate: ins.summary.passRate, failed: ins.summary.failed, flaky: ins.summary.flaky, skipped: ins.summary.skipped, clusters: ins.clusters.length, specLintErrors: lint?.errors ?? null, caseQualityAvg: cases.length ? Math.round(cases.reduce((n, c) => n + (c.quality?.score ?? 0), 0) / cases.length) : null } : { caseQualityAvg: cases.length ? Math.round(cases.reduce((n, c) => n + (c.quality?.score ?? 0), 0) / cases.length) : null, specLintErrors: lint?.errors ?? null, note: "no run yet" },
    coverage: cov ? { acCoveredPct: cov.pct, acTotal: basis!.acceptanceCriteria.length, gaps: cov.gaps.length, executedAcs: ins?.acCoverage ? Object.values(ins.acCoverage).filter((v: any) => v.run > 0).length : null, cases: cases.length, automationCandidates: cases.filter((c) => c.automation.candidate).length, techniques: [...new Set(cases.map((c) => c.technique))].length } : null,
    maintainability: { flakyRate: ins && ins.summary.total ? Math.round((1000 * ins.summary.flaky) / ins.summary.total) / 10 : null, locatorFailures: ins ? ins.clusters.filter((c: any) => c.errorClass === "locator").reduce((n: number, c: any) => n + c.count, 0) : null, suiteHealth: inv ? healthScore(inv).score : null, specLintWarnings: lint?.warnings ?? null, stepsBoundToExistingCode: cases.length ? Math.round((100 * cases.flatMap((c) => c.steps).filter((s) => s.binding).length) / Math.max(1, cases.flatMap((c) => c.steps).length)) : null },
    reusability: { reusableAsIs: ["contracts (5)", "deterministic tools (17 commands)", "skills (5)", "agents (5)", "stages (4)", "scope"], teamSpecific: ["profile (qz-ta-profile.json)"], note: "another team reuses everything except its own profile" },
    humanIntervention: { questionsAsked: basis?.clarifications.length ?? 0, questionsAnswered: basis?.clarifications.filter((q) => q.status === "answered").length ?? 0, casesApproved: cases.filter((c) => c.status === "approved").length, casesRejected: cases.filter((c) => c.status === "rejected").length, casesAddedByPeopleOrAgent: cases.filter((c) => c.technique.startsWith("agent:") || c.technique.startsWith("manual:")).length, healsProposed: heals.length, healsAccepted: heals.filter((h: any) => h.status === "accepted").length, healsRejected: heals.filter((h: any) => h.status === "rejected").length },
  };
}

const escH = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export function dashboard(m: any, cfg: Config): string {
  const b = cfg.report?.brand ?? {};
  const pri = b.primary ?? "#1F4E79", acc = b.accent ?? "#2E75B6", ink = b.ink ?? "#1A1F2E", bg = b.background ?? "#F5F7FA", font = b.font ?? "'Segoe UI', Helvetica, Arial, sans-serif";
  const v = (x: unknown, unit = "") => (x === null || x === undefined ? "—" : `${x}${unit}`);
  const card = (title: string, rows: [string, string][]) => `<section class="card"><h2>${escH(title)}</h2><dl>${rows.map(([k, val]) => `<dt>${escH(k)}</dt><dd>${escH(val)}</dd>`).join("")}</dl></section>`;
  const c = m.coverage ?? {};
  const pct = Number(c.acCoveredPct ?? 0);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escH(m.workItem)} test automation</title><style>
:root{--pri:${pri};--acc:${acc};--ink:${ink};--bg:${bg}}*{box-sizing:border-box}body{margin:0;font-family:${font};color:var(--ink);background:var(--bg)}
header{background:var(--pri);color:#fff;padding:20px 24px}header h1{margin:0;font-size:22px}header p{margin:4px 0 0;opacity:.85;font-size:13px}
main{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px;padding:20px 24px;max-width:1200px;margin:0 auto}
.card{background:#fff;border-radius:10px;padding:16px 18px;box-shadow:0 1px 3px rgba(0,0,0,.08)}.card h2{margin:0 0 10px;font-size:15px;color:var(--pri)}
dl{display:grid;grid-template-columns:1fr auto;gap:6px 12px;margin:0;font-size:13px}dt{color:#5a6072}dd{margin:0;font-weight:600;text-align:right}
.hero{grid-column:1/-1;display:flex;gap:24px;align-items:center}.ring{width:96px;height:96px;border-radius:50%;background:conic-gradient(var(--acc) ${pct * 3.6}deg,#e3e8ef 0);display:grid;place-items:center}
.ring span{background:#fff;width:72px;height:72px;border-radius:50%;display:grid;place-items:center;font-weight:700;font-size:18px}footer{text-align:center;font-size:12px;color:#5a6072;padding:12px}
</style></head><body><header><h1>${escH(m.workItem)} — intelligent test automation</h1><p>Generated ${escH(m.generatedAt)} from local artifacts. Numbers are what the files say; nothing is estimated.</p></header><main>
<section class="card hero"><div class="ring"><span>${v(c.acCoveredPct, "%")}</span></div><div><h2>Acceptance criteria covered</h2><dl><dt>Criteria</dt><dd>${v(c.acTotal)}</dd><dt>Cases</dt><dd>${v(c.cases)}</dd><dt>Automation candidates</dt><dd>${v(c.automationCandidates)}</dd><dt>Design techniques used</dt><dd>${v(c.techniques)}</dd><dt>Coverage gaps</dt><dd>${v(c.gaps)}</dd></dl></div></section>
${card("Speed", [["Story → cases (min)", v(m.speed.storyToCasesMin)], ["Cases → suites (min)", v(m.speed.casesToSuitesMin)], ["Suites → first run (min)", v(m.speed.suitesToFirstRunMin)]])}
${card("Quality", [["Pass rate", v(m.quality.passRate, "%")], ["Failed", v(m.quality.failed)], ["Failure clusters", v(m.quality.clusters)], ["Case quality (avg /100)", v(m.quality.caseQualityAvg)], ["Spec-lint errors", v(m.quality.specLintErrors)]])}
${card("Maintainability", [["Flaky rate", v(m.maintainability.flakyRate, "%")], ["Locator failures", v(m.maintainability.locatorFailures)], ["Suite health (/100)", v(m.maintainability.suiteHealth)], ["Steps bound to existing code", v(m.maintainability.stepsBoundToExistingCode, "%")]])}
${card("Human decisions", [["Questions answered", `${m.humanIntervention.questionsAnswered}/${m.humanIntervention.questionsAsked}`], ["Cases approved / rejected", `${m.humanIntervention.casesApproved} / ${m.humanIntervention.casesRejected}`], ["Heals accepted / rejected", `${m.humanIntervention.healsAccepted} / ${m.humanIntervention.healsRejected}`]])}
${card("Reusability", [["Reusable as is", m.reusability.reusableAsIs.length + " parts"], ["Team-specific", m.reusability.teamSpecific.join(", ")]])}
</main><footer>qz-test-automation ${VERSION}</footer></body></html>`;
}

export async function metricsCmd(a: Args, cfg: Config, outDir: string): Promise<number> {
  const m = computeMetrics(outDir);
  writeJson(join(outDir, "metrics.json"), m);
  writeText(join(outDir, "dashboard.html"), dashboard(m, cfg));
  const L = [`# Success measures — ${m.workItem}`, "", mdTable(["Measure", "Value"], [
    ["Speed: story → cases (min)", m.speed.storyToCasesMin ?? "—"], ["Speed: suites → first run (min)", m.speed.suitesToFirstRunMin ?? "—"],
    ["Quality: pass rate", m.quality.passRate !== undefined ? `${m.quality.passRate}%` : "—"], ["Quality: case quality avg", m.quality.caseQualityAvg ?? "—"],
    ["Coverage: criteria covered", m.coverage ? `${m.coverage.acCoveredPct}% of ${m.coverage.acTotal}` : "—"], ["Coverage: automation candidates", m.coverage?.automationCandidates ?? "—"],
    ["Maintainability: flaky rate", m.maintainability.flakyRate !== null ? `${m.maintainability.flakyRate}%` : "—"], ["Maintainability: suite health", m.maintainability.suiteHealth ?? "—"],
    ["Reusability", m.reusability.note], ["Human intervention: questions answered", `${m.humanIntervention.questionsAnswered}/${m.humanIntervention.questionsAsked}`],
    ["Human intervention: cases approved/rejected", `${m.humanIntervention.casesApproved}/${m.humanIntervention.casesRejected}`],
  ]), ""];
  writeText(join(outDir, "metrics.md"), L.join("\n"));
  console.log(`metrics: wrote ${join(outDir, "metrics.json")}, metrics.md and dashboard.html`);
  return 0;
}

// ------------------------------------------------------------------ doctor
export async function doctorCmd(a: Args, cfg: Config): Promise<number> {
  const root = projectRoot();
  const h = harnessDir();
  const checks: [string, boolean, string][] = [];
  const ok = (name: string, pass: boolean, fix: string) => checks.push([name, pass, fix]);
  ok("workspace root has .kiro", existsSync(h), "run from the project folder that holds .kiro");
  ok("plugin config installed", existsSync(join(h, PLUGIN, "config.json")), `bun aidlc/plugins/qz-platform/scripts/install-team-plugin.ts ${PLUGIN}`);
  ok("contracts installed (5)", existsSync(join(h, PLUGIN, "contracts")) && readdirSync(join(h, PLUGIN, "contracts")).filter((f) => f.endsWith(".schema.json")).length >= 5, "re-run the installer");
  ok("platform validator available", existsSync(join(h, "tools", "qz-platform-validate.ts")), "install qz-platform first");
  ok("team profile found", !!cfg.$profileFile, "install your team plugin (it ships qz-ta-profile.json) or pass --profile <file>");
  const repos: { name: string; path: string; required?: boolean }[] = (cfg.workspace?.repos ?? []).map((x: any) => ({ ...x, path: resolve(root, x.path) }));
  for (const r of repos) ok(`repo next to .kiro: ${r.name}`, existsSync(r.path) && statSync(r.path).isDirectory(), `clone ${r.name} into ${r.path} (same parent folder as .kiro), then open that parent folder in Kiro`);
  const suite = cfg.suite?.repo ? resolve(root, cfg.suite.repo) : null;
  if (suite) ok("automation suite has a Playwright config", ["playwright.config.ts", "playwright.config.js"].some((f) => existsSync(join(suite, f))), `suite.repo points at ${suite}; check the path in the profile`);
  let bad = 0;
  for (const [n, pass, fix] of checks) { console.log(`${pass ? "ok  " : "FAIL"}  ${n}${pass ? "" : `\n      fix: ${fix}`}`); if (!pass) bad++; }
  console.log(bad ? `\n${bad} problem(s). Agents must stop and report these instead of working around them.` : `\nready (${checks.length} checks)`);
  return bad ? 1 : 0;
}
