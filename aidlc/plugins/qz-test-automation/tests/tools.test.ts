// Behaviour of the deterministic commands, end to end on synthetic fixtures (no network, no model).
import { beforeAll, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { allPairs, boundaryValues } from "../tools/qz-ta-design.ts";
import { awb, awbValid } from "../tools/qz-ta-data.ts";
import { lintSpec } from "../tools/qz-ta-scaffold.ts";
import { classify, signature } from "../tools/qz-ta-results.ts";

const ROOT = join(import.meta.dir, "..");
const CLI = join(ROOT, "tools", "qz-ta.ts");
const FX = join(import.meta.dir, "..", "test-fixtures");
const OUT = mkdtempSync(join(tmpdir(), "qz-ta-"));
// Hermetic: the plugin's own defaults, no team profile, even when run inside an installed workspace.
const ENV = { ...process.env, QZ_TA_CONFIG: join(ROOT, "config", "qz-test-automation.json"), QZ_TA_PROFILE: "none" };
const run = (...args: string[]) => spawnSync(process.execPath, [CLI, ...args, "--out-dir", OUT], { encoding: "utf-8", cwd: join(FX, "mini-suite"), env: ENV });
const j = (f: string) => JSON.parse(readFileSync(join(OUT, f), "utf-8"));

describe("units", () => {
  test("boundary values respect inclusive and exclusive limits", () => {
    expect(boundaryValues({ name: "w", type: "integer", required: true, min: 1, max: 99 } as any)).toEqual({ valid: [1, 2, 98, 99], invalid: [0, 100] });
    expect(boundaryValues({ name: "w", type: "integer", required: true, min: 1, max: 99, maxInclusive: false } as any)).toEqual({ valid: [1, 2, 97, 98], invalid: [0, 99] });
  });
  test("all-pairs covers every pair with fewer rows than the full product", () => {
    const ps = [{ name: "a", values: [1, 2, 3] }, { name: "b", values: ["x", "y", "z"] }, { name: "c", values: [true, false] }, { name: "d", values: ["p", "q"] }];
    const rows = allPairs(ps);
    expect(rows.length).toBeLessThan(3 * 3 * 2 * 2);
    for (let i = 0; i < ps.length; i++) for (let k = i + 1; k < ps.length; k++) for (const vi of ps[i].values) for (const vk of ps[k].values) expect(rows.some((r) => r[ps[i].name] === vi && r[ps[k].name] === vk)).toBe(true);
  });
  test("air waybill numbers carry a valid mod-7 check digit", () => {
    let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 50; i++) expect(awbValid(awb("999", r))).toBe(true);
    expect(awbValid("999-12345670")).toBe(false);
  });
  test("failure classification and stable signatures", () => {
    expect(classify("connect ECONNREFUSED 10.0.0.1:443", {})).toBe("environment");
    expect(classify("waiting for locator('#x')", {})).toBe("locator");
    expect(classify("Expected: 400\nReceived: 200", {})).toBe("assertion");
    expect(signature("assertion", "Expected: 400 Received: 200 at /a/b.ts:11")).toBe(signature("assertion", "Expected: 401 Received: 201 at /c/d.ts:99"));
  });
  test("spec lint catches focus, missing key, fixed wait, pending key and secrets", () => {
    const src = `test.only('no key here', async () => { await page.waitForTimeout(500); });\ntest('KEY-PENDING | x @smoke', async () => {});\nconst t = 'Bearer eyJhbGciOiJIUzI1NiJ9abcdef';`;
    const rules = lintSpec("a.spec.ts", src, { xray: { keyPattern: "[A-Z]+-\\d+" } }).map((f) => f.rule);
    for (const r of ["focus", "key-in-title", "hard-wait", "pending-key", "secret"]) expect(rules).toContain(r);
  });
});

