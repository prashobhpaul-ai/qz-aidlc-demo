// qz-ta-design.ts — model-based test design. From the test basis, derive test cases with named techniques:
// criterion-based (positive/negative), equivalence partitions, boundary values, decision tables, all-pairs
// combinations, state transitions, authorisation, end-to-end, parity and accessibility.
// Deterministic: the same basis and profile always produce the same cases, so reviews are diffable.

import { existsSync } from "node:fs";
import { join } from "node:path";
import type { Basis, Param } from "./qz-ta-intake.ts";
import { type Args, type CaseSet, type Config, type Step, type TestCase, die, flag, nowIso, pad, PLUGIN, priorityFromRisk, readJson, tokens, tryJson, VERSION, writeJson } from "./qz-ta-lib.ts";

type Draft = Omit<TestCase, "id" | "priority" | "tags" | "xrayKey" | "automation" | "status"> & { priority?: string; tags?: string[] };

const UI_WORDS = /\b(screen|page|popup|dialog|modal|button|click|field|form|display|displays|shown|shows|see|sees|visible|dropdown|tab|link|label|grid|table row|tooltip|navigate)\b/i;
const API_WORDS = /\b(api|endpoint|request body|response|status code|http|json|payload|header|returns \d{3}|web ?service|service call)\b/i;

function level(text: string, b: Basis, cfg: Config): string {
  const hasEndpoint = (b.interfaces ?? []).some((i) => i.kind === "endpoint");
  const hasScreen = (b.interfaces ?? []).some((i) => i.kind === "screen");
  const logicRe = cfg.design?.apiFirstPattern ? new RegExp(cfg.design.apiFirstPattern, "i") : /\b(calculat|rate|price|pricing|fee|charge|tax|total|amount|discount|surcharge)\w*/i;
  if (API_WORDS.test(text)) return "api";
  if (UI_WORDS.test(text)) return hasScreen || !hasEndpoint ? "ui" : "api";
  if (logicRe.test(text) && hasEndpoint) return "api";
  return hasEndpoint ? "api" : hasScreen ? "ui" : (cfg.design?.defaultLevel ?? "api");
}

function riskFor(b: Basis, acIds: string[], text: string, extra: string[] = []): { score: number; reasons: string[] } {
  const reasons: string[] = [...extra];
  let score = 4;
  for (const r of b.risks ?? []) {
    if ((r.acIds ?? []).some((x) => acIds.includes(x)) || tokens(r.area).some((t) => t.length > 3 && text.toLowerCase().includes(t))) {
      const s = r.likelihood * r.impact;
      if (s > score) { score = s; }
      reasons.push(`${r.id} ${r.area} (L${r.likelihood}×I${r.impact})`);
    }
  }
  if (extra.length) score = Math.min(9, score + 1);
  return { score: Math.min(9, score), reasons: [...new Set(reasons)] };
}

function errorExpectation(b: Basis): string {
  const r = (b.businessRules ?? []).find((x) => x.id === "BR-ERR");
  return r ? r.text.replace(/^Invalid input results in:\s*/, "") : "the input is rejected with a validation error and nothing is saved";
}
function ifaceName(b: Basis, lvl: string): string {
  const want = lvl === "ui" ? "screen" : "endpoint";
  const i = (b.interfaces ?? []).find((x) => x.kind === want) ?? (b.interfaces ?? [])[0];
  return i ? (i.kind === "screen" ? `the ${i.name} screen` : `${i.method ?? ""} ${i.path ?? i.name}`.trim()) : lvl === "ui" ? "the screen" : "the service";
}

