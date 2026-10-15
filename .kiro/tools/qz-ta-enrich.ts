// qz-ta-enrich.ts — make designed cases executable and reviewable:
//   enrich  : one action per step, imperative wording, expected result on every step, data placeholders,
//             preconditions and cleanup, and a binding from each step to existing automation code
//             (fixture, page-object method, flow, service) found by `scan`.
//   quality : score every case 0–100 against a written rubric and list what to fix.
//   dedupe  : flag cases that repeat each other or a test the suite already has.
//   coverage: traceability matrix (criteria, rules, parameters, interfaces → cases → levels → run results).

import { existsSync } from "node:fs";
import { join } from "node:path";
import type { Basis } from "./qz-ta-intake.ts";
import { automationScore } from "./qz-ta-design.ts";
import type { Inventory, LibEntry } from "./qz-ta-scan.ts";
import { type Args, type CaseSet, type Config, type Step, type TestCase, csvRow, die, flag, jaccard, mdTable, num, readJson, shingles, str, tokens, tryJson, writeJson, writeText } from "./qz-ta-lib.ts";

// ------------------------------------------------------------------ enrich
const LEAD = /^(?:the\s+)?(?:user|tester|customer|agent|admin(?:istrator)?|system|i|we|they|he|she)\s+(?:should\s+|must\s+|can\s+|will\s+)?/i;
const VERB_FIX: Record<string, string> = { clicks: "Click", enters: "Enter", selects: "Select", opens: "Open", navigates: "Navigate", submits: "Submit", sends: "Send", types: "Type", fills: "Fill", logs: "Log", saves: "Save", searches: "Search", requests: "Request", creates: "Create", updates: "Update", deletes: "Delete", uploads: "Upload", chooses: "Choose", calls: "Call", views: "View", checks: "Check" };

export function imperative(action: string): string {
  let a = action.trim().replace(LEAD, "");
  const first = a.split(/\s+/)[0]?.toLowerCase() ?? "";
  if (VERB_FIX[first]) a = VERB_FIX[first] + a.slice(first.length);
  return a ? a[0].toUpperCase() + a.slice(1) : action;
}

export function splitCompound(step: Step): Step[] {
  if (/^(Arrange|Verify)\b/.test(step.action) || step.action.length < 30) return [step];
  const parts = step.action.split(/\s*(?:,\s*)?\b(?:and then|then|and)\b\s+(?=(?:click|enter|select|open|navigate|submit|send|type|fill|save|search|choose|upload|press|tap|check|verify)\b)/i).filter(Boolean);
  if (parts.length < 2) return [step];
  return parts.map((p, i) => ({ ...step, action: p.trim(), expected: i === parts.length - 1 ? step.expected : "" }));
}

const BIND_STOP = new Set("valid invalid request requests input inputs value values each set prepare submit otherwise selected select enter entered get send sent header class classes row rows agent screen page they them it its exercise behaviour behavior arrange verify described criterion action perform performs open opens shown shows show displayed display data field fields new current same one all any tab button click clicked option options result results response returns return api endpoint post put patch delete test tests case using use user customer is are be not null empty missing number decimal negative list allowed outside limit limits boundary boundaries format pattern characters longer shorter abc each every".split(" "));
const stem = (w: string) => w.replace(/(ings|ing|ers|er|ed|es|s)$/, "").replace(/e$/, "");
function stepWords(text: string): string[] { return [...new Set(tokens(text.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[/{}._-]/g, " ")).filter((t) => t.length > 2 && !BIND_STOP.has(t) && !/^\d/.test(t)).map(stem))]; }
let idfCache: { lib: LibEntry[]; idf: Map<string, number>; stems: Map<LibEntry, Set<string>> } | null = null;
function idfFor(lib: LibEntry[]) {
  if (idfCache?.lib === lib) return idfCache;
  const stems = new Map<LibEntry, Set<string>>();
  const df = new Map<string, number>();
  for (const e of lib) { const st = new Set(e.tokens.map(stem)); stems.set(e, st); for (const t of st) df.set(t, (df.get(t) ?? 0) + 1); }
  const idf = new Map<string, number>();
  for (const [t, n] of df) idf.set(t, Math.log(1 + lib.length / n));
  idfCache = { lib, idf, stems };
  return idfCache;
}

