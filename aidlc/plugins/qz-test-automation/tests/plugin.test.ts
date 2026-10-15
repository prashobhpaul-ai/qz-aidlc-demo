// Conformance: the plugin follows the AI-DLC plugin contract (team-template rules) and stays portable.
import { describe, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..");
const m = JSON.parse(readFileSync(join(ROOT, ".aidlc-plugin", "plugin.json"), "utf-8"));
const k = JSON.parse(readFileSync(join(ROOT, ".kiro-plugin", "plugin.json"), "utf-8"));
const walk = (d: string, out: string[] = []): string[] => { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) walk(p, out); else out.push(p); } return out; };
const fm = (f: string) => readFileSync(f, "utf-8").match(/^---\n([\s\S]*?)\n---\n/)?.[1] ?? "";

describe("manifest", () => {
  test("name equals folder, host name and versions agree, depends on qz-platform", () => {
    expect(ROOT.endsWith(m.name)).toBe(true);
    expect(k.name).toBe(`aidlc-${m.name}`);
    expect(k.version).toBe(m.version);
    expect(m.dependencies).toContain("qz-platform");
  });
  test("every contributed and extra path exists", () => {
    for (const rel of Object.values(m.aidlc.contributes) as string[]) expect(existsSync(join(ROOT, rel))).toBe(true);
    for (const rel of Object.values(m.aidlc.extras) as string[]) expect(existsSync(join(ROOT, rel))).toBe(true);
  });
});

describe("owned files", () => {
  test("stages, sensors, steering, policy, agents and scopes carry the plugin prefix", () => {
    for (const d of ["stages/construction", "sensors", "steering", "policy", "agents", "scopes"]) for (const f of readdirSync(join(ROOT, d))) expect(f.startsWith(m.name) || f.startsWith("aidlc-" + m.name)).toBe(true);
  });
  test("policy adds no allow rules", () => { const p = JSON.parse(readFileSync(join(ROOT, "policy", `${m.name}-policy.json`), "utf-8")); expect(p.allow).toBeUndefined(); });
  test("stages declare the required fields, are inline and run only in the plugin scope", () => {
    for (const f of walk(join(ROOT, "stages"))) {
      const h = fm(f);
      for (const key of ["slug", "phase", "execution", "condition", "lead_agent", "support_agents", "mode", "produces", "consumes", "requires_stage", "inputs", "outputs", "scopes"]) expect(new RegExp(`^${key}:`, "m").test(h)).toBe(true);
      expect(h).toMatch(/^mode: inline$/m);
      expect(h).toMatch(/^scopes:\n  - qz-test-automation-intelligent$/m);
      expect(h).not.toMatch(/^reviewer:/m); // a plugin reviewer would need a core trustedAgents edit
    }
  });
  test("sensors point at a plugin tool that exists", () => {
    for (const f of walk(join(ROOT, "sensors"))) {
      const tool = fm(f).match(/^command:\s*bun \{\{HARNESS_DIR\}\}\/tools\/(\S+)/m)?.[1];
      expect(tool && existsSync(join(ROOT, "tools", tool))).toBe(true);
    }
  });
  test("agents: persona name matches file, plugin-owned, Task disallowed, declares a model tier", () => {
    for (const f of walk(join(ROOT, "agents"))) {
      const name = f.split("/").pop()!.replace(".md", "");
      const h = fm(f);
      expect(h).toMatch(new RegExp(`^name: ${name}$`, "m"));
      expect(h).toMatch(/^plugin: qz-test-automation$/m);
      expect(h).toMatch(/^disallowedTools: Task$/m);
      expect(h).toMatch(/^model: (haiku|sonnet|opus)$/m);
    }
  });
  test("skills have a name and a description", () => {
    for (const d of readdirSync(join(ROOT, "skills"))) { const h = fm(join(ROOT, "skills", d, "SKILL.md")); expect(h).toMatch(new RegExp(`^name: ${d}$`, "m")); expect(h).toMatch(/^description: .{80,}/m); }
  });
});

describe("portability and honesty", () => {
  const files = walk(ROOT).filter((f) => /\.(md|ts|json)$/.test(f) && !f.includes("/tests/"));
  test("tools are Bun TypeScript only", () => { for (const f of walk(join(ROOT, "tools"))) expect(f.endsWith(".ts")).toBe(true); });
  test("no tool makes a network call or calls a model", () => {
    for (const f of walk(join(ROOT, "tools"))) { const t = readFileSync(f, "utf-8"); expect({ f, net: /\bfetch\(|https?:\/\/(?!(www\.)?schemas\.openxmlformats|purl\.org|www\.w3\.org)/.test(t.replace(/\/\/.*$/gm, "")) }).toEqual({ f, net: false }); }
  });
  test("no team- or client-specific names in the team-neutral plugin", () => {
    for (const f of files) expect({ f, hit: /\bQZD-\d+|\bqz-demo\b(?! team plugin)/.test(readFileSync(f, "utf-8")) }).toEqual({ f, hit: false });
  });
});
