import { describe, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
const ROOT = join(import.meta.dir, "..");
const m = JSON.parse(readFileSync(join(ROOT, ".aidlc-plugin", "plugin.json"), "utf-8"));
describe("team plugin conformance", () => {
  test("manifest name equals folder and depends on qz-platform", () => { expect(ROOT.endsWith(m.name)).toBe(true); expect(m.dependencies).toContain("qz-platform"); });
  test("every owned file carries the plugin prefix", () => {
    for (const d of ["stages/construction", "sensors", "steering", "policy"]) for (const f of existsSync(join(ROOT, d)) ? readdirSync(join(ROOT, d)) : []) expect(f.startsWith(m.name) || f.startsWith("aidlc-" + m.name)).toBe(true);
  });
  test("policy adds no allow rules", () => { const p = JSON.parse(readFileSync(join(ROOT, "policy", `${m.name}-policy.json`), "utf-8")); expect(p.allow).toBeUndefined(); });
});
