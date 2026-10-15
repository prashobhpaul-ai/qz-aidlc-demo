// qz-ta-export.ts — hand the case set to people and tools in the formats they already use:
//   test-cases.xlsx      workbook (cases, steps, traceability, suites, open questions); columns set by the profile
//   xray-import.csv      one row per step, for the Xray Test Case Importer (column mapping chosen in the importer)
//   <work-item>.feature  Gherkin: Scenario per case, Scenario Outline + Examples for data-driven cases
//   test-cases.md        the review document shown at the approval gate
// Nothing is uploaded: files are written locally for a person to review and import.

import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Basis } from "./qz-ta-intake.ts";
import { xlsx, type Sheet } from "./qz-ta-xlsx.ts";
import { type Args, type CaseSet, type Config, type TestCase, csvRow, die, mdTable, readJson, str, tryJson, writeText } from "./qz-ta-lib.ts";

const DEFAULT_COLUMNS = ["id", "title", "objective", "type", "technique", "level", "priority", "risk", "preconditions", "steps", "expected", "data", "trace", "tags", "xrayKey", "automation", "status", "quality"];
const LABEL: Record<string, string> = { id: "Case ID", title: "Title", objective: "Objective", type: "Type", technique: "Technique", level: "Level", priority: "Priority", risk: "Risk (0-9)", preconditions: "Preconditions", steps: "Steps", expected: "Expected results", data: "Test data", trace: "Traceability", tags: "Tags", xrayKey: "Xray key", automation: "Automation score", status: "Status", quality: "Quality score", duplicates: "Possible duplicates", bindings: "Bound to automation code" };

function fmtData(c: TestCase): string {
  const v = c.data.values ?? {};
  return Object.entries(v).map(([k, x]) => `${k}: ${Array.isArray(x) ? x.map((y) => (typeof y === "object" ? JSON.stringify(y) : String(y))).join(" | ") : typeof x === "object" ? JSON.stringify(x) : String(x)}`).join("\n").slice(0, 3000);
}
function cellFor(c: TestCase, col: string): string | number {
  switch (col) {
    case "risk": return c.risk.score;
    case "preconditions": return c.preconditions.map((p) => `• ${p}`).join("\n");
    case "steps": return c.steps.map((s) => `${s.n}. ${s.action}${s.data ? ` [${s.data}]` : ""}`).join("\n");
    case "expected": return c.steps.map((s) => `${s.n}. ${s.expected}`).join("\n");
    case "data": return fmtData(c);
    case "trace": return [...c.trace.acIds, ...c.trace.ruleIds, ...c.trace.parameters.map((p) => `param:${p}`)].join(", ");
    case "tags": return c.tags.join(" ");
    case "automation": return c.automation.score;
    case "quality": return c.quality?.score ?? "";
    case "duplicates": return (c.duplicates ?? []).map((d) => `${d.ref} (${d.similarity})`).join(", ");
    case "bindings": return c.steps.filter((s) => s.binding).map((s) => `${s.n}: ${s.binding!.symbol}`).join("\n");
    default: return String((c as any)[col] ?? "");
  }
}