// ---- value sets ----
function stepOf(p: Param): number { return p.step ?? (p.type === "integer" ? 1 : 0.01); }
const r2 = (n: number) => Math.round(n * 1000) / 1000;
export function boundaryValues(p: Param): { valid: number[]; invalid: number[] } {
  const s = stepOf(p);
  const valid: number[] = [], invalid: number[] = [];
  if (p.min !== undefined) {
    const lo = p.minInclusive === false ? p.min + s : p.min;
    valid.push(r2(lo), r2(lo + s)); invalid.push(r2(lo - s));
  }
  if (p.max !== undefined) {
    const hi = p.maxInclusive === false ? p.max - s : p.max;
    valid.push(r2(hi - s), r2(hi)); invalid.push(r2(hi + s));
  }
  return { valid: [...new Set(valid)].sort((a, b) => a - b), invalid: [...new Set(invalid)].sort((a, b) => a - b) };
}
export function representative(p: Param): unknown {
  if (p.values?.length) return p.values[0];
  if (p.type === "boolean") return true;
  if (p.type === "integer" || p.type === "number") {
    if (p.min !== undefined && p.max !== undefined) { const mid = (p.min + p.max) / 2; return p.type === "integer" ? Math.round(mid) : r2(mid); }
    return p.min ?? (p.max !== undefined ? p.max : 1);
  }
  if (p.type === "date") return "{{today+7}}";
  return `{{${p.generator ?? "synthetic"}:${p.name}}}`;
}
export function invalidClasses(p: Param): { label: string; value: unknown }[] {
  const out: { label: string; value: unknown }[] = [];
  if (p.required) { out.push({ label: "missing", value: "<absent>" }, { label: "null", value: null }); if (p.type !== "boolean") out.push({ label: "empty", value: "" }); }
  if (p.type === "integer" || p.type === "number") { out.push({ label: "not a number", value: "abc" }); if (p.type === "integer") out.push({ label: "decimal", value: 1.5 }); if ((p.min ?? 0) >= 0) out.push({ label: "negative", value: -1 }); }
  if (p.type === "enum" && p.values?.length) out.push({ label: "value outside the allowed list", value: "ZZZ_INVALID" });
  if (p.maxLength !== undefined) out.push({ label: `longer than ${p.maxLength} characters`, value: "x".repeat(p.maxLength + 1) });
  if (p.minLength !== undefined && p.minLength > 0) out.push({ label: `shorter than ${p.minLength} characters`, value: "x".repeat(Math.max(0, p.minLength - 1)) });
  if (p.pattern) out.push({ label: "format does not match the pattern", value: "!!bad-format!!" });
  if (p.type === "date") out.push({ label: "not a date", value: "2026-02-30" });
  return out;
}

/** Greedy all-pairs (IPOG-style horizontal growth): every value pair of every two parameters appears at least once. */
export function allPairs(params: { name: string; values: unknown[] }[]): Record<string, unknown>[] {
  if (params.length < 2) return params.length ? params[0].values.map((v) => ({ [params[0].name]: v })) : [];
  const sorted = [...params].sort((a, b) => b.values.length - a.values.length || a.name.localeCompare(b.name));
  let rows: Record<string, unknown>[] = [];
  for (const a of sorted[0].values) for (const b of sorted[1].values) rows.push({ [sorted[0].name]: a, [sorted[1].name]: b });
  for (let k = 2; k < sorted.length; k++) {
    const p = sorted[k];
    const uncovered = new Set<string>();
    for (let j = 0; j < k; j++) for (const vj of sorted[j].values) for (const vk of p.values) uncovered.add(`${j}|${String(vj)}|${String(vk)}`);
    for (const row of rows) {
      let best = p.values[0], bestN = -1;
      for (const v of p.values) {
        let n = 0;
        for (let j = 0; j < k; j++) if (uncovered.has(`${j}|${String(row[sorted[j].name])}|${String(v)}`)) n++;
        if (n > bestN) { bestN = n; best = v; }
      }
      row[p.name] = best;
      for (let j = 0; j < k; j++) uncovered.delete(`${j}|${String(row[sorted[j].name])}|${String(best)}`);
    }
    while (uncovered.size) {
      const [first] = uncovered;
      const [j0, vj0, vk0] = first.split("|");
      const row: Record<string, unknown> = {};
      for (let j = 0; j < k; j++) row[sorted[j].name] = sorted[j].values[0];
      row[sorted[Number(j0)].name] = sorted[Number(j0)].values.find((v) => String(v) === vj0);
      row[p.name] = p.values.find((v) => String(v) === vk0);
      for (let j = 0; j < k; j++) { const cand = sorted[j].values; for (const v of cand) if (uncovered.has(`${j}|${String(v)}|${String(row[p.name])}`)) { row[sorted[j].name] = v; break; } }
      for (let j = 0; j < k; j++) uncovered.delete(`${j}|${String(row[sorted[j].name])}|${String(row[p.name])}`);
      rows.push(row);
    }
  }
  const seen = new Set<string>();
  rows = rows.filter((r) => { const k = JSON.stringify(sorted.map((p) => r[p.name])); if (seen.has(k)) return false; seen.add(k); return true; });
  return rows;
}