export function bindStep(action: string, lib: LibEntry[], level: string, cfg: Config, context: string[] = [], opts: { kinds?: string[]; preferFixture?: boolean; allowPartial?: boolean; min?: number; ownerHint?: string[] } = {}): Step["binding"] | undefined {
  if (!lib.length) return undefined;
  const words = stepWords(action);
  if (!words.length) return undefined;
  const ctx = stepWords(context.join(" ")).filter((w) => !words.includes(w));
  const { idf, stems } = idfFor(lib);
  const prefer: Record<string, string[]> = { ui: ["fixture", "page-object", "flow", "base-page"], api: ["service", "request-object"], parity: ["service", "helper"], contract: ["service", "request-object"], unit: ["helper"] };
  const kinds = opts.kinds ?? prefer[level] ?? ["fixture", "page-object", "flow", "service", "helper"];
  const wsum = words.reduce((n, w) => n + (idf.get(w) ?? 1.5), 0);
  let best: LibEntry | null = null, bestS = 0;
  for (const e of lib) {
    const ki = kinds.indexOf(e.kind);
    if (ki < 0) continue;
    const st = stems.get(e)!;
    const hit = words.filter((w) => st.has(w));
    if (!hit.length) continue;
    const ctxHit = ctx.filter((w) => st.has(w));
    // A partial match must be supported by the case context (title, interfaces, story), or it is a coincidence.
    if (hit.length < words.length && !ctxHit.length && !opts.allowPartial) continue;
    let s = hit.reduce((n, w) => n + (idf.get(w) ?? 1), 0) / wsum + 0.05 * Math.min(2, ctxHit.length) - 0.04 * ki;
    if (opts.preferFixture && e.kind === "fixture") s += 0.2;
    // Same screen or service as the case (owner class named like the case's interface/title): prefer it.
    if (e.owner && opts.ownerHint?.length && stepWords(e.owner).filter((w) => opts.ownerHint!.includes(w)).length >= Math.min(2, opts.ownerHint.length)) s += level === "ui" ? 0.35 : 0.15;
    const nameSize = stepWords(`${e.symbol} ${e.owner ?? ""}`).length;
    if (nameSize > 6) s -= 0.02 * (nameSize - 6);
    if (s > bestS || (s === bestS && best && e.symbol.length < best.symbol.length)) { best = e; bestS = s; }
  }
  const min = opts.min ?? cfg.enrich?.minBindingConfidence ?? 0.45;
  if (!best || bestS < min) return undefined;
  let conf = Math.min(1, bestS);
  if (opts.allowPartial) {
    // Anchored on the interface name: confidence = how much of the class or method name is the interface.
    const frac = (n: string) => { const w = stepWords(n); return w.length ? w.filter((x) => words.includes(x)).length / w.length : 0; };
    conf = Math.max(frac(best.symbol), best.owner ? frac(best.owner) : 0);
  }
  return { kind: best.kind as any, symbol: best.owner ? `${best.owner}.${best.symbol}` : best.symbol, file: `${best.file}:${best.line}`, confidence: Math.round(conf * 100) / 100 };
}

