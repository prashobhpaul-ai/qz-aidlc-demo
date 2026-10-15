// Audit chain, validator, integrity and compliance behave as documented.
import { describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { append, keygen, parseHookPayload, readChain, redact, signHead, verify, verifyHead } from "../tools/qz-platform-audit.ts";
import { validateFile, validateValue } from "../tools/qz-platform-validate.ts";

const ROOT = join(import.meta.dir, "..");
const tmp = () => mkdtempSync(join(tmpdir(), "qz-platform-"));

describe("audit chain", () => {
  test("append links records, verify passes, tampering is detected", async () => {
    const f = join(tmp(), "chain.jsonl");
    await append(f, { event: "guard", decision: "allow", args: "git status" });
    await append(f, { event: "tool", "gen_ai.tool.name": "fs_write", args: { path: "a.ts", content: 'token = "glpat-abcdefghijklmnopqrstu"' } });
    const chain = readChain(f);
    expect(chain[1].prev).toBe(chain[0].hash); expect(chain[1].args).toBeUndefined(); expect(chain[1].preview).toContain("[redacted]"); expect(chain[1].args_sha256).toHaveLength(64);
    expect((await verify(f)).ok).toBe(true);
    const lines = readFileSync(f, "utf-8").split("\n");
    lines[0] = lines[0].replace('"allow"', '"block"'); writeFileSync(f, lines.join("\n"));
    const v = await verify(f); expect(v.ok).toBe(false); expect(v.problem).toContain("content changed");
  });
  test("a removed record breaks the chain", async () => {
    const f = join(tmp(), "chain.jsonl");
    for (let i = 0; i < 3; i++) await append(f, { event: "e" });
    const lines = readFileSync(f, "utf-8").split("\n").filter(Boolean); lines.splice(1, 1); writeFileSync(f, lines.join("\n") + "\n");
    expect((await verify(f)).ok).toBe(false);
  });
  test("head signature round-trips and rejects a different head", async () => {
    const f = join(tmp(), "chain.jsonl"); await append(f, { event: "e" });
    const { privateKey, publicKey } = await keygen();
    const sig = await signHead(f, privateKey);
    expect(await verifyHead(sig, publicKey)).toBe(true);
    expect(await verifyHead({ ...sig, hash: "0".repeat(64) }, publicKey)).toBe(false);
  });
  test("redaction and hook payload parsing", () => {
    expect(redact("AKIAABCDEFGHIJKLMNOP")).toBe("[redacted]");
    expect(parseHookPayload('{"tool_name":"fs_write","tool_input":{"path":"x"}}')).toEqual({ name: "fs_write", input: { path: "x" } });
    expect(parseHookPayload("not json").name).toBe("unparsed");
  });
});

describe("validator", () => {
  test("a valid and an invalid feature plan", () => {
    process.env.QZ_CONTRACTS = join(ROOT, "contracts");
    expect(validateFile(join(import.meta.dir, "fixtures", "feature-plan.json")).valid).toBe(true);
    const bad = join(tmp(), "feature-plan.json"); writeFileSync(bad, JSON.stringify({ version: 1 }));
    const r = validateFile(bad); expect(r.valid).toBe(false); expect(r.errors.length).toBeGreaterThan(0);
  });
  test("audit records match the audit-record contract", async () => {
    const f = join(tmp(), "chain.jsonl"); const rec = await append(f, { event: "guard", decision: "allow", "gen_ai.tool.name": "execute_bash", args: "ls" });
    const schema = JSON.parse(readFileSync(join(ROOT, "contracts", "audit-record.schema.json"), "utf-8"));
    expect(validateValue(rec, schema)).toEqual([]);
  });
});

describe("integrity", () => {
  test("write then check detects a change", async () => {
    const root = tmp(); mkdirSync(join(root, ".kiro", "hooks"), { recursive: true }); writeFileSync(join(root, ".kiro", "hooks", "a.json"), "{}"); mkdirSync(join(root, ".kiro", "qz-platform"), { recursive: true });
    const env = { ...process.env, AIDLC_PROJECT_DIR: root, AIDLC_HARNESS_DIR: ".kiro" };
    const tool = join(ROOT, "tools", "qz-platform-integrity.ts");
    expect(Bun.spawnSync([process.execPath, tool, "write"], { env }).exitCode).toBe(0);
    expect(Bun.spawnSync([process.execPath, tool, "check"], { env }).exitCode).toBe(0);
    writeFileSync(join(root, ".kiro", "hooks", "a.json"), "{ }");
    const r = Bun.spawnSync([process.execPath, tool, "check"], { env }); expect(r.exitCode).toBe(1); expect(r.stdout.toString()).toContain("CHANGED .kiro/hooks/a.json");
  });
});

describe("compliance", () => {
  test("summary fails only on blocking checks", async () => {
    const { summarise } = await import("../tools/qz-platform-compliance.ts");
    expect(summarise([{ id: "a", pass: true, blocking: true, detail: "" }, { id: "b", pass: false, blocking: false, detail: "" }])).toEqual({ pass: true, findings_count: 1, failed: [] });
    expect(summarise([{ id: "a", pass: false, blocking: true, detail: "" }]).failed).toEqual(["a"]);
  });
});
