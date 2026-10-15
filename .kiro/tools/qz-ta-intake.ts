// qz-ta-intake.ts — turn a story (Markdown, Jira issue JSON export, Gherkin feature or text) into a
// test basis, and turn every ambiguity into a multiple-choice question in the AI-DLC questions format.
// Deterministic: parsing, ambiguity detection and question wording are rules, not a model.

import { existsSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { type Args, type Config, die, nowIso, PLUGIN, readJson, sha256, slug, str, writeJson, writeText } from "./qz-ta-lib.ts";

export interface AC { id: string; text: string; kind: "gwt" | "rule" | "text"; given?: string[]; when?: string[]; then?: string[]; negative?: boolean }
export interface Param { name: string; label?: string; type: string; required: boolean; min?: number; max?: number; minInclusive?: boolean; maxInclusive?: boolean; step?: number; minLength?: number; maxLength?: number; pattern?: string; values?: (string | number | boolean)[]; unit?: string; generator?: string; inferred?: boolean; notes?: string }
export interface Clar { id: string; kind: string; about?: string; question: string; context?: string; options: string[]; answer?: string; status: "open" | "answered" | "waived" }
export interface Basis {
  workItem: string; title: string; source: { kind: string; path?: string; sha256?: string };
  story?: { asA?: string; iWant?: string; soThat?: string; description?: string };
  acceptanceCriteria: AC[]; businessRules?: { id: string; text: string; source?: string }[];
  parameters: Param[]; decisionRules?: { id: string; when: Record<string, unknown>; then: string; source?: string }[];
  states?: { initial?: string; transitions: { from: string; event: string; to: string }[] };
  interfaces?: { kind: string; name: string; method?: string; path?: string; auth?: boolean; createsData?: boolean }[];
  risks?: { id: string; area: string; likelihood: number; impact: number; note?: string; acIds?: string[] }[];
  clarifications: Clar[]; provenance: { agent: string; tool?: string; model?: string; sources?: string[]; generatedAt?: string };
}

const NEGATIVE = /\b(invalid|error|reject|rejected|not allowed|cannot|can't|must not|missing|exceed|exceeds|fail|fails|denied|unauthori[sz]ed|forbidden|blank|empty|null|wrong|expired|duplicate)\b/i;
const VAGUE: [RegExp, string][] = [
  [/\b(fast|quick|quickly|promptly|responsive|performant)\b/i, "speed"],
  [/\b(user[- ]friendly|intuitive|easy|simple|nice|clean)\b/i, "usability"],
  [/\b(appropriate|appropriately|properly|correctly|correct|reasonable|adequate|as needed|as expected|accordingly)\b/i, "outcome"],
  [/\b(etc\.?|and so on|and more|such as)\b/i, "open list"],
  [/\b(some|several|many|few|various)\b/i, "quantity"],
  [/\b(handle|handles|support|supports|manage|manages)\b/i, "behaviour"],
];

// ---------------- source readers ----------------
function adfToText(n: any): string {
  if (!n) return "";
  if (typeof n === "string") return n;
  if (n.type === "text") return n.text ?? "";
  const inner = (n.content ?? []).map(adfToText).join(n.type === "bulletList" || n.type === "orderedList" ? "\n" : "");
  switch (n.type) {
    case "paragraph": return inner + "\n";
    case "heading": return `${"#".repeat(n.attrs?.level ?? 2)} ${inner}\n`;
    case "listItem": return `- ${inner.trim()}`;
    case "hardBreak": return "\n";
    case "table": return (n.content ?? []).map((r: any) => "| " + (r.content ?? []).map((c: any) => adfToText(c).trim().replace(/\n/g, " ")).join(" | ") + " |").join("\n") + "\n";
    default: return inner;
  }
}

function readSource(file: string): { kind: string; text: string; title?: string; key?: string } {
  const raw = readFileSync(file, "utf-8");
  const lower = file.toLowerCase();
  if (lower.endsWith(".json")) {
    const j = JSON.parse(raw);
    const issue = j.issues?.[0] ?? j;
    const f = issue.fields ?? {};
    const desc = typeof f.description === "string" ? f.description : adfToText(f.description);
    // Acceptance-criteria custom fields vary by Jira instance: take any customfield whose value reads like criteria.
    const extra = Object.entries(f)
      .filter(([k, v]) => k.startsWith("customfield_") && v && (typeof v === "string" || typeof v === "object"))
      .map(([, v]) => (typeof v === "string" ? v : adfToText(v)))
      .filter((t) => /\b(given|when|then|acceptance|AC\s?\d)/i.test(t));
    const text = [`# ${issue.key ?? ""} ${f.summary ?? ""}`.trim(), desc, ...extra.map((t) => `\n## Acceptance Criteria\n${t}`)].join("\n");
    return { kind: "jira-json", text, title: f.summary, key: issue.key };
  }
  if (lower.endsWith(".feature")) return { kind: "gherkin", text: raw };
  if (lower.endsWith(".md") || lower.endsWith(".markdown")) return { kind: "story-md", text: raw };
  return { kind: "text", text: raw };
}

// ---------------- markdown helpers ----------------
interface Section { heading: string; body: string[] }
function sections(text: string): { title: string; preface: string[]; sections: Section[] } {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  let title = "";
  const pre: string[] = [];
  const out: Section[] = [];
  let cur: Section | null = null;
  for (const l of lines) {
    const h = l.match(/^(#{1,6})\s+(.*)$/);
    if (h && h[1].length === 1 && !title) { title = h[2].trim(); continue; }
    if (h) { cur = { heading: h[2].trim(), body: [] }; out.push(cur); continue; }
    if (cur) cur.body.push(l); else pre.push(l);
  }
  return { title, preface: pre, sections: out };
}
const sec = (all: Section[], re: RegExp) => all.filter((s) => re.test(s.heading));

function tableRows(lines: string[]): Record<string, string>[] {
  const t = lines.filter((l) => /^\s*\|.*\|\s*$/.test(l));
  if (t.length < 2) return [];
  const cells = (l: string) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
  const head = cells(t[0]).map((h) => h.toLowerCase());
  return t.slice(1).filter((l) => !/^\s*\|?\s*:?-{2,}/.test(l)).map((l) => { const c = cells(l); const r: Record<string, string> = {}; head.forEach((h, i) => (r[h] = c[i] ?? "")); return r; });
}
const pick = (r: Record<string, string>, ...keys: string[]) => { for (const k of Object.keys(r)) if (keys.some((x) => k === x || k.startsWith(x))) return r[k]; return ""; };

// ---------------- acceptance criteria ----------------
function splitItems(lines: string[]): string[] {
  const items: string[] = [];
  let cur: string[] = [];
  const flush = () => { const t = cur.join("\n").trim(); if (t) items.push(t); cur = []; };
  for (const l of lines) {
    if (/^\s*\|/.test(l)) continue;
    const start = /^\s*(?:[-*+]|\d+[.)]|AC[-\s]?\d+[a-z]?\s*[:.)-]|Scenario(?: Outline)?:)\s*/i.test(l) && !/^\s*(?:[-*+])\s*(and|but)\b/i.test(l);
    const gwtCont = /^\s*(?:[-*+]\s*)?(given|when|then|and|but)\b/i.test(l) && cur.length > 0 && !/^\s*(?:[-*+]|\d+[.)])\s*(given)\b/i.test(l);
    if (start && !gwtCont) { flush(); cur.push(l); }
    else if (l.trim() === "") { if (cur.length && !/^(given|when|then|and)/i.test(cur[cur.length - 1].trim())) flush(); }
    else cur.push(l);
  }
  flush();
  return items;
}

function parseAc(item: string, n: number): AC {
  const idm = item.match(/^\s*(?:[-*+]\s*|\d+[.)]\s*)?(AC[-\s]?(\d+[a-z]?))\s*[:.)-]/i);
  const id = idm ? `AC-${idm[2]}` : `AC-${n}`;
  let text = item.replace(/^\s*(?:[-*+]\s*|\d+[.)]\s*)?(AC[-\s]?\d+[a-z]?\s*[:.)-]\s*)?/i, "").replace(/^Scenario(?: Outline)?:\s*/i, "").trim();
  const lines = text.split(/\n|(?=\b(?:Given|When|Then|And|But)\b)/).map((l) => l.replace(/^\s*[-*+]\s*/, "").trim()).filter(Boolean);
  const given: string[] = [], when: string[] = [], then: string[] = [];
  let bucket: string[] | null = null;
  for (const l of lines) {
    const m = l.match(/^(Given|When|Then|And|But)\b\s*(.*)$/i);
    if (!m) continue;
    const w = m[1].toLowerCase();
    if (w === "given") bucket = given; else if (w === "when") bucket = when; else if (w === "then") bucket = then;
    if (bucket) bucket.push(m[2].replace(/[.;,]\s*$/, ""));
  }
  const kind: AC["kind"] = when.length || then.length ? "gwt" : /\b(must|shall|should|only|always|never)\b/i.test(text) ? "rule" : "text";
  text = text.replace(/\s+/g, " ");
  const ac: AC = { id, text, kind, negative: NEGATIVE.test(text) };
  if (kind === "gwt") { ac.given = given; ac.when = when; ac.then = then; }
  return ac;
}