export function enrichCase(c: TestCase, b: Basis | null, lib: LibEntry[], cfg: Config): { c: TestCase; changes: string[] } {
  const changes: string[] = [];
  // 1. one action per step, imperative wording
  let steps: Step[] = [];
  for (const s of c.steps) { const parts = splitCompound(s); if (parts.length > 1) changes.push(`split step ${s.n} into ${parts.length}`); steps.push(...parts); }
  steps = steps.map((s) => { const a = imperative(s.action); if (a !== s.action) changes.push(`reworded step ${s.n}`); return { ...s, action: a }; });
  // 2. expected result on every step
  steps.forEach((s, i) => {
    if (s.expected && s.expected.trim()) return;
    s.expected = i === steps.length - 1 ? "The outcome required by the traced criteria is observed" : /^(open|navigate|log ?in|sign in)/i.test(s.action) ? "The page is displayed without errors" : /^(enter|type|fill|select|choose|upload)/i.test(s.action) ? "The value is accepted by the control" : "The action completes without an error";
    changes.push(`added expected result to step ${i + 1}`);
  });
  // 3. data placeholders for parameters
  const params = (b?.parameters ?? []).map((p) => p.name);
  for (const s of steps) for (const p of params) {
    const re = new RegExp(`\\b${p.replace(/[.]/g, "\\.")}\\b(?!\\s*=\\s*\\{\\{)`, "i");
    if (re.test(s.action) && !s.action.includes(`{{data.${p}}}`) && !s.action.includes("{{each}}")) { s.data = s.data ?? `{{data.${p}}}`; }
  }
  // 4. preconditions and cleanup
  const pre = new Set(c.preconditions);
  const env = cfg.enrich?.environmentPrecondition ?? "Test environment is dev or QA (never production)";
  if (![...pre].some((p) => /environment/i.test(p))) { pre.add(env); changes.push("added environment precondition"); }
  if (c.level === "api" && c.type !== "auth" && ![...pre].some((p) => /token|auth|logged/i.test(p))) { pre.add(cfg.enrich?.apiAuthPrecondition ?? "A valid bearer token for the caller's role"); changes.push("added auth precondition"); }
  if (c.level === "ui" && ![...pre].some((p) => /log(ged)? ?in|signed in|fixture/i.test(p))) { pre.add(cfg.enrich?.uiLoginPrecondition ?? "Logged in through the suite's login fixture with the needed role"); changes.push("added login precondition"); }
  if (![...pre].some((p) => /synthetic/i.test(p))) pre.add("Synthetic test data only");
  const creates = (b?.interfaces ?? []).some((i) => i.createsData) || steps.some((s) => /\b(create|save|book)\b/i.test(s.action));
  let cleanup = c.cleanup ?? [];
  if (creates && !cleanup.length && cfg.enrich?.requireCleanupForCreate !== false && c.type !== "auth") { cleanup = [cfg.enrich?.cleanupText ?? "Delete every record the test created (by id), even when an assertion fails"]; changes.push("added cleanup"); }
  // 5. binding to existing automation code
  let bound = 0;
  const context = [c.title, ...(b?.interfaces ?? []).map((i) => i.name), b?.title ?? ""];
  const noBind = ["auth", "accessibility", "exploratory"].includes(c.type);
  const ifaceWords = [...(b?.interfaces ?? []).map((i) => i.path ?? i.name), b?.title ?? ""].join(" ");
  for (const s of steps) {
    if (noBind) { delete s.binding; continue; }
    const act = s.action.replace(/\{\{[^}]*\}\}/g, " ");
    let bnd: Step["binding"] | undefined;
    // "Prepare an input" binds to the request object of the interface under test, not to a field-named class.
    if (/^Prepare\b/i.test(act) && c.level !== "ui") bnd = bindStep(ifaceWords, lib, c.level, cfg, [], { kinds: ["request-object"], allowPartial: true, min: 0.15 });
    else if (/^(Submit|Send)\b.*\b(to|the)\b/i.test(act) && c.level !== "ui") bnd = bindStep(ifaceWords, lib, c.level, cfg, [], { kinds: ["service"], allowPartial: true, min: 0.15 });
    else bnd = bindStep(act, lib, c.level, cfg, context, { preferFixture: /\b(on|open|opens|navigate|go to|is on)\b.*\b(screen|page|popup)\b|^Arrange\b/i.test(act), ownerHint: stepWords((b?.interfaces ?? []).filter((i) => (c.level === "ui" ? i.kind === "screen" : i.kind === "endpoint")).map((i) => i.name).join(" ")) });
    if (bnd) { s.binding = bnd; bound++; } else delete s.binding;
  }
  if (bound) changes.push(`bound ${bound}/${steps.length} step(s) to existing automation code`);
  steps.forEach((s, i) => (s.n = i + 1));
  const out: TestCase = { ...c, steps, preconditions: [...pre], ...(cleanup.length ? { cleanup } : {}) };
  out.automation = { ...automationScore(out, cfg), specFile: c.automation.specFile, testTitle: c.automation.testTitle };
  return { c: out, changes };
}