export function workbook(set: CaseSet, basis: Basis | null, suites: any | null, cfg: Config): Uint8Array {
  const cols: string[] = cfg.export?.xlsx?.columns ?? DEFAULT_COLUMNS;
  const labels: Record<string, string> = { ...LABEL, ...(cfg.export?.xlsx?.labels ?? {}) };
  const sheets: Sheet[] = [
    { name: "Test Cases", header: cols.map((c) => labels[c] ?? c), rows: set.cases.map((c) => cols.map((col) => cellFor(c, col))) },
    { name: "Test Steps", header: ["Case ID", "Step", "Action", "Data", "Expected result", "Bound to", "Binding confidence"], rows: set.cases.flatMap((c) => c.steps.map((s) => [c.id, s.n, s.action, s.data ?? "", s.expected, s.binding ? `${s.binding.symbol} (${s.binding.file ?? ""})` : "", s.binding?.confidence ?? ""])) },
  ];
  if (basis) {
    sheets.push({ name: "Traceability", header: ["Criterion", "Text", "Negative", "Cases", "Levels"], rows: basis.acceptanceCriteria.map((ac) => { const cs = set.cases.filter((c) => c.trace.acIds.includes(ac.id)); return [ac.id, ac.text, ac.negative ? "yes" : "", cs.map((c) => c.id).join(", "), [...new Set(cs.map((c) => c.level))].join(", ")]; }) });
    const open = basis.clarifications.filter((q) => q.status !== "answered");
    sheets.push({ name: "Questions", header: ["ID", "About", "Question", "Options", "Status", "Answer"], rows: basis.clarifications.map((q) => [q.id, q.about ?? "", q.question, q.options.map((o, i) => `${String.fromCharCode(65 + i)}. ${o}`).join("\n"), q.status, q.answer ?? ""]) });
    if (!open.length) sheets[sheets.length - 1].name = "Questions (all answered)";
  }
  if (suites?.suites?.length) sheets.push({ name: "Suites", header: ["Suite", "Kind", "Members", "Estimated minutes", "Command"], rows: suites.suites.map((s: any) => [s.name, s.kind, s.members.length, s.estimatedMinutes, s.command]) });
  return xlsx(sheets, { headerFill: cfg.report?.brand?.primary ?? "1F4E79", headerFont: "FFFFFF", title: `${set.workItem} test cases` });
}

export function xrayCsv(set: CaseSet, cfg: Config): string {
  const head = cfg.export?.xrayCsv?.columns ?? ["TCID", "Test Type", "Summary", "Description", "Priority", "Labels", "Requirement", "Action", "Data", "Expected Result"];
  const pmap: Record<string, string> = cfg.export?.xrayCsv?.priorityMap ?? { P1: "Highest", P2: "High", P3: "Medium", P4: "Low" };
  const rows = [csvRow(head)];
  set.cases.forEach((c, i) => c.steps.forEach((s, k) => {
    const first = k === 0;
    const val: Record<string, string> = {
      TCID: String(i + 1), "Test Type": first ? "Manual" : "", Summary: first ? c.title : "", Description: first ? `${c.objective}\n\nPreconditions:\n${c.preconditions.map((p) => `- ${p}`).join("\n")}\n\nCase: ${c.id} · technique ${c.technique} · level ${c.level}` : "",
      Priority: first ? pmap[c.priority] ?? c.priority : "", Labels: first ? c.tags.map((t) => t.replace(/^@/, "")).concat([c.technique]).join(" ") : "", Requirement: first ? set.workItem : "",
      Action: s.action, Data: s.data ?? (first ? fmtData(c).split("\n")[0] ?? "" : ""), "Expected Result": s.expected,
    };
    rows.push(csvRow(head.map((h: string) => val[h] ?? "")));
  }));
  return rows.join("\n") + "\n";
}

export function gherkin(set: CaseSet, basis: Basis | null): string {
  const L: string[] = [`@${set.workItem}`, `Feature: ${basis?.title ?? set.workItem}`];
  if (basis?.story?.asA) L.push(`  As ${basis.story.asA}`, `  I want ${basis.story.iWant}`, `  So that ${basis.story.soThat}`);
  L.push("");
  for (const c of set.cases) {
    const v = c.data.values ?? {};
    const listKey = Object.keys(v).find((k) => Array.isArray(v[k]) && (v[k] as unknown[]).length > 0 && k !== "checks");
    const tags = [...c.tags, `@${c.id}`, ...(c.xrayKey !== "PENDING" ? [`@${c.xrayKey}`] : [])].join(" ");
    L.push(`  ${tags}`, `  ${listKey ? "Scenario Outline" : "Scenario"}: ${c.title.replace(/\n/g, " ")}`);
    c.preconditions.forEach((p, i) => L.push(`    ${i === 0 ? "Given" : "And"} ${p.replace(/^\w/, (x) => x.toLowerCase())}`));
    c.steps.forEach((s, i) => {
      const act = listKey ? s.action.replace("{{each}}", `<${listKey}>`) : s.action;
      L.push(`    ${i === 0 ? "When" : "And"} ${act.replace(/^\w/, (x) => x.toLowerCase())}`);
      if (s.expected) L.push(`    Then ${s.expected.replace(/^\w/, (x) => x.toLowerCase())}`);
    });
    if (listKey) {
      const vals = v[listKey] as unknown[];
      L.push("", "    Examples:", `      | ${listKey} |`, ...vals.slice(0, 40).map((x) => `      | ${typeof x === "object" ? (x as any).value === null ? "null" : String((x as any).value ?? JSON.stringify(x)) : String(x)} |`));
    }
    L.push("");
  }
  return L.join("\n");
}