// ---- generators ----
const cap = (t: string) => (t ? t[0].toUpperCase() + t.slice(1) : t);
export function criterionTitle(ac: { text: string; given?: string[]; when?: string[]; then?: string[]; negative?: boolean }): string {
  const clean = (t: string) => t.replace(/[.;]\s*$/, "").replace(/\s+/g, " ").trim();
  if (ac.then?.length) {
    const cond = ac.when?.length ? ` when ${clean(ac.when[0]).replace(/^(they|the user|an? \w+)\s+/i, "")}` : ac.given?.length ? ` given ${clean(ac.given[0])}` : "";
    const t = `${cap(clean(ac.then[0]))}${cond}`;
    return t.length > 120 ? t.slice(0, 117).replace(/\s+\S*$/, "") + "…" : t;
  }
  const t = cap(clean(ac.text));
  return t.length > 150 ? t.slice(0, 147).replace(/\s+\S*$/, "") + "…" : t;
}
const PARITY_RE = /\b(same as (the )?(current|existing|legacy)|parity|match(es)? the (current|existing|legacy))\b/i;

const validRecord = (b: Basis) => Object.fromEntries(b.parameters.map((p) => [p.name, representative(p)]));

function fromCriteria(b: Basis, cfg: Config): Draft[] {
  const out: Draft[] = [];
  const err = errorExpectation(b);
  const valid = validRecord(b);
  const limitAcs = new Set(b.parameters.flatMap((p) => (p.notes ?? "").match(/limits inferred from (AC-[\w.]+)/)?.[1] ?? []));
  for (const ac of b.acceptanceCriteria) {
    // Covered better elsewhere: pure limit rules by boundary cases, parity rules by the parity case.
    if (ac.kind !== "gwt" && limitAcs.has(ac.id)) continue;
    if (ac.kind !== "gwt" && PARITY_RE.test(ac.text)) continue;
    const lvl = level(ac.text, b, cfg);
    const steps: Step[] = [];
    let n = 1;
    for (const g of ac.given ?? []) steps.push({ n: n++, action: `Arrange: ${g}`, expected: "Precondition is in place" });
    const whens = ac.when?.length ? ac.when : [ac.kind === "gwt" ? "Perform the action described in the criterion" : `Exercise the behaviour: ${ac.text}`];
    for (const w of whens) steps.push({ n: n++, action: w[0].toUpperCase() + w.slice(1), expected: "" });
    const thens = ac.then?.length ? ac.then : [ac.negative ? err : "The behaviour described in the criterion is observed"];
    steps[steps.length - 1].expected = thens[0];
    for (const t of thens.slice(1)) steps.push({ n: n++, action: "Verify", expected: t });
    const neg = !!ac.negative;
    out.push({
      title: criterionTitle(ac),
      objective: `${neg ? "Negative path" : "Acceptance"} check for ${ac.id}: ${ac.text}`.slice(0, 400),
      type: neg ? "negative" : "functional", technique: neg ? "criterion-negative" : "criterion-positive", level: lvl,
      risk: riskFor(b, [ac.id], ac.text, neg ? ["negative path"] : []),
      preconditions: [], data: { ref: "valid record (qz-ta data)", values: { ...valid } }, steps, trace: { acIds: [ac.id], ruleIds: [], parameters: [] },
    });
  }
  return out;
}