// ------------------------------------------------------------------ quality
const VAGUE_RE = /\b(properly|correctly|appropriate(ly)?|as expected|works|working|fine|ok|etc\.?|should be good|valid data|some|various)\b/i;
export function scoreCase(c: TestCase, cfg: Config, all: TestCase[]): { score: number; findings: string[] } {
  const f: string[] = [];
  let s = 100;
  const q = cfg.quality ?? {};
  const pen = (n: number, msg: string) => { s -= n; f.push(`-${n} ${msg}`); };
  if (!c.trace.acIds.length && !c.trace.ruleIds.length && !c.trace.parameters.length && c.type !== "accessibility" && c.type !== "auth") pen(20, "not traced to any criterion, rule or parameter");
  const noExp = c.steps.filter((x) => !x.expected || x.expected.trim().length < 4);
  if (noExp.length) pen(Math.min(25, 8 * noExp.length), `${noExp.length} step(s) without an expected result`);
  const vague = c.steps.filter((x) => VAGUE_RE.test(x.expected) || VAGUE_RE.test(x.action));
  if (vague.length) pen(Math.min(15, 5 * vague.length), `vague wording in ${vague.length} step(s) ("${(vague[0].expected.match(VAGUE_RE) ?? vague[0].action.match(VAGUE_RE))?.[0]}")`);
  if (c.steps.length > (q.maxSteps ?? 15)) pen(10, `${c.steps.length} steps: split into smaller cases (max ${q.maxSteps ?? 15})`);
  const compound = c.steps.filter((x) => /\band\b.*\b(click|enter|select|submit|open)\b/i.test(x.action) && x.action.length > 60);
  if (compound.length) pen(5, `${compound.length} step(s) do more than one action`);
  if (!c.preconditions.length) pen(5, "no preconditions");
  if (!Object.keys(c.data.values ?? {}).length && ["boundary", "negative", "equivalence", "decision", "pairwise"].includes(c.type)) pen(15, "data-driven technique without test data");
  if (/\b(create|submit|post|save|book)\b/i.test(c.steps.map((x) => x.action).join(" ")) && !c.cleanup?.length && (q.requireCleanupForCreate ?? true) && c.type !== "auth") pen(5, "creates data but has no cleanup");
  if (c.title.length < 15) pen(5, "title too short to say what is checked");
  if (all.filter((x) => x.title.toLowerCase() === c.title.toLowerCase()).length > 1) pen(10, "title is not unique in this set");
  if (c.priority === "P1" && c.level === "ui" && c.steps.length > 10) pen(5, "P1 UI case is long; consider an API-level check for the logic");
  if (c.risk.reasons.some((r) => /not yet confirmed/.test(r))) pen(5, "depends on an unconfirmed limit (open question)");
  return { score: Math.max(0, s), findings: f };
}

// ------------------------------------------------------------------ dedupe
export function dedupe(cases: TestCase[], inv: Inventory | null, cfg: Config): { pairs: { a: string; b: string; similarity: number; where: string }[] } {
  const th = cfg.dedupe?.threshold ?? 0.72;
  const pairs: { a: string; b: string; similarity: number; where: string }[] = [];
  const sig = (c: TestCase) => shingles(`${c.title} ${c.steps.map((s) => s.action).join(" ")}`);
  const sigs = cases.map(sig);
  for (let i = 0; i < cases.length; i++) for (let j = i + 1; j < cases.length; j++) {
    if (cases[i].technique === cases[j].technique && cases[i].trace.parameters.join() !== cases[j].trace.parameters.join()) continue;
    const s = jaccard(sigs[i], sigs[j]);
    if (s >= th) pairs.push({ a: cases[i].id, b: cases[j].id, similarity: Math.round(s * 100) / 100, where: "this set" });
  }
  if (inv) {
    const existing = inv.specs.flatMap((sp) => sp.tests.map((t) => ({ ref: t.xray[0] ?? `${sp.file}:${t.line}`, where: `${sp.file}:${t.line}`, sig: shingles(t.title.replace(/[A-Z][A-Z0-9]+-\d+\s*\|?/g, "").replace(/@\w+/g, "")) })));
    const thE = cfg.dedupe?.existingThreshold ?? 0.6;
    for (const c of cases) {
      const cs = shingles(c.title.replace(/^(Verifies|Rejects):\s*/i, ""));
      let best: { ref: string; where: string; s: number } | null = null;
      for (const e of existing) { const s = jaccard(cs, e.sig); if (s >= thE && (!best || s > best.s)) best = { ref: e.ref, where: e.where, s }; }
      if (best) pairs.push({ a: c.id, b: best.ref, similarity: Math.round(best.s * 100) / 100, where: best.where });
    }
  }
  return { pairs };
}