// ---------------- parameters ----------------
function toNum(s: string): number | undefined { const m = s.replace(/,/g, "").match(/-?\d+(?:\.\d+)?/); return m ? Number(m[0]) : undefined; }
function paramsFromTable(rows: Record<string, string>[]): Param[] {
  const out: Param[] = [];
  for (const r of rows) {
    const rawName = pick(r, "name", "field", "parameter", "input");
    if (!rawName) continue;
    const name = rawName.replace(/[^A-Za-z0-9_.]/g, "_").replace(/^_+|_+$/g, "").replace(/^(\d)/, "p$1");
    const type0 = (pick(r, "type") || "string").toLowerCase();
    const type = /enum|list|choice|select|code list/.test(type0) ? "enum" : /int/.test(type0) ? "integer" : /num|dec|float|double|money|amount/.test(type0) ? "number" : /bool/.test(type0) ? "boolean" : /date/.test(type0) ? "date" : /code/.test(type0) ? "code" : "string";
    const p: Param = { name, label: rawName, type, required: /^(y|yes|true|required|mandatory|m)$/i.test(pick(r, "required", "mandatory", "req")) };
    const range = pick(r, "range");
    if (range) { const m = range.replace(/,/g, "").match(/(-?\d+(?:\.\d+)?)\s*(?:-|–|to|\.\.)\s*(-?\d+(?:\.\d+)?)/); if (m) { p.min = Number(m[1]); p.max = Number(m[2]); } }
    const mn = pick(r, "min"); if (mn && toNum(mn) !== undefined) p.min = toNum(mn);
    const mx = pick(r, "max"); if (mx && toNum(mx) !== undefined) p.max = toNum(mx);
    const len = pick(r, "length", "maxlength", "max length"); if (len) { const m = len.match(/(\d+)\s*(?:-|–|to)\s*(\d+)/); if (m) { p.minLength = Number(m[1]); p.maxLength = Number(m[2]); } else if (toNum(len) !== undefined) p.maxLength = toNum(len); }
    const vals = pick(r, "values", "allowed", "options", "enum");
    if (vals) { p.values = vals.split(/[,/;]|\bor\b/).map((v) => v.trim().replace(/^`|`$/g, "")).filter(Boolean); if (p.type === "string") p.type = "enum"; }
    const unit = pick(r, "unit", "uom"); if (unit) p.unit = unit;
    const pat = pick(r, "pattern", "format", "regex"); if (pat && /[\\^$[\]]/.test(pat)) p.pattern = pat.replace(/^`|`$/g, "");
    const gen = pick(r, "generator"); if (gen) p.generator = gen;
    const notes = pick(r, "notes", "rule", "description"); if (notes) p.notes = notes;
    if (p.min !== undefined) p.minInclusive = true;
    if (p.max !== undefined) p.maxInclusive = true;
    out.push(p);
  }
  return out;
}