function fromParameters(b: Basis, cfg: Config): Draft[] {
  const out: Draft[] = [];
  const err = errorExpectation(b);
  const valid = Object.fromEntries(b.parameters.map((p) => [p.name, representative(p)]));
  const relatedAcs = (p: Param) => b.acceptanceCriteria.filter((a) => a.text.toLowerCase().includes((p.label ?? p.name).toLowerCase()) || a.text.toLowerCase().includes(p.name.toLowerCase())).map((a) => a.id);
  const hasEndpoint = (b.interfaces ?? []).some((i) => i.kind === "endpoint");
  // Data-driven checks of one input run cheapest and most deterministically at API level when there is an API.
  const dataLevel = (cfg.design?.dataDrivenLevel as string | undefined) ?? (hasEndpoint ? "api" : undefined);
  for (const p of b.parameters) {
    const acIds = relatedAcs(p);
    const lvl = dataLevel ?? level(`${p.label ?? p.name} ${acIds.map((id) => b.acceptanceCriteria.find((a) => a.id === id)?.text).join(" ")}`, b, cfg);
    const where = ifaceName(b, lvl);
    const pend = p.inferred ? [`limit for ${p.name} not yet confirmed (see test-basis questions)`] : [];
    const label = p.label ?? p.name;
    const unit = p.unit ? ` ${p.unit}` : "";
    if (p.type === "integer" || p.type === "number") {
      const bv = boundaryValues(p);
      if (bv.valid.length) out.push({
        title: `Accepts ${label} at its boundaries (${bv.valid.join(", ")}${unit})`,
        objective: `Boundary value analysis on ${label}: values on and just inside each limit are accepted.${pend.length ? " " + pend[0] + "." : ""}`,
        type: "boundary", technique: "boundary-value-analysis", level: lvl, risk: riskFor(b, acIds, label, ["boundary"].concat(pend)),
        preconditions: [], data: { values: { ...valid, [p.name]: bv.valid } },
        steps: [{ n: 1, action: `Prepare an otherwise valid input with ${label} = {{each}}${unit}`, data: bv.valid.join(", "), expected: "Input is ready" }, { n: 2, action: `Submit it to ${where}`, expected: `Accepted for every value; ${label} is stored or used as entered` }],
        trace: { acIds, ruleIds: [], parameters: [p.name] },
      });
      if (bv.invalid.length) out.push({
        title: `Rejects ${label} just outside its limits (${bv.invalid.join(", ")}${unit})`,
        objective: `Boundary value analysis on ${label}: the first value outside each limit is rejected.${pend.length ? " " + pend[0] + "." : ""}`,
        type: "boundary", technique: "boundary-value-analysis", level: lvl, risk: riskFor(b, acIds, label, ["boundary", "negative path"].concat(pend)),
        preconditions: [], data: { values: { ...valid, [p.name]: bv.invalid } },
        steps: [{ n: 1, action: `Prepare an otherwise valid input with ${label} = {{each}}${unit}`, data: bv.invalid.join(", "), expected: "Input is ready" }, { n: 2, action: `Submit it to ${where}`, expected: `For every value: ${err}` }],
        trace: { acIds, ruleIds: [], parameters: [p.name] },
      });
    }
    const inv = invalidClasses(p);
    if (inv.length) out.push({
      title: `Rejects malformed ${label} (${inv.map((x) => x.label).slice(0, 4).join(", ")}${inv.length > 4 ? ", …" : ""})`,
      objective: `Equivalence partitioning on ${label}: each invalid class is rejected without side effects.`,
      type: "negative", technique: "equivalence-partitioning", level: lvl, risk: riskFor(b, acIds, label, ["negative path"]),
      preconditions: [], data: { values: { ...valid, [p.name]: inv.map((x) => ({ class: x.label, value: x.value })) } },
      steps: [{ n: 1, action: `Prepare an otherwise valid input with ${label} set to each invalid class`, data: inv.map((x) => x.label).join("; "), expected: "Input is ready" }, { n: 2, action: `Submit it to ${where}`, expected: `For every class: ${err}` }],
      trace: { acIds, ruleIds: [], parameters: [p.name] },
    });
    if (p.type === "enum" && (p.values?.length ?? 0) > 1 && (cfg.design?.enumEachValue ?? true)) out.push({
      title: `Accepts every allowed ${label} value (${p.values!.slice(0, 5).join(", ")}${p.values!.length > 5 ? ", …" : ""})`,
      objective: `Equivalence partitioning on ${label}: each allowed value is a valid class.`,
      type: "equivalence", technique: "equivalence-partitioning", level: lvl, risk: riskFor(b, acIds, label),
      preconditions: [], data: { values: { ...valid, [p.name]: p.values } },
      steps: [{ n: 1, action: `Prepare an otherwise valid input with ${label} = {{each}}`, data: p.values!.join(", "), expected: "Input is ready" }, { n: 2, action: `Submit it to ${where}`, expected: "Accepted for every value" }],
      trace: { acIds, ruleIds: [], parameters: [p.name] },
    });
  }
  return out;
}