// ------------------------------------------------------------------ coverage
export function coverage(b: Basis, cases: TestCase[], insights: any | null): { md: string; csv: string; pct: number; gaps: string[]; rows: any[] } {
  const executed = new Map<string, string>();
  for (const t of insights?.tests ?? []) { const key = t.xrayKey || t.title; executed.set(key, t.status); }
  const statusFor = (c: TestCase) => executed.get(c.xrayKey) ?? executed.get(c.automation.testTitle ?? "") ?? "";
  const levels = ["api", "ui", "unit", "contract", "parity", "manual"];
  const rows = b.acceptanceCriteria.map((ac) => {
    const cs = cases.filter((c) => c.trace.acIds.includes(ac.id) && c.status !== "rejected");
    const byLevel = Object.fromEntries(levels.map((l) => [l, cs.filter((c) => c.level === l).length]));
    const run = cs.map(statusFor).filter(Boolean);
    return { id: ac.id, text: ac.text, negative: !!ac.negative, cases: cs.map((c) => c.id), byLevel, automated: cs.filter((c) => c.automation.candidate).length, executed: run.length, passed: run.filter((s) => s === "passed").length };
  });
  const covered = rows.filter((r) => r.cases.length).length;
  const pct = b.acceptanceCriteria.length ? Math.round((100 * covered) / b.acceptanceCriteria.length) : 0;
  const gaps: string[] = [];
  for (const r of rows) if (!r.cases.length) gaps.push(`${r.id} has no test case: "${r.text.slice(0, 90)}"`);
  for (const r of rows) if (r.cases.length && !r.automated) gaps.push(`${r.id} has cases but none is an automation candidate`);
  const ruleCov = (b.businessRules ?? []).map((r) => ({ id: r.id, n: cases.filter((c) => c.trace.ruleIds.includes(r.id) || c.objective.includes(r.id)).length }));
  const decCov = (b.decisionRules ?? []).map((r) => ({ id: r.id, n: cases.filter((c) => c.trace.ruleIds.includes(r.id)).length }));
  for (const r of decCov) if (!r.n) gaps.push(`decision rule ${r.id} has no case`);
  const paramCov = b.parameters.map((p) => { const cs = cases.filter((c) => c.trace.parameters.includes(p.name)); return { name: p.name, techniques: [...new Set(cs.map((c) => c.technique))] }; });
  for (const p of paramCov) if (!p.techniques.length) gaps.push(`parameter ${p.name} is never varied by a case`);
  for (const p of paramCov) { const par = b.parameters.find((x) => x.name === p.name)!; if ((par.min !== undefined || par.max !== undefined) && !p.techniques.includes("boundary-value-analysis")) gaps.push(`parameter ${p.name} has limits but no boundary case`); }
  const ifaces = (b.interfaces ?? []).filter((i) => i.kind === "endpoint").map((i) => ({ name: i.name, auth: cases.some((c) => c.type === "auth" && c.title.includes(i.path ?? i.name)) }));
  for (const i of ifaces) if (!i.auth) gaps.push(`endpoint ${i.name} has no authorisation case`);
  if (!rows.some((r) => r.negative) && !cases.some((c) => c.type === "negative")) gaps.push("no negative coverage at all");
  const neg = cases.filter((c) => ["negative", "boundary", "auth"].includes(c.type) || /^Rejects/.test(c.title)).length;
  const md = [
    `# Coverage — ${b.workItem} ${b.title}`, "",
    `**Acceptance criteria covered: ${covered}/${b.acceptanceCriteria.length} (${pct}%)** · cases ${cases.length} · automation candidates ${cases.filter((c) => c.automation.candidate).length} · negative/boundary/auth ${neg}${insights ? ` · executed ${rows.reduce((n, r) => n + r.executed, 0)}` : ""}`, "",
    "## Criteria → cases", "",
    mdTable(["Criterion", "Neg", "Cases", "API", "UI", "Parity", "Manual", "Automated", ...(insights ? ["Run", "Passed"] : [])], rows.map((r) => [`${r.id}: ${r.text.slice(0, 70)}`, r.negative ? "yes" : "", r.cases.join(", ") || "—", r.byLevel.api, r.byLevel.ui, r.byLevel.parity, r.byLevel.manual, r.automated, ...(insights ? [r.executed, r.passed] : [])])), "",
    ...(ruleCov.length ? ["## Business rules", "", mdTable(["Rule", "Cases"], ruleCov.map((r) => [r.id, r.n])), ""] : []),
    ...(decCov.length ? ["## Decision rules", "", mdTable(["Rule", "Cases"], decCov.map((r) => [r.id, r.n])), ""] : []),
    ...(paramCov.length ? ["## Parameters → techniques", "", mdTable(["Parameter", "Techniques"], paramCov.map((p) => [p.name, p.techniques.join(", ") || "—"])), ""] : []),
    ...(ifaces.length ? ["## Interfaces", "", mdTable(["Endpoint", "Authorisation case"], ifaces.map((i) => [i.name, i.auth ? "yes" : "no"])), ""] : []),
    "## Gaps", "", ...(gaps.length ? gaps.map((g) => `- ${g}`) : ["- None."]), "",
  ].join("\n");
  const csv = [csvRow(["criterion", "text", "negative", "cases", "api", "ui", "parity", "manual", "automated", "executed", "passed"]), ...rows.map((r) => csvRow([r.id, r.text, r.negative ? "yes" : "no", r.cases.join(" "), r.byLevel.api, r.byLevel.ui, r.byLevel.parity, r.byLevel.manual, r.automated, r.executed, r.passed]))].join("\n") + "\n";
  return { md, csv, pct, gaps, rows };
}