/** Numeric limits stated in prose ("weight between 1 and 300 lb", "no more than 99 pieces"): inferred, so they need confirming. */
function inferParams(acs: AC[], known: Param[]): Param[] {
  const out: Param[] = [];
  const has = (n: string) => known.concat(out).some((p) => p.name.toLowerCase() === n.toLowerCase());
  const word = "([A-Za-z][A-Za-z ]{1,30}?)";
  const pats: [RegExp, (m: RegExpMatchArray) => Partial<Param>][] = [
    [new RegExp(`${word}\\s+(?:must be|should be|is|of|between)\\s*(?:between\\s+)?(-?[\\d,.]+)\\s*(?:and|to|-)\\s*(-?[\\d,.]+)\\s*([A-Za-z%]+)?`, "i"), (m) => ({ min: toNum(m[2]), max: toNum(m[3]), unit: m[4] })],
    [new RegExp(`${word}\\s+(?:up to|at most|no more than|not exceed(?:ing)?|maximum of|max(?:imum)?|less than or equal to|<=)\\s*(-?[\\d,.]+)\\s*([A-Za-z%]+)?`, "i"), (m) => ({ max: toNum(m[2]), unit: m[3] })],
    [new RegExp(`${word}\\s+(?:at least|no less than|minimum of|min(?:imum)?|greater than or equal to|>=)\\s*(-?[\\d,.]+)\\s*([A-Za-z%]+)?`, "i"), (m) => ({ min: toNum(m[2]), unit: m[3] })],
  ];
  for (const ac of acs) {
    for (const [re, f] of pats) {
      const m = ac.text.match(re);
      if (!m) continue;
      const nameWords = m[1].trim().split(/\s+/).filter((w) => !/^(the|a|an|total|shipment|its|when|if|and|then|must|should)$/i.test(w)).slice(-2);
      if (!nameWords.length) continue;
      const name = nameWords.map((w, i) => (i ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase())).join("");
      if (has(name)) {
        const p = known.concat(out).find((x) => x.name.toLowerCase() === name.toLowerCase())!;
        const part = Object.fromEntries(Object.entries(f(m)).filter(([k, v]) => v !== undefined && v !== "" && k !== "unit"));
        if ((part.min !== undefined && p.min === undefined) || (part.max !== undefined && p.max === undefined)) {
          Object.assign(p, part);
          p.inferred = true;
          p.notes = `${p.notes ? p.notes + "; " : ""}limits inferred from ${ac.id}`;
        }
        continue;
      }
      const part = f(m);
      const unit = part.unit && /^(lb|lbs|kg|g|in|cm|m|usd|\$|%|pieces|pcs|days|hours|minutes|seconds|characters|chars)$/i.test(part.unit) ? part.unit : undefined;
      out.push({ name, label: m[1].trim(), type: Number.isInteger(part.min ?? 0) && Number.isInteger(part.max ?? 0) ? "integer" : "number", required: true, min: part.min, max: part.max, unit, inferred: true, notes: `inferred from ${ac.id}` });
    }
  }
  return out;
}