function fromDecisions(b: Basis, cfg: Config): Draft[] {
  return (b.decisionRules ?? []).map((r) => {
    const cond = Object.entries(r.when).map(([k, v]) => `${k} = ${v}`).join(", ");
    const lvl = level(`${cond} ${r.then}`, b, cfg);
    return {
      title: `Decision ${r.id}: when ${cond} then ${r.then}`.slice(0, 150),
      objective: `Decision-table rule ${r.id}: the combination ${cond} leads to "${r.then}".`,
      type: "decision", technique: "decision-table", level: lvl, risk: riskFor(b, [], `${cond} ${r.then}`),
      preconditions: [], data: { values: { ...r.when } },
      steps: [{ n: 1, action: `Prepare an input where ${cond}`, expected: "Input is ready" }, { n: 2, action: `Submit it to ${ifaceName(b, lvl)}`, expected: r.then }],
      trace: { acIds: [], ruleIds: [r.id], parameters: Object.keys(r.when) },
    } as Draft;
  });
}

function fromPairs(b: Basis, cfg: Config): Draft[] {
  const ps = b.parameters.filter((p) => (p.type === "enum" && (p.values?.length ?? 0) > 1) || p.type === "boolean").map((p) => ({ name: p.name, values: p.type === "boolean" ? [true, false] : p.values! }));
  if (ps.length < (cfg.design?.pairwiseMinParams ?? 3)) return [];
  const rows = allPairs(ps);
  const full = ps.reduce((n, p) => n * p.values.length, 1);
  const lvl = (b.interfaces ?? []).some((i) => i.kind === "endpoint") ? "api" : level(ps.map((p) => p.name).join(" "), b, cfg);
  return [{
    title: `Combinations of ${ps.map((p) => p.name).join(", ")} (${rows.length} all-pairs rows instead of ${full})`,
    objective: `All-pairs (pairwise) combination testing: every pair of values of ${ps.map((p) => p.name).join(", ")} is exercised at least once in ${rows.length} rows.`,
    type: "pairwise", technique: "all-pairs", level: lvl, risk: riskFor(b, [], ps.map((p) => p.name).join(" ")),
    preconditions: [], data: { values: { rows } },
    steps: [{ n: 1, action: "For each row, prepare an otherwise valid input with the row's values", data: `${rows.length} rows`, expected: "Input is ready" }, { n: 2, action: `Submit it to ${ifaceName(b, lvl)}`, expected: "Accepted, and the result is consistent with the business rules for that combination" }],
    trace: { acIds: [], ruleIds: [], parameters: ps.map((p) => p.name) },
  }];
}

