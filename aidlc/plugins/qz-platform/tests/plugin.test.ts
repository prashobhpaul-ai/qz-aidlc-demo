// Conformance: the plugin follows the AI-DLC plugin contract and every piece it references exists.
import { describe, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..");
const CORE = process.env.AIDLC_CORE_STAGES ?? join(ROOT, "..", "..", "..", ".kiro", "aidlc-common", "stages");
const walk = (d: string, out: string[] = []): string[] => { for (const n of readdirSync(d)) { const p = join(d, n); statSync(p).isDirectory() ? walk(p, out) : out.push(p); } return out; };
const fm = (f: string) => readFileSync(f, "utf-8").match(/^---\n([\s\S]*?)\n---\n/)?.[1] ?? "";

describe("manifest", () => {
  const m = JSON.parse(readFileSync(join(ROOT, ".aidlc-plugin", "plugin.json"), "utf-8"));
  const k = JSON.parse(readFileSync(join(ROOT, ".kiro-plugin", "plugin.json"), "utf-8"));
  test("logical and host names agree; depends on core only", () => {
    expect(m.name).toBe("qz-platform"); expect(k.name).toBe("aidlc-qz-platform"); expect(k.version).toBe(m.version); expect(m.dependencies).toEqual(["core"]);
  });
  test("every contributed and extra path exists", () => {
    for (const rel of Object.values(m.aidlc.contributes) as string[]) expect(existsSync(join(ROOT, rel))).toBe(true);
    for (const v of Object.values(m.aidlc.extras) as (string | string[])[]) for (const rel of Array.isArray(v) ? v : [v]) expect(existsSync(join(ROOT, rel))).toBe(true);
  });
});

describe("stage", () => {
  const f = join(ROOT, "stages", "construction", "qz-platform-compliance-gate.md");
  const h = fm(f);
  test("slug carries the plugin prefix and declares plugin identity", () => { expect(h).toContain("slug: qz-platform-compliance-gate"); expect(h).toContain("plugin: qz-platform"); });
  test("sensors it lists exist in sensors/ (or are core)", () => {
    const ids = [...h.matchAll(/^  - ([a-z0-9-]+)$/gm)].map((x) => x[1]);
    const shipped = readdirSync(join(ROOT, "sensors")).map((n) => n.replace(/^aidlc-/, "").replace(/\.md$/, ""));
    for (const s of ["qz-platform-contracts", "qz-platform-compliance"]) { expect(ids).toContain(s); expect(shipped).toContain(s); }
  });
  test("requires build-and-test and leads with the devsecops agent", () => { expect(h).toMatch(/requires_stage:\n  - build-and-test/); expect(h).toContain("lead_agent: aidlc-devsecops-agent"); });
});

describe("sensors", () => {
  for (const f of readdirSync(join(ROOT, "sensors"))) test(`${f}: id matches file, command tool exists`, () => {
    const h = fm(join(ROOT, "sensors", f));
    expect(f).toBe(`aidlc-${h.match(/^id: (.+)$/m)![1]}.md`);
    const tool = h.match(/tools\/([a-z0-9-]+\.ts)/)![1];
    expect(existsSync(join(ROOT, "tools", tool))).toBe(true);
  });
});

describe("overlay", () => {
  const f = join(ROOT, "contributions", "construction", "build-and-test.md");
  test("targets build-and-test with an anchor that exists in the core stage", () => {
    const h = fm(f); expect(h).toContain("target: build-and-test"); expect(h).toContain("plugin: qz-platform");
    const core = join(CORE, "construction", "build-and-test.md");
    if (!existsSync(core)) return;
    expect(readFileSync(core, "utf-8")).toMatch(/^### Step 10[:\s]/m);
  });
});

describe("policy and contracts", () => {
  test("platform policy validates against its schema with the vendored validator", async () => {
    const { validateValue } = await import("../tools/qz-platform-validate.ts");
    const schema = JSON.parse(readFileSync(join(ROOT, "policy", "policy.schema.json"), "utf-8"));
    expect(validateValue(JSON.parse(readFileSync(join(ROOT, "policy", "platform-policy.json"), "utf-8")), schema)).toEqual([]);
  });
  test("every regex in the policy compiles", () => {
    const p = JSON.parse(readFileSync(join(ROOT, "policy", "platform-policy.json"), "utf-8"));
    const all: string[] = [];
    for (const k of ["allow", "deny", "ask"]) for (const r of p[k] ?? []) all.push(r.match);
    for (const r of [...p.write.secretPatterns, ...p.write.piiPatterns]) all.push(r.match);
    all.push(...p.write.denyPaths, ...p.read.denyPaths, ...p.injection, p.write.placeholder, p.mcp.writeVerbs, ...p.settings.frameworkPaths);
    for (const s of all) expect(() => new RegExp(s)).not.toThrow();
  });
  test("contracts are draft 2020-12 schemas with an $id", () => {
    for (const f of readdirSync(join(ROOT, "contracts"))) { const s = JSON.parse(readFileSync(join(ROOT, "contracts", f), "utf-8")); expect(s.$schema).toContain("2020-12"); expect(typeof s.$id).toBe("string"); }
  });
  test("third-party code carries its licence and provenance", () => {
    expect(existsSync(join(ROOT, "third_party", "cfworker-json-schema", "LICENSE"))).toBe(true);
    expect(existsSync(join(ROOT, "third_party", "NOTICE"))).toBe(true);
  });
});

describe("installer", () => {
  test("wireAgent is additive and idempotent", async () => {
    const { wireAgent } = await import("../install.ts");
    const a: any = { name: "x", hooks: { preToolUse: [{ matcher: "execute_bash", command: "bun .kiro/hooks/aidlc-kiro-adapter.ts block" }] } };
    expect(wireAgent(a)).toBe(true);
    expect(a.hooks.preToolUse.filter((h: any) => h.command.includes("qz-platform-guard")).length).toBe(7);
    expect(a.hooks.userPromptSubmit.some((h: any) => h.command.endsWith("--prompt"))).toBe(true);
    expect(a.hooks.preToolUse.some((h: any) => h.command.includes("aidlc-kiro-adapter"))).toBe(true);
    expect(a.hooks.postToolUse.length).toBe(4);
    expect(wireAgent(a)).toBe(false);
  });
});