// ---------------- the rest of the model ----------------
function rulesFrom(all: Section[]): { id: string; text: string; source?: string }[] {
  const out: { id: string; text: string; source?: string }[] = [];
  for (const s of sec(all, /business rules?|rules?$|constraints|policy|validations?/i)) {
    for (const it of splitItems(s.body)) {
      const m = it.match(/^\s*(?:[-*+]|\d+[.)])?\s*(BR[-\s]?\d+[a-z]?)\s*[:.)-]\s*/i);
      out.push({ id: m ? m[1].toUpperCase().replace(/\s/, "-").replace(/^BR(\d)/, "BR-$1") : `BR-${out.length + 1}`, text: it.replace(/^\s*(?:[-*+]|\d+[.)])?\s*(BR[-\s]?\d+[a-z]?\s*[:.)-]\s*)?/i, "").replace(/\s+/g, " ").trim(), source: s.heading });
    }
  }
  return out;
}

function decisionRulesFrom(all: Section[]): { id: string; when: Record<string, unknown>; then: string; source?: string }[] {
  const out: { id: string; when: Record<string, unknown>; then: string; source?: string }[] = [];
  for (const s of sec(all, /decision table|decision rules|rule table|combinations/i)) {
    const rows = tableRows(s.body);
    for (const r of rows) {
      const keys = Object.keys(r);
      const outKey = keys.find((k) => /^(then|outcome|result|expected|action)/.test(k));
      if (!outKey) continue;
      const when: Record<string, unknown> = {};
      for (const k of keys) if (k !== outKey && !/^(id|rule|#)$/.test(k) && r[k] !== "" && r[k] !== "-") when[k] = /^(y|yes|true)$/i.test(r[k]) ? true : /^(n|no|false)$/i.test(r[k]) ? false : r[k];
      out.push({ id: r["id"] || r["rule"] || `DR-${out.length + 1}`, when, then: r[outKey], source: s.heading });
    }
  }
  return out;
}

function statesFrom(all: Section[]): Basis["states"] | undefined {
  const transitions: { from: string; event: string; to: string }[] = [];
  for (const s of sec(all, /states?|status|lifecycle|transitions?/i)) {
    for (const r of tableRows(s.body)) { const from = pick(r, "from"), to = pick(r, "to"), ev = pick(r, "event", "trigger", "action"); if (from && to) transitions.push({ from, event: ev || "next", to }); }
    for (const l of s.body) { const m = l.match(/^\s*[-*]?\s*([A-Za-z][\w ]*?)\s*-+>\s*(?:\[?([^\]>]+?)\]?\s*-+>\s*)?([A-Za-z][\w ]*)\s*$/); if (m) transitions.push({ from: m[1].trim(), event: (m[2] ?? "next").trim(), to: m[3].trim() }); }
  }
  return transitions.length ? { initial: transitions[0].from, transitions } : undefined;
}

function interfacesFrom(text: string, all: Section[]): NonNullable<Basis["interfaces"]> {
  const out: NonNullable<Basis["interfaces"]> = [];
  const seen = new Set<string>();
  for (const m of text.matchAll(/\b(GET|POST|PUT|PATCH|DELETE)\s+(\/[A-Za-z0-9_\-/{}.:]+)/g)) {
    const k = `${m[1]} ${m[2]}`;
    if (seen.has(k)) continue; seen.add(k);
    const readLike = /(quote|price|pricing|search|calculat|validat|query|lookup|rate|estimate|check)/i.test(m[2]);
    out.push({ kind: "endpoint", name: k, method: m[1], path: m[2], auth: true, createsData: (m[1] === "POST" && !readLike) || m[1] === "PUT" });
  }
  for (const s of sec(all, /screens?|pages?|ui$/i)) for (const it of splitItems(s.body)) { const n = it.replace(/^\s*[-*+]\s*/, "").split(/[:—-]/)[0].trim(); if (n && !seen.has(n)) { seen.add(n); out.push({ kind: "screen", name: n }); } }
  for (const m of text.matchAll(/\b(?:the\s+)?([A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+){0,3})\s+(?:screen|page|popup|dialog|modal)\b/g)) { const n = `${m[1]} ${/popup|dialog|modal/.test(m[0]) ? "popup" : "screen"}`; if (!seen.has(m[1]) && !seen.has(n)) { seen.add(m[1]); out.push({ kind: "screen", name: m[1] }); } }
  return out;
}

function risksFrom(all: Section[], acs: AC[], cfg: Config): NonNullable<Basis["risks"]> {
  const out: NonNullable<Basis["risks"]> = [];
  for (const s of sec(all, /risks?/i)) for (const it of splitItems(s.body)) {
    const t = it.replace(/^\s*[-*+]\s*/, "").trim();
    const l = /\b(high)\b/i.test(t) ? 3 : /\blow\b/i.test(t) ? 1 : 2;
    out.push({ id: `R-${out.length + 1}`, area: t.split(/[:—-]/)[0].trim().slice(0, 60), likelihood: l, impact: l, note: t });
  }
  const areas: { re: RegExp; area: string; l: number; i: number }[] = (cfg.risk?.keywordAreas ?? []).map((x: any) => ({ re: new RegExp(x.pattern, "i"), area: x.area, l: x.likelihood, i: x.impact }));
  for (const a of areas) {
    const hit = acs.filter((ac) => a.re.test(ac.text)).map((ac) => ac.id);
    if (hit.length && !out.some((r) => r.area === a.area)) out.push({ id: `R-${out.length + 1}`, area: a.area, likelihood: a.l, impact: a.i, note: "keyword rule", acIds: hit });
  }
  return out;
}

// ---------------- clarifications (multiple choice, AI-DLC questions format) ----------------
const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, "") + "…" : s);
function clarify(b: Basis, fullText: string): Clar[] {
  const q: Clar[] = [];
  const add = (c: Omit<Clar, "id" | "status">) => { if (q.length < 12) q.push({ id: `Q-${q.length + 1}`, status: "open", ...c }); };
  for (const ac of b.acceptanceCriteria) {
    if (ac.kind === "gwt" && !(ac.then ?? []).length) add({ kind: "missing-outcome", about: ac.id, context: `The criterion "${cut(ac.text, 140)}" (${ac.id}) has no Then step, so there is nothing to assert.`, question: `What must be true after this criterion (${ac.id}) runs?`, options: ["A visible confirmation on the screen", "A saved record or response body with specific values", "No change: the action is refused", "Not testable as written; rewrite with the product owner"] });
    for (const [re, what] of VAGUE) {
      const m = ac.text.match(re);
      if (!m) continue;
      add({ kind: "vague-term", about: ac.id, context: `The criterion "${cut(ac.text, 140)}" (${ac.id}) says "${m[0]}", which a test cannot check as written (${what}).`, question: `How should a test decide pass or fail for "${m[0]}" in ${ac.id}?`, options: what === "speed" ? ["A response-time limit (for example 95% of calls under 2 seconds)", "Same as the current system", "Not part of automated testing for this story"] : what === "open list" ? ["The listed items are the complete list", "There are more items; I will add them", "Test the listed items only for now"] : ["It means the specific result I will write here", "Same behaviour as the current system (parity)", "Remove the word; the rest of the criterion is enough"] });
      break;
    }
  }
  for (const p of b.parameters.filter((x) => x.inferred)) {
    if (p.max !== undefined) add({ kind: "bound-inclusive", about: p.name, context: `${p.label ?? p.name} has an upper limit of ${p.max}${p.unit ? " " + p.unit : ""} (read from ${(p.notes ?? "").match(/AC-[\w.]+/)?.[0] ?? "the text"}). Boundary tests depend on whether ${p.max} itself is accepted.`, question: `Is a ${p.label ?? p.name} of exactly ${p.max}${p.unit ? " " + p.unit : ""} accepted?`, options: [`Yes, ${p.max} is accepted (limit is inclusive)`, `No, it must be below ${p.max} (limit is exclusive)`, "Not sure; confirm with the product owner"] });
    if (p.min !== undefined) add({ kind: "bound-inclusive-min", about: p.name, context: `${p.label ?? p.name} has a lower limit of ${p.min}${p.unit ? " " + p.unit : ""}.`, question: `Is a ${p.label ?? p.name} of exactly ${p.min}${p.unit ? " " + p.unit : ""} accepted?`, options: [`Yes, ${p.min} is accepted (inclusive)`, `No, it must be above ${p.min} (exclusive)`, "Not sure; confirm with the product owner"] });
  }
  const constrained = b.parameters.some((p) => p.min !== undefined || p.max !== undefined || p.values || p.pattern || p.required);
  if (constrained && !/\b(error|message|status code|\b4\d\d\b|toast|alert|banner|validation)\b/i.test(fullText)) add({ kind: "error-behaviour", context: "The story limits some inputs but never says what happens when an input is outside its limits, so negative tests have no expected result.", question: "When an input is invalid, what should happen?", options: ["An inline validation message next to the field; nothing is saved", "The API returns HTTP 400 with an error code and message", "Both: inline message on screen and HTTP 400 from the API", "The control prevents the value (for example the field is limited); nothing to assert beyond that"] });
  if (!b.acceptanceCriteria.some((a) => a.negative)) add({ kind: "failure-paths", context: "None of the criteria describes a failure path; negative tests would be guesses.", question: "Which failure paths matter for this story? (select all that apply)", options: ["Invalid or out-of-range input", "Missing mandatory field", "User without permission / expired session", "Downstream service unavailable or slow", "Duplicate submission"] });
  if (/\b(existing|valid|registered|known)\s+(?:\w+\s+){0,2}(account|customer|shipper|consignee|user|record|booking|awb)s?\b/i.test(fullText)) add({ kind: "test-data", context: "The criteria refer to records that must already exist.", question: "Where should the tests get that data?", options: ["Created by the test through the API and removed afterwards", "Seeded reference data that already exists in dev/QA", "A shared fixture the suite already has", "Synthetic data generated for each run"] });
  if (b.interfaces?.some((i) => i.kind === "endpoint") && !/\b(role|permission|scope|admin|agent|privilege)\b/i.test(fullText)) add({ kind: "authorisation", context: "The story exposes an API but does not say who may call it.", question: "Who may call the API in this story?", options: ["Any authenticated caller", "Only callers with a specific role or scope (name it)", "Internal services only (machine-to-machine token)"] });
  for (const p of b.parameters.filter((x) => !x.inferred && (x.type === "integer" || x.type === "number") && x.min === undefined && x.max === undefined)) add({ kind: "untyped-limit", about: p.name, context: `${p.label ?? p.name} is numeric but has no limits, so boundary tests cannot be designed.`, question: `What are the allowed values for ${p.label ?? p.name}?`, options: ["Any positive number", "A range I will give here (min and max)", "Same limits as the current system", "No limit; skip boundary tests"] });
  return q;
}