function fromStates(b: Basis, cfg: Config): Draft[] {
  const st = b.states;
  if (!st?.transitions.length) return [];
  const out: Draft[] = [];
  const lvl = level("state status", b, cfg);
  for (const t of st.transitions) out.push({
    title: `State: ${t.from} → ${t.to} on ${t.event}`, objective: `State-transition testing: from ${t.from}, the event "${t.event}" moves the item to ${t.to}.`,
    type: "state", technique: "state-transition", level: lvl, risk: riskFor(b, [], `${t.from} ${t.to}`),
    preconditions: [`An item in state ${t.from}`], data: { values: {} },
    steps: [{ n: 1, action: `Trigger "${t.event}"`, expected: `The item is in state ${t.to}` }], trace: { acIds: [], ruleIds: [], parameters: [] },
  });
  const states = [...new Set(st.transitions.flatMap((t) => [t.from, t.to]))];
  const events = [...new Set(st.transitions.map((t) => t.event))];
  const terminal = states.filter((s) => !st.transitions.some((t) => t.from === s));
  for (const s of terminal.slice(0, 3)) {
    const ev = events[0];
    out.push({
      title: `State: "${ev}" is refused in final state ${s}`, objective: `Invalid transition: ${s} has no outgoing transitions, so "${ev}" must be refused without changing state.`,
      type: "state", technique: "state-transition-invalid", level: lvl, risk: riskFor(b, [], s, ["negative path"]),
      preconditions: [`An item in state ${s}`], data: { values: {} },
      steps: [{ n: 1, action: `Trigger "${ev}"`, expected: `Refused; the item stays in state ${s}` }], trace: { acIds: [], ruleIds: [], parameters: [] },
    });
  }
  return out;
}

function fromInterfaces(b: Basis, cfg: Config): Draft[] {
  const out: Draft[] = [];
  const triad: { status: number; label: string; how: string }[] = cfg.design?.authChecks ?? [
    { status: 401, label: "no token", how: "Send the request without an Authorization header" },
    { status: 403, label: "expired or insufficient token", how: "Send the request with an expired token" },
  ];
  // An empty authChecks list means the API has no authentication: generate no auth cases.
  if (triad.length) for (const i of (b.interfaces ?? []).filter((x) => x.kind === "endpoint" && x.auth !== false)) {
    out.push({
      title: `Auth: ${i.method} ${i.path} refuses ${triad.map((t) => `${t.status} ${t.label}`).join(", ")}`.slice(0, 155),
      objective: `Authorisation checks on ${i.name}: each unauthorised call is refused with the right status and changes nothing.`,
      type: "auth", technique: "authorisation-matrix", level: "api", risk: riskFor(b, [], "auth security", ["security"]),
      preconditions: ["A valid request body"], data: { values: { checks: triad } },
      steps: triad.map((t, k) => ({ n: k + 1, action: t.how, expected: `HTTP ${t.status}; nothing is created or changed` })),
      trace: { acIds: [], ruleIds: [], parameters: [] },
    });
  }
  if (cfg.design?.accessibility !== false) for (const s of (b.interfaces ?? []).filter((x) => x.kind === "screen").slice(0, 3)) out.push({
    title: `Accessibility: ${s.name} is usable by keyboard and screen reader`, objective: `Accessibility smoke on ${s.name}: focus order, labels on inputs, visible focus, error messages announced.`,
    type: "accessibility", technique: "accessibility-checklist", level: "ui", risk: { score: 3, reasons: ["accessibility"] },
    preconditions: [`${s.name} is open`], data: { values: {} },
    steps: [
      { n: 1, action: "Move through every control with Tab and Shift+Tab", expected: "Focus order follows the visual order; focus is always visible" },
      { n: 2, action: "Check each input's accessible name", expected: "Every input has a label or aria-label" },
      { n: 3, action: "Trigger a validation error", expected: "The error is shown next to the field and is announced (role=alert or aria-live)" },
    ],
    trace: { acIds: [], ruleIds: [], parameters: [] },
  });
  return out;
}