// ------------------------------------------------------------------ commands
function load(a: Args, outDir: string): { setFile: string; set: CaseSet; basis: Basis | null } {
  const setFile = a._[1] ?? join(outDir, "test-cases.json");
  if (!existsSync(setFile)) die(`test cases not found: ${setFile} (run design first)`);
  const basisFile = str(a, "basis") || join(outDir, "test-basis.json");
  return { setFile, set: readJson<CaseSet>(setFile), basis: tryJson<Basis>(basisFile) };
}
function libraryFrom(a: Args, outDir: string): LibEntry[] {
  const f = str(a, "library") || join(outDir, "step-library.json");
  return tryJson<{ entries: LibEntry[] }>(f)?.entries ?? [];
}

export async function enrichCmd(a: Args, cfg: Config, outDir: string): Promise<number> {
  const { setFile, set, basis } = load(a, outDir);
  const lib = libraryFrom(a, outDir);
  if (!lib.length) console.log("! no step library (run `scan <automation-repo>` first) — steps are enriched but not bound to existing code");
  let changed = 0, bound = 0, total = 0;
  const log: string[] = [`# Enrichment log — ${set.workItem}`, ""];
  set.cases = set.cases.map((c) => {
    if (c.status === "approved" && !flag(a, "include-approved")) return c;
    const r = enrichCase(c, basis, lib, cfg);
    if (r.changes.length) { changed++; log.push(`- ${c.id}: ${r.changes.join("; ")}`); }
    bound += r.c.steps.filter((s) => s.binding).length; total += r.c.steps.length;
    return r.c;
  });
  writeJson(setFile, set);
  writeText(join(outDir, "enrichment-log.md"), log.join("\n") + "\n");
  console.log(`enriched ${changed}/${set.cases.length} case(s); ${bound}/${total} step(s) bound to existing automation code (${total ? Math.round((100 * bound) / total) : 0}%)`);
  console.log(`automation candidates now ${set.cases.filter((c) => c.automation.candidate).length}/${set.cases.length}; log: ${join(outDir, "enrichment-log.md")}`);
  return 0;
}