export function questionsMarkdown(b: Basis): string {
  const lines = [`# Test basis questions — ${b.workItem} ${b.title}`, "", "These questions came from reading the story; each one blocks or changes specific test cases. Write the letter after `[Answer]:` (several letters where a question says select all that apply). Answers are applied with `bun .kiro/tools/qz-ta.ts answers`.", ""];
  b.clarifications.forEach((c, i) => {
    lines.push(`## Question ${i + 1} (${c.id}${c.about ? `, ${c.about}` : ""})`, "", c.context ?? "", "", c.question, "");
    c.options.forEach((o, j) => lines.push(`${String.fromCharCode(65 + j)}. ${o}`));
    lines.push("X. Other (please specify)", "", `[Answer]: ${c.answer ?? ""}`.trimEnd(), "");
  });
  return lines.join("\n");
}

export function buildBasis(file: string, a: Args, cfg: Config): Basis {
  const src = readSource(file);
  const { title: t0, preface, sections: all } = sections(src.text);
  const fullText = src.text;
  const keyRe = /\b([A-Z][A-Z0-9]+-\d+)\b/;
  const workItem = str(a, "work-item") || src.key || (t0.match(keyRe)?.[1]) || (fullText.slice(0, 400).match(keyRe)?.[1]) || `WI-${slug(t0 || basename(file)).slice(0, 30)}`;
  const title = (src.title || t0 || basename(file)).replace(keyRe, "").replace(/^[\s:|—-]+/, "").trim() || workItem;

  const storyM = fullText.match(/As an?\s+(.+?),?\s+I\s+(?:want|need|would like)\s+(?:to\s+)?(.+?),?\s+so\s+that\s+(.+?)(?:\.\s|\.$|\n\n|$)/is);
  const story = storyM ? { asA: storyM[1].trim(), iWant: storyM[2].replace(/\s+/g, " ").trim(), soThat: storyM[3].replace(/\s+/g, " ").trim() } : undefined;
  const desc = sec(all, /description|summary|context|background/i).map((s) => s.body.join("\n")).join("\n").trim() || preface.join("\n").trim();

  let acItems: string[] = [];
  if (src.kind === "gherkin") {
    acItems = fullText.split(/\n(?=\s*Scenario(?: Outline)?:)/).slice(1).map((s) => s.trim());
  } else {
    for (const s of sec(all, /acceptance|criteria|\bAC\b|scenarios?/i)) acItems.push(...splitItems(s.body));
    if (!acItems.length) acItems = splitItems(fullText.split("\n").filter((l) => /\b(given|when|then)\b/i.test(l) || /^\s*AC[-\s]?\d/i.test(l)));
  }
  const acs = acItems.map((it, i) => parseAc(it, i + 1)).filter((x) => x.text.length >= 3);
  const ids = new Set<string>();
  for (const ac of acs) { let id = ac.id, k = 2; while (ids.has(id)) id = `${ac.id}.${k++}`; ac.id = id; ids.add(id); }
  if (!acs.length) die("no acceptance criteria found: add an 'Acceptance Criteria' section (Given/When/Then or bullet rules)", 1);

  let params: Param[] = [];
  for (const s of sec(all, /parameters?|fields?|inputs?|data( model)?|attributes|request/i)) params.push(...paramsFromTable(tableRows(s.body)));
  // Gherkin Scenario Outline examples become enumerated parameters.
  if (src.kind === "gherkin") {
    for (const ex of fullText.matchAll(/Examples:\s*\n((?:\s*\|.*\|\s*\n?)+)/g)) {
      for (const r of tableRows(ex[1].split("\n"))) for (const [k, v] of Object.entries(r)) {
        const name = k.replace(/[^A-Za-z0-9_]/g, "_");
        let p = params.find((x) => x.name === name);
        if (!p) { p = { name, label: k, type: "enum", required: true, values: [] }; params.push(p); }
        if (v && !p.values!.includes(v)) p.values!.push(v);
      }
    }
  }
  params = params.concat(inferParams(acs, params));

  const basis: Basis = {
    workItem, title, source: { kind: src.kind, path: file.split(/[\\/]/).slice(-3).join("/"), sha256: sha256(fullText) },
    story: story || desc ? { ...(story ?? {}), ...(desc ? { description: desc.slice(0, 2000) } : {}) } : undefined,
    acceptanceCriteria: acs,
    businessRules: rulesFrom(all),
    parameters: params,
    decisionRules: decisionRulesFrom(all),
    states: statesFrom(all),
    interfaces: interfacesFrom(fullText, all),
    risks: [],
    clarifications: [],
    provenance: { agent: str(a, "agent") || "qz-test-automation-analyst-agent", tool: `qz-ta intake (${PLUGIN})`, sources: [file.split(/[\\/]/).pop()!], generatedAt: nowIso() },
  };
  basis.risks = risksFrom(all, acs, cfg);
  basis.clarifications = clarify(basis, fullText);
  for (const k of ["story", "businessRules", "decisionRules", "states", "interfaces", "risks"] as const) {
    const v: any = (basis as any)[k];
    if (v === undefined || (Array.isArray(v) && !v.length)) delete (basis as any)[k];
  }
  return basis;
}