describe("pipeline on a synthetic story and suite", () => {
  beforeAll(() => { writeFileSync(join(OUT, ".keep"), ""); });

  test("intake parses criteria, parameters, decisions, states, interfaces and asks questions", () => {
    const r = run("intake", join(FX, "story-basic.md"));
    expect(r.status).toBe(0);
    const b = j("test-basis.json");
    expect(b.workItem).toBe("DEMO-100");
    expect(b.acceptanceCriteria.length).toBe(4);
    expect(b.acceptanceCriteria.find((a: any) => a.id === "AC-3").negative).toBe(true);
    expect(b.parameters.find((p: any) => p.name === "weight")).toMatchObject({ min: 1, max: 500, inferred: true });
    expect(b.decisionRules.length).toBe(2);
    expect(b.states.transitions.length).toBe(2);
    expect(b.interfaces.some((i: any) => i.kind === "endpoint")).toBe(true);
    expect(b.clarifications.some((c: any) => c.kind === "bound-inclusive")).toBe(true);
    const q = readFileSync(join(OUT, "test-basis-questions.md"), "utf-8");
    expect(q).toContain("X. Other (please specify)");
    expect(q).toContain("[Answer]:");
  });

  test("design refuses to run with open questions, then answers are applied and kept on re-intake", () => {
    expect(run("design").status).toBe(3);
    const qf = join(OUT, "test-basis-questions.md");
    writeFileSync(qf, readFileSync(qf, "utf-8").replace(/\[Answer\]:[ \t]*$/gm, "[Answer]: A"));
    expect(run("answers", join(OUT, "test-basis.json"), qf).status).toBe(0);
    expect(run("intake", join(FX, "story-basic.md")).stdout).toContain("kept");
    expect(j("test-basis.json").clarifications.every((c: any) => c.status === "answered")).toBe(true);
  });

  test("design applies the techniques and the result is a valid contract", () => {
    expect(run("design").status).toBe(0);
    const cs = j("test-cases.json").cases;
    const tech = new Set(cs.map((c: any) => c.technique));
    for (const t of ["boundary-value-analysis", "equivalence-partitioning", "decision-table", "all-pairs", "state-transition", "authorisation-matrix", "use-case-flow"]) expect(tech.has(t)).toBe(true);
    expect(run("validate", join(OUT, "test-cases.json")).status).toBe(0);
    expect(run("validate", join(OUT, "test-basis.json")).status).toBe(0);
  });

  test("scan builds an inventory, a step library and a health score", () => {
    expect(run("scan", ".").status).toBe(0);
    const inv = j("suite-inventory.json");
    expect(inv.totals.tests).toBe(3);
    expect(inv.totals.focused).toBe(1);
    const lib = j("step-library.json").entries.map((e: any) => e.symbol);
    for (const s of ["rateQuotePage", "getRateQuote", "retrievePricing"]) expect(lib).toContain(s);
  });

  test("enrich binds steps to existing code and quality/dedupe/coverage report", () => {
    expect(run("enrich").status).toBe(0);
    const cs = j("test-cases.json").cases;
    const symbols = cs.flatMap((c: any) => c.steps.filter((s: any) => s.binding).map((s: any) => s.binding.symbol));
    expect(symbols.some((s: string) => /retrievePricing|rateQuotePage/.test(s))).toBe(true);
    expect(cs.every((c: any) => c.steps.every((s: any) => s.expected && s.expected.length > 3))).toBe(true);
    expect(run("quality").status).toBe(0);
    expect(j("test-cases.json").cases.every((c: any) => typeof c.quality.score === "number")).toBe(true);
    expect(run("dedupe").status).toBe(0);
    const cov = run("coverage", "--min", "100");
    expect(cov.status).toBe(0);
    expect(readFileSync(join(OUT, "coverage.md"), "utf-8")).toContain("Acceptance criteria covered: 4/4");
  });

  test("quality flags a weak hand-written case", () => {
    const set = j("test-cases.json");
    set.cases.push({ ...set.cases[0], id: "TC-DEMO-100-999", title: "Check it works", technique: "agent:manual", trace: { acIds: [], ruleIds: [], parameters: [] }, steps: [{ n: 1, action: "Do the thing and click save and check", expected: "" }, { n: 2, action: "Verify", expected: "works properly" }], preconditions: [] });
    writeFileSync(join(OUT, "weak.json"), JSON.stringify(set));
    run("quality", join(OUT, "weak.json"));
    const weak = JSON.parse(readFileSync(join(OUT, "weak.json"), "utf-8")).cases.find((c: any) => c.id === "TC-DEMO-100-999");
    expect(weak.quality.score).toBeLessThan(60);
  });

  test("data, export (xlsx, Xray CSV, Gherkin, review doc) and metrics", () => {
    expect(run("data").status).toBe(0);
    expect(existsSync(join(OUT, "test-data", "DEMO-100.json"))).toBe(true);
    expect(run("export").status).toBe(0);
    const x = readFileSync(join(OUT, "test-cases.xlsx"));
    expect(x.subarray(0, 2).toString()).toBe("PK");
    const text = x.toString("latin1");
    for (const part of ["xl/workbook.xml", "xl/worksheets/sheet1.xml", "[Content_Types].xml"]) expect(text).toContain(part);
    expect(readFileSync(join(OUT, "xray-import.csv"), "utf-8").split("\n")[0]).toContain("Expected Result");
    expect(readFileSync(join(OUT, "DEMO-100.feature"), "utf-8")).toContain("Scenario Outline:");
    expect(readFileSync(join(OUT, "test-cases.md"), "utf-8")).toContain("# Test cases for review");
    expect(run("metrics").status).toBe(0);
    expect(readFileSync(join(OUT, "dashboard.html"), "utf-8")).toContain("<!doctype html>");
  });

  test("suites need approval, then assemble with commands; scaffold writes lint-clean skeletons apart from pending keys", () => {
    expect(run("suite").status).toBe(3);
    expect(run("mark", "P1,P2,P3", "approved", "--by", "test").status).toBe(0);
    expect(run("suite").status).toBe(0);
    const s = j("test-suites.json");
    expect(s.suites.map((x: any) => x.kind)).toEqual(expect.arrayContaining(["smoke", "regression", "risk"]));
    expect(run("validate", join(OUT, "test-suites.json")).status).toBe(0);
    expect(run("scaffold").status).toBe(0);
    const plan = j("test-plan.json");
    expect(plan.specFiles.length).toBeGreaterThan(0);
    const lint = run("spec-lint", join(OUT, "scaffold"));
    const findings = j("spec-lint.json").findings.filter((f: any) => f.severity === "error");
    expect(findings.length).toBeGreaterThan(0);
    expect(findings.every((f: any) => f.rule === "pending-key")).toBe(true);
    expect(lint.status).toBe(1);
  });

  test("results are honest and heal proposes, never applies; product failures become defect drafts", () => {
    expect(run("results", join(FX, "pw-report.json")).status).toBe(0);
    const ins = j("run-insights.json");
    expect(ins.summary).toMatchObject({ total: 5, passed: 1, failed: 3, flaky: 1, skipped: 0 });
    expect(run("validate", join(OUT, "run-insights.json")).status).toBe(0);
    const xr = j("xray-execution.json");
    expect(xr.tests.find((t: any) => t.testKey === "DEMO-202").status).toBe("PASSED");
    expect(run("heal", "--repo", ".", "--elements", join(FX, "elements.json")).status).toBe(0);
    const h1 = j("heal/HEAL-001.heal-proposal.json");
    expect(h1.status).toBe("proposed");
    expect(h1.change.patch).toContain("getByTestId('quote-total')");
    expect(run("validate", join(OUT, "heal/HEAL-001.heal-proposal.json"), "--schema", "heal-proposal").status).toBe(0);
    expect(readFileSync(join(OUT, "heal", "defect-drafts.md"), "utf-8")).toContain("DEMO-102");
    expect(readFileSync(join(FX, "mini-suite", "src", "pages", "rateQuotePage.ts"), "utf-8")).toContain("nth-child(2)"); // nothing applied
  });

  test("change impact maps changed files to tests", () => {
    writeFileSync(join(OUT, "changed.txt"), "app/src/main/java/pricing/PricingController.java\n");
    expect(run("impact", "--changed", join(OUT, "changed.txt")).status).toBe(0);
    expect(j("impact.json").impacted.length).toBeGreaterThan(0);
  });

  test("vague stories produce questions instead of guesses", () => {
    const o2 = mkdtempSync(join(tmpdir(), "qz-ta-v-"));
    const r = spawnSync(process.execPath, [CLI, "intake", join(FX, "story-vague.md"), "--out-dir", o2], { encoding: "utf-8", env: ENV });
    expect(r.status).toBe(0);
    const kinds = JSON.parse(readFileSync(join(o2, "test-basis.json"), "utf-8")).clarifications.map((c: any) => c.kind);
    expect(kinds).toContain("vague-term");
    expect(kinds).toContain("failure-paths");
    expect(kinds).toContain("test-data");
  });
});