export function reviewMd(set: CaseSet, basis: Basis | null): string {
  const by = (k: (c: TestCase) => string) => Object.entries(set.cases.reduce((m: Record<string, number>, c) => ((m[k(c)] = (m[k(c)] ?? 0) + 1), m), {})).map(([a, n]) => `${a} ${n}`).join(", ");
  const L = [`# Test cases for review — ${set.workItem}${basis ? ` ${basis.title}` : ""}`, "",
    `${set.cases.length} cases · ${by((c) => c.priority)} · levels ${by((c) => c.level)} · automation candidates ${set.cases.filter((c) => c.automation.candidate).length}`, "",
    "Approve, edit or reject each case. Approval of this set is what allows scripts to be written.", "",
    mdTable(["Case", "Priority", "Level", "Technique", "Title", "Traces", "Auto", "Quality"], set.cases.map((c) => [c.id, c.priority, c.level, c.technique, c.title.slice(0, 90), [...c.trace.acIds, ...c.trace.ruleIds].join(" ") || c.trace.parameters.join(" "), c.automation.score, c.quality?.score ?? ""])), ""];
  for (const c of set.cases) {
    L.push(`## ${c.id} — ${c.title}`, "", `${c.objective}`, "", `Priority ${c.priority} (risk ${c.risk.score}${c.risk.reasons.length ? `: ${c.risk.reasons.join("; ")}` : ""}) · ${c.type} / ${c.technique} · level ${c.level} · tags ${c.tags.join(" ")}${c.duplicates?.length ? ` · **possible duplicate of ${c.duplicates.map((d) => d.ref).join(", ")}**` : ""}`, "");
    if (c.preconditions.length) L.push("Preconditions:", ...c.preconditions.map((p) => `- ${p}`), "");
    L.push(mdTable(["#", "Action", "Data", "Expected", "Automation code"], c.steps.map((s) => [s.n, s.action, s.data ?? "", s.expected, s.binding ? `${s.binding.symbol} (${Math.round(s.binding.confidence * 100)}%)` : ""])), "");
    const d = fmtData(c); if (d) L.push("Data:", "```", d, "```", "");
    if (c.cleanup?.length) L.push(`Cleanup: ${c.cleanup.join("; ")}`, "");
    if (c.quality?.findings.length) L.push(`Quality ${c.quality.score}: ${c.quality.findings.join("; ")}`, "");
  }
  return L.join("\n");
}

export async function exportCmd(a: Args, cfg: Config, outDir: string): Promise<number> {
  const setFile = a._[1] ?? join(outDir, "test-cases.json");
  if (!existsSync(setFile)) die(`test cases not found: ${setFile}`);
  const set = readJson<CaseSet>(setFile);
  const basis = tryJson<Basis>(str(a, "basis") || join(outDir, "test-basis.json"));
  const suites = tryJson(join(outDir, "test-suites.json"));
  const formats = (str(a, "format") || cfg.export?.formats?.join(",") || "xlsx,xray-csv,gherkin,md").split(",").map((x) => x.trim());
  const written: string[] = [];
  if (formats.includes("xlsx")) { const f = join(outDir, "test-cases.xlsx"); writeFileSync(f, workbook(set, basis, suites, cfg)); written.push(f); }
  if (formats.includes("xray-csv")) written.push(writeText(join(outDir, "xray-import.csv"), xrayCsv(set, cfg)));
  if (formats.includes("gherkin")) written.push(writeText(join(outDir, `${set.workItem}.feature`), gherkin(set, basis)));
  if (formats.includes("md")) written.push(writeText(join(outDir, "test-cases.md"), reviewMd(set, basis)));
  console.log(`exported ${set.cases.length} case(s):`);
  for (const w of written) console.log(`  ${w}`);
  return 0;
}