// ---------------- answers: apply filled [Answer]: tags back to the basis ----------------
export function applyAnswers(b: Basis, questionsText: string): { applied: string[]; open: string[] } {
  const blocks = questionsText.split(/\n(?=## Question \d+)/).slice(1);
  const applied: string[] = [], open: string[] = [];
  for (const blk of blocks) {
    const id = blk.match(/\((Q-\d+)/)?.[1];
    const ans = blk.match(/\[Answer\]:[ \t]*(.*)/)?.[1]?.trim() ?? "";
    const c = b.clarifications.find((x) => x.id === id && blk.includes(x.question)) ?? b.clarifications.find((x) => blk.includes(x.question));
    if (!c) continue;
    if (!ans) { open.push(c.id); continue; }
    c.answer = ans; c.status = "answered";
    const letters = ans.toUpperCase().match(/\b[A-EX]\b/g) ?? [];
    const first = letters[0];
    const p = c.about ? b.parameters.find((x) => x.name === c.about) : undefined;
    if (c.kind === "bound-inclusive" && p) { if (first === "A") { p.maxInclusive = true; delete p.inferred; } else if (first === "B") { p.maxInclusive = false; delete p.inferred; } }
    if (c.kind === "bound-inclusive-min" && p) { if (first === "A") p.minInclusive = true; else if (first === "B") p.minInclusive = false; }
    if (c.kind === "failure-paths") {
      const map: Record<string, string> = { A: "Rejects invalid or out-of-range input", B: "Rejects a missing mandatory field", C: "Refuses a caller without permission or with an expired session", D: "Handles the downstream service being unavailable", E: "Prevents a duplicate submission" };
      for (const L of letters) if (map[L]) b.acceptanceCriteria.push({ id: `AC-N${b.acceptanceCriteria.filter((x) => x.id.startsWith("AC-N")).length + 1}`, text: `${map[L]} (added from answer to ${c.id})`, kind: "rule", negative: true });
    }
    if (c.kind === "vague-term" && c.about) {
      const ac = b.acceptanceCriteria.find((x) => x.id === c.about);
      const word = c.question.match(/for "([^"]+)"/)?.[1];
      if (ac && first === "B" && !/same as the current system/i.test(ac.text)) { ac.text = `${ac.text.replace(/\.$/, "")} (same as the current system)`; if (ac.then?.length) ac.then[ac.then.length - 1] += " (same as the current system)"; }
      if (ac && first === "C" && word) { const re = new RegExp(`\\s*(and\\s+)?(the\\s+\\w+\\s+is\\s+)?${word}\\b`, "i"); ac.text = ac.text.replace(re, ""); if (ac.then) ac.then = ac.then.map((t) => t.replace(re, "")); }
      if (ac && first === "A" && ans.length > 2) ac.text += ` [clarified: ${ans.replace(/^A[.:)]?\s*/i, "")}]`;
    }
    if (c.kind === "error-behaviour") {
      const exp = { A: "inline validation message; nothing saved", B: "HTTP 400 with error code and message", C: "inline message on screen and HTTP 400 from the API", D: "control prevents the value" }[first as "A"];
      if (exp) b.businessRules = [...(b.businessRules ?? []), { id: `BR-ERR`, text: `Invalid input results in: ${exp}`, source: c.id }];
    }
    applied.push(c.id);
  }
  return { applied, open };
}

export async function intakeCmd(a: Args, cfg: Config, outDir: string): Promise<number> {
  const file = a._[1];
  if (!file || !existsSync(file)) die("usage: qz-ta.ts intake <story.md|issue.json|story.feature|story.txt> [--work-item KEY]");
  const b = buildBasis(file, a, cfg);
  // Re-running intake keeps answers already given (matched by question text), so the loop is safe to repeat.
  const prevQ = str(a, "questions") || join(outDir, "test-basis-questions.md");
  if (existsSync(prevQ)) { const r = applyAnswers(b, readFileSync(prevQ, "utf-8")); if (r.applied.length) console.log(`kept ${r.applied.length} earlier answer(s)`); }
  const out = writeJson(join(outDir, "test-basis.json"), b);
  const qf = writeText(prevQ, questionsMarkdown(b));
  const inferred = b.parameters.filter((p) => p.inferred).length;
  console.log(`test basis: ${b.workItem} "${b.title}" — ${b.acceptanceCriteria.length} criteria (${b.acceptanceCriteria.filter((x) => x.negative).length} negative), ${b.parameters.length} parameters (${inferred} inferred), ${(b.businessRules ?? []).length} rules, ${(b.decisionRules ?? []).length} decision rows, ${(b.interfaces ?? []).length} interfaces, ${(b.risks ?? []).length} risks`);
  const openN = b.clarifications.filter((c) => c.status === "open").length;
  console.log(`questions: ${openN} open of ${b.clarifications.length} → ${qf}`);
  console.log(`wrote ${out}`);
  return 0;
}

export async function answersCmd(a: Args): Promise<number> {
  const bf = a._[1], qf = a._[2];
  if (!bf || !qf || !existsSync(bf) || !existsSync(qf)) die("usage: qz-ta.ts answers <test-basis.json> <test-basis-questions.md>");
  const b = readJson<Basis>(bf);
  const r = applyAnswers(b, readFileSync(qf, "utf-8"));
  writeJson(bf, b);
  console.log(`applied ${r.applied.length} answer(s)${r.applied.length ? ": " + r.applied.join(", ") : ""}; still open: ${r.open.length ? r.open.join(", ") : "none"}`);
  return r.open.length ? 3 : 0;
}