function fromJourney(b: Basis, cfg: Config): Draft[] {
  const pos = b.acceptanceCriteria.filter((a) => !a.negative && a.kind === "gwt" && (a.when?.length ?? 0) > 0);
  if (pos.length < 2) return [];
  const lvl = (b.interfaces ?? []).some((i) => i.kind === "screen") ? "ui" : "api";
  const out: Draft[] = [{
    title: `End to end: ${b.title}`.slice(0, 150), objective: `Happy path through ${pos.map((a) => a.id).join(", ")} in one flow, as a user would do it.`,
    type: "e2e", technique: "use-case-flow", level: lvl, risk: { score: 7, reasons: ["core user journey"] },
    preconditions: ["Test environment is dev or QA", "Synthetic test data only"], data: { ref: "valid record (qz-ta data)", values: validRecord(b) },
    steps: pos.map((a, k) => ({ n: k + 1, action: a.when![0].replace(/^\w/, (c) => c.toUpperCase()), expected: a.then?.[0] ?? "The criterion's outcome is observed" })),
    trace: { acIds: pos.map((a) => a.id), ruleIds: [], parameters: [] },
  }];
  const parity = b.acceptanceCriteria.filter((a) => PARITY_RE.test(a.text));
  if (parity.length || cfg.design?.parity) out.push({
    title: `Parity: new and current system give the same result for the same input`, objective: "Legacy parity: identical inputs produce identical outputs (to the agreed tolerance) on the current and the new implementation.",
    type: "parity", technique: "differential-parity", level: "parity", risk: { score: 8, reasons: ["replacement of existing behaviour"] },
    preconditions: ["Both implementations reachable in the same test environment", "A shared set of synthetic inputs"], data: { values: {} },
    steps: [{ n: 1, action: "Send each input to the current implementation", expected: "Result recorded" }, { n: 2, action: "Send the same input to the new implementation", expected: "Result recorded" }, { n: 3, action: "Compare results field by field", expected: "Equal within the agreed tolerance; every difference is listed" }],
    trace: { acIds: parity.map((a) => a.id), ruleIds: [], parameters: [] },
  });
  return out;
}

// ---- finishing ----
export function automationScore(c: Pick<TestCase, "level" | "type" | "steps" | "data">, cfg: Config): { candidate: boolean; score: number; reasons: string[] } {
  const reasons: string[] = [];
  let s = 0;
  if (c.level === "api" || c.level === "contract" || c.level === "unit") { s += 35; reasons.push("API/contract level: stable and fast"); }
  else if (c.level === "parity") { s += 40; reasons.push("parity: scripted comparison of two implementations"); }
  else if (c.level === "ui") { s += 25; reasons.push("UI level: automate with existing fixtures and page objects"); }
  if (c.steps.every((x) => x.expected && x.expected.length > 3)) { s += 20; reasons.push("every step has an expected result"); } else reasons.push("some steps lack an expected result");
  if (Object.keys(c.data.values ?? {}).length) { s += 15; reasons.push("test data is defined"); }
  const bound = c.steps.filter((x) => x.binding && x.binding.kind !== "none").length;
  if (bound) { s += Math.round(25 * (bound / c.steps.length)); reasons.push(`${bound}/${c.steps.length} steps bound to existing automation code`); }
  if (["exploratory", "accessibility"].includes(c.type)) { s -= 30; reasons.push(`${c.type}: mostly manual judgement`); }
  if (["boundary", "negative", "equivalence", "pairwise", "decision", "auth"].includes(c.type)) { s += 10; reasons.push("data-driven: one script covers many values"); }
  s = Math.max(0, Math.min(100, s));
  return { candidate: s >= (cfg.automation?.minScore ?? 60), score: s, reasons };
}

export function tagsFor(c: Pick<TestCase, "level" | "priority" | "type">, cfg: Config): string[] {
  const map = cfg.tags ?? {};
  const byLevel = map[c.level] ?? map.default ?? { smoke: "@smoke", regression: "@regression" };
  const smokeTypes: string[] = cfg.suites?.smoke?.types ?? ["functional", "e2e", "parity", "auth"];
  const t = [c.priority === "P1" && smokeTypes.includes(c.type) ? byLevel.smoke : byLevel.regression];
  const extra = map.byType?.[c.type];
  if (extra) t.push(extra);
  return [...new Set(t.filter(Boolean))];
}