export async function qualityCmd(a: Args, cfg: Config, outDir: string): Promise<number> {
  const { setFile, set } = load(a, outDir);
  const min = num(a, "min", cfg.quality?.minScore ?? 70);
  const rows: (string | number)[][] = [];
  let below = 0, sum = 0;
  for (const c of set.cases) { const q = scoreCase(c, cfg, set.cases); c.quality = q; sum += q.score; if (q.score < min) below++; rows.push([c.id, c.title.slice(0, 70), q.score, q.findings.join("; ") || "—"]); }
  writeJson(setFile, set);
  const avg = set.cases.length ? Math.round(sum / set.cases.length) : 0;
  writeText(join(outDir, "case-quality.md"), [`# Test case quality — ${set.workItem}`, "", `Average ${avg}/100 · threshold ${min} · below threshold ${below}/${set.cases.length}`, "", "Rubric: traceability, an expected result per step, no vague wording, one action per step, preconditions, data for data-driven techniques, cleanup when data is created, unique and descriptive titles, no unconfirmed limits.", "", mdTable(["Case", "Title", "Score", "Findings"], rows), ""].join("\n"));
  console.log(`quality: average ${avg}/100; ${below} case(s) below ${min}; report ${join(outDir, "case-quality.md")}`);
  return below && flag(a, "strict") ? 1 : 0;
}

export async function dedupeCmd(a: Args, cfg: Config, outDir: string): Promise<number> {
  const { setFile, set } = load(a, outDir);
  const inv = tryJson<Inventory>(str(a, "inventory") || join(outDir, "suite-inventory.json"));
  const r = dedupe(set.cases, inv, cfg);
  for (const c of set.cases) { const d = r.pairs.filter((p) => p.a === c.id).map((p) => ({ ref: p.b, similarity: p.similarity, where: p.where })); if (d.length) c.duplicates = d; else delete c.duplicates; }
  writeJson(setFile, set);
  const internal = r.pairs.filter((p) => p.where === "this set"), existing = r.pairs.filter((p) => p.where !== "this set");
  writeText(join(outDir, "duplicates.md"), [`# Possible duplicates — ${set.workItem}`, "", "A match is a prompt to look, not a verdict. Keep both when the intent differs.", "", "## Within this set", "", internal.length ? mdTable(["Case", "Similar to", "Similarity"], internal.map((p) => [p.a, p.b, p.similarity])) : "None.", "", "## Already in the automation suite", "", inv ? (existing.length ? mdTable(["Case", "Existing test", "Where", "Similarity"], existing.map((p) => [p.a, p.b, p.where, p.similarity])) : "None.") : "Not checked (run `scan` first).", ""].join("\n"));
  console.log(`duplicates: ${internal.length} within the set, ${existing.length} against the existing suite${inv ? "" : " (no inventory: run scan)"}; report ${join(outDir, "duplicates.md")}`);
  return 0;
}

export async function coverageCmd(a: Args, cfg: Config, outDir: string): Promise<number> {
  const { set, basis } = load(a, outDir);
  if (!basis) die("coverage needs the test basis (--basis <test-basis.json>)");
  const insights = tryJson(str(a, "insights") || join(outDir, "run-insights.json"));
  const r = coverage(basis, set.cases, insights);
  writeText(join(outDir, "coverage.md"), r.md);
  writeText(join(outDir, "traceability.csv"), r.csv);
  console.log(`coverage: ${r.pct}% of acceptance criteria have cases; ${r.gaps.length} gap(s); report ${join(outDir, "coverage.md")}`);
  for (const g of r.gaps.slice(0, 6)) console.log(`  - ${g}`);
  const min = num(a, "min", -1);
  return min >= 0 && r.pct < min ? 1 : 0;
}