export function finalise(b: Basis, drafts: Draft[], cfg: Config): TestCase[] {
  const seen = new Set<string>();
  const prefix = cfg.ids?.casePrefix ?? "TC";
  const out: TestCase[] = [];
  for (const d of drafts) {
    const key = `${d.technique}|${d.title.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const priority = d.priority ?? (d.type === "e2e" ? "P1" : priorityFromRisk(d.risk.score));
    const c: TestCase = { ...d, id: "", priority, tags: [], xrayKey: "PENDING", automation: { candidate: false, score: 0, reasons: [] }, status: "draft" } as TestCase;
    if (c.title.length > 160) c.title = c.title.slice(0, 157) + "...";
    if (c.title.length < 8) c.title = `${c.title} (${c.type})`;
    c.tags = d.tags ?? tagsFor(c, cfg);
    c.automation = automationScore(c, cfg);
    if (c.level === "manual") c.automation.candidate = false;
    out.push(c);
  }
  const order: Record<string, number> = { P1: 0, P2: 1, P3: 2, P4: 3 };
  out.sort((x, y) => order[x.priority] - order[y.priority] || y.risk.score - x.risk.score || x.title.localeCompare(y.title));
  out.forEach((c, i) => (c.id = `${prefix}-${b.workItem}-${pad(i + 1)}`));
  return out;
}

export function design(b: Basis, cfg: Config): TestCase[] {
  const on = (k: string) => cfg.design?.techniques?.[k] !== false;
  const drafts: Draft[] = [
    ...(on("journey") ? fromJourney(b, cfg) : []),
    ...(on("criteria") ? fromCriteria(b, cfg) : []),
    ...(on("decisionTable") ? fromDecisions(b, cfg) : []),
    ...(on("parameters") ? fromParameters(b, cfg) : []),
    ...(on("pairwise") ? fromPairs(b, cfg) : []),
    ...(on("states") ? fromStates(b, cfg) : []),
    ...(on("interfaces") ? fromInterfaces(b, cfg) : []),
  ];
  return finalise(b, drafts, cfg);
}

export async function designCmd(a: Args, cfg: Config, outDir: string): Promise<number> {
  const bf = a._[1] ?? join(outDir, "test-basis.json");
  if (!existsSync(bf)) die(`test basis not found: ${bf} (run intake first)`);
  const b = readJson<Basis>(bf);
  const open = b.clarifications.filter((c) => c.status === "open");
  if (open.length && !flag(a, "allow-open-questions")) {
    console.error(`! ${open.length} open question(s) in the test basis (${open.map((c) => c.id).join(", ")}). Answer them first, or pass --allow-open-questions to design with the assumptions marked on each affected case.`);
    return 3;
  }
  let cases = design(b, cfg);
  const target = join(outDir, "test-cases.json");
  const prev = tryJson<CaseSet>(target);
  if (prev && !flag(a, "replace")) {
    const keep = prev.cases.filter((c) => c.status !== "draft" || c.technique.startsWith("agent:"));
    if (keep.length) {
      const keepTitles = new Set(keep.map((c) => c.title.toLowerCase()));
      cases = [...keep, ...cases.filter((c) => !keepTitles.has(c.title.toLowerCase()))];
      const prefix = cfg.ids?.casePrefix ?? "TC";
      let n = Math.max(0, ...keep.map((c) => Number(c.id.split("-").pop()) || 0));
      for (const c of cases) if (!keep.includes(c)) c.id = `${prefix}-${b.workItem}-${pad(++n)}`;
      console.log(`kept ${keep.length} reviewed/approved/agent-authored case(s) from the previous run`);
    }
  }
  const set: CaseSet = { workItem: b.workItem, version: VERSION, generatedBy: `qz-ta design (${PLUGIN})`, generatedAt: nowIso(), profile: cfg.$profileFile ? String(cfg.$profileFile).split(/[\\/]/).slice(-2).join("/") : null, cases };
  writeJson(target, set);
  const by = (k: keyof TestCase) => Object.entries(cases.reduce((m: Record<string, number>, c) => ((m[String(c[k])] = (m[String(c[k])] ?? 0) + 1), m), {})).map(([x, n]) => `${x}:${n}`).join(" ");
  console.log(`designed ${cases.length} case(s) for ${b.workItem}`);
  console.log(`  techniques  ${by("technique")}`);
  console.log(`  levels      ${by("level")}`);
  console.log(`  priorities  ${by("priority")}`);
  console.log(`  automation candidates ${cases.filter((c) => c.automation.candidate).length}/${cases.length}`);
  console.log(`wrote ${target}`);
  return 0;
}
