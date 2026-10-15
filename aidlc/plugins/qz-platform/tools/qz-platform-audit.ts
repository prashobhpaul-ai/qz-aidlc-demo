#!/usr/bin/env bun
// qz-platform-audit.ts — tamper-evident, signed audit chain for agent actions.
//
// Why a second log beside the framework's own audit shards: the framework's log is
// written by the same process that runs the agent, so a compromised agent can rewrite
// it. This chain is appended by the hook process, every record carries the SHA-256 of
// the previous one, and chain heads are signed with an Ed25519 key that lives outside
// the workspace (Bun WebCrypto; no native module, no network).
//
// Records follow the OpenTelemetry GenAI naming (gen_ai.operation.name = execute_tool,
// gen_ai.tool.name, gen_ai.agent.name) so they can be exported as spans later. Tool
// arguments are never stored raw: only a hash and a short redacted preview.
//
//   bun qz-platform-audit.ts append '<json>'            (used by the hooks)
//   bun qz-platform-audit.ts verify [--file <jsonl>]    exit 1 on a broken chain
//   bun qz-platform-audit.ts keygen                      prints a key pair (store the private key in CI/Secrets Manager)
//   bun qz-platform-audit.ts sign    [--file <jsonl>]    signs the head with $QZ_AUDIT_PRIVATE_KEY (base64 PKCS8)
//   bun qz-platform-audit.ts export  [--since <iso>] --out <dir>   JSONL + head signature + manifest
//
// Location: <workspace>/aidlc/spaces/<space>/audit/qz-platform/chain.jsonl (travels with git).

import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

export interface AuditRecord {
  seq: number; ts: string; prev: string; hash: string;
  event: string; "gen_ai.operation.name"?: string; "gen_ai.agent.name"?: string; "gen_ai.tool.name"?: string;
  decision?: string; rules?: string[]; args_sha256?: string; preview?: string; actor?: string; workItem?: string; [k: string]: unknown;
}

const enc = new TextEncoder();
export async function sha256(s: string): Promise<string> {
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");
}
const canon = (o: Record<string, unknown>) => JSON.stringify(Object.keys(o).sort().reduce((a: any, k) => (a[k] = o[k], a), {}));

export function chainFile(root = projectRoot()): string {
  const spaceF = join(root, "aidlc", "active-space");
  const space = existsSync(spaceF) ? readFileSync(spaceF, "utf-8").trim() || "default" : "default";
  return process.env.QZ_AUDIT_FILE ?? join(root, "aidlc", "spaces", space, "audit", "qz-platform", "chain.jsonl");
}
export function projectRoot(start = process.cwd()): string {
  let d = resolve(start);
  for (;;) { if (existsSync(join(d, ".kiro")) || existsSync(join(d, "aidlc"))) return d; const u = dirname(d); if (u === d) return resolve(start); d = u; }
}

export function readChain(file: string): AuditRecord[] {
  if (!existsSync(file)) return [];
  return readFileSync(file, "utf-8").split("\n").filter((l) => l.trim()).map((l) => JSON.parse(l) as AuditRecord);
}

export const REDACT = [/\b(AKIA|ASIA)[0-9A-Z]{16}\b/g, /\bglpat-[0-9A-Za-z_\-]{20,}\b/g, /\beyJ[0-9A-Za-z_\-]{10,}\.[0-9A-Za-z_\-]{10,}\.[0-9A-Za-z_\-]{10,}\b/g, /(password|secret|token|api[_-]?key)(\s*[:=]\s*)['"]?[^\s'"]{4,}/gi];
export function redact(s: string, max = 160): string {
  let t = s;
  for (const rx of REDACT) t = t.replace(rx, (m, a, b) => (b ? `${a}${b}[redacted]` : "[redacted]"));
  return t.length > max ? t.slice(0, max) + "…" : t;
}

export async function append(file: string, body: Record<string, unknown>): Promise<AuditRecord> {
  const chain = readChain(file);
  const last = chain[chain.length - 1];
  const rec: Record<string, unknown> = { ...body, seq: (last?.seq ?? 0) + 1, ts: new Date().toISOString(), prev: last?.hash ?? "0".repeat(64) };
  if (typeof rec.args === "string" || typeof rec.args === "object") {
    const raw = typeof rec.args === "string" ? rec.args : JSON.stringify(rec.args);
    rec.args_sha256 = await sha256(raw);
    rec.preview = redact(raw);
    delete rec.args;
  }
  const hash = await sha256(canon(rec));
  const full = { ...rec, hash } as AuditRecord;
  mkdirSync(dirname(file), { recursive: true });
  appendFileSync(file, JSON.stringify(full) + "\n");
  return full;
}

export async function verify(file: string): Promise<{ ok: boolean; length: number; problem?: string }> {
  const chain = readChain(file);
  let prev = "0".repeat(64);
  for (const [i, rec] of chain.entries()) {
    const { hash, ...rest } = rec;
    if (rec.prev !== prev) return { ok: false, length: chain.length, problem: `record ${rec.seq}: prev mismatch (chain cut or reordered at line ${i + 1})` };
    if (rec.seq !== i + 1) return { ok: false, length: chain.length, problem: `record ${rec.seq}: sequence gap at line ${i + 1}` };
    if ((await sha256(canon(rest))) !== hash) return { ok: false, length: chain.length, problem: `record ${rec.seq}: content changed after it was written` };
    prev = hash;
  }
  return { ok: true, length: chain.length };
}

// --- Ed25519 via WebCrypto -------------------------------------------------------
const b64 = (u: ArrayBuffer | Uint8Array) => Buffer.from(u instanceof Uint8Array ? u : new Uint8Array(u)).toString("base64");
const unb64 = (s: string) => new Uint8Array(Buffer.from(s, "base64"));

export async function keygen(): Promise<{ privateKey: string; publicKey: string }> {
  const kp = (await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"])) as CryptoKeyPair;
  return { privateKey: b64(await crypto.subtle.exportKey("pkcs8", kp.privateKey)), publicKey: b64(await crypto.subtle.exportKey("spki", kp.publicKey)) };
}
export async function signHead(file: string, privateKeyB64: string): Promise<{ seq: number; hash: string; signature: string; signedAt: string }> {
  const chain = readChain(file);
  const head = chain[chain.length - 1];
  if (!head) throw new Error("empty chain");
  const key = await crypto.subtle.importKey("pkcs8", unb64(privateKeyB64), { name: "Ed25519" }, false, ["sign"]);
  const msg = `${head.seq}:${head.hash}`;
  const sig = await crypto.subtle.sign({ name: "Ed25519" }, key, enc.encode(msg));
  return { seq: head.seq, hash: head.hash, signature: b64(sig), signedAt: new Date().toISOString() };
}
export async function verifyHead(sig: { seq: number; hash: string; signature: string }, publicKeyB64: string): Promise<boolean> {
  const key = await crypto.subtle.importKey("spki", unb64(publicKeyB64), { name: "Ed25519" }, false, ["verify"]);
  return crypto.subtle.verify({ name: "Ed25519" }, key, unb64(sig.signature), enc.encode(`${sig.seq}:${sig.hash}`));
}

export function parseHookPayload(raw: string): { name: string; input: Record<string, unknown> } {
  try {
    const j = JSON.parse(raw || "{}");
    const name = j.tool_name ?? j.toolName ?? j.name ?? "unknown";
    const input = j.tool_input ?? j.toolArgs ?? j.input ?? j.arguments ?? {};
    return { name: String(name), input: typeof input === "object" && input ? input : { value: input } };
  } catch { return { name: "unparsed", input: { raw: raw.slice(0, 400) } }; }
}

function arg(a: string[], f: string): string | undefined { const i = a.indexOf(f); return i >= 0 ? a[i + 1] : undefined; }

async function main(): Promise<number> {
  const [cmd, ...args] = process.argv.slice(2);
  const file = arg(args, "--file") ?? chainFile();
  if (cmd === "append") {
    const body = JSON.parse(args.find((a) => !a.startsWith("--")) ?? "{}");
    const rec = await append(file, body);
    process.stdout.write(`${rec.seq} ${rec.hash}\n`);
    return 0;
  }
  if (cmd === "hook") {
    // PostToolUse: Kiro IDE/CLI pass {tool_name, tool_input} on stdin; Kiro IDE 0.12 passes USER_PROMPT.
    let raw = "";
    try { raw = (process.env.USER_PROMPT || "").trim() || (await Bun.stdin.text()); } catch { raw = ""; }
    const call = parseHookPayload(raw);
    const agent = args.find((a) => !a.startsWith("--")) ?? process.env.AIDLC_AGENT ?? "";
    try {
      await append(file, { event: "tool", "gen_ai.operation.name": "execute_tool", "gen_ai.tool.name": call.name, "gen_ai.agent.name": agent, actor: process.env.USER ?? process.env.USERNAME ?? "", args: call.input, workItem: process.env.AIDLC_INTENT ?? "" });
    } catch { /* an audit failure never blocks the user's work; the doctor surfaces it */ }
    return 0; // never block a PostToolUse
  }
  if (cmd === "verify") {
    const r = await verify(file);
    process.stdout.write(r.ok ? `chain ok: ${r.length} record(s)\n` : `chain BROKEN: ${r.problem}\n`);
    if (!r.ok) return 1;
    // Head signature: when CI signed the head and the workspace carries the public key, the signed
    // head must be a record that is still in the chain (a rewrite after signing changes every later hash).
    const sigFile = file.replace(/\.jsonl$/, ".head.sig.json");
    const pubFile = process.env.QZ_AUDIT_PUBLIC_KEY_FILE ?? join(projectRoot(), ".kiro", "qz-platform", "audit-public-key.txt");
    if (existsSync(sigFile) && existsSync(pubFile)) {
      const sig = JSON.parse(readFileSync(sigFile, "utf-8")); const pub = readFileSync(pubFile, "utf-8").trim();
      const rec = readChain(file).find((x) => x.seq === sig.seq);
      const ok = !!rec && rec.hash === sig.hash && (await verifyHead(sig, pub));
      process.stdout.write(ok ? `head signature ok (record ${sig.seq}, signed ${sig.signedAt})\n` : `head signature INVALID: record ${sig.seq} is missing, changed, or the signature does not verify\n`);
      if (!ok) return 1;
    }
    return 0;
  }
  if (cmd === "keygen") { process.stdout.write(JSON.stringify(await keygen(), null, 2) + "\n"); return 0; }
  if (cmd === "sign") {
    const pk = process.env.QZ_AUDIT_PRIVATE_KEY;
    if (!pk) { process.stderr.write("QZ_AUDIT_PRIVATE_KEY (base64 PKCS8) is not set\n"); return 2; }
    const sig = await signHead(file, pk);
    const sigFile = file.replace(/\.jsonl$/, ".head.sig.json");
    writeFileSync(sigFile, JSON.stringify(sig, null, 2) + "\n");
    process.stdout.write(`signed head ${sig.seq} -> ${sigFile}\n`);
    return 0;
  }
  if (cmd === "export") {
    const out = arg(args, "--out");
    if (!out) { process.stderr.write("--out <dir> required\n"); return 2; }
    const since = arg(args, "--since");
    const rows = readChain(file).filter((r) => !since || r.ts >= since);
    const v = await verify(file);
    mkdirSync(out, { recursive: true });
    writeFileSync(join(out, "audit-export.jsonl"), rows.map((r) => JSON.stringify(r)).join("\n") + (rows.length ? "\n" : ""));
    const sigFile = file.replace(/\.jsonl$/, ".head.sig.json");
    const manifest = { exportedAt: new Date().toISOString(), records: rows.length, chainVerified: v.ok, head: rows[rows.length - 1]?.hash ?? null, headSignature: existsSync(sigFile) ? JSON.parse(readFileSync(sigFile, "utf-8")) : null, schema: "qz-platform/audit-record@1" };
    writeFileSync(join(out, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
    process.stdout.write(`exported ${rows.length} record(s) to ${out} (chain ${v.ok ? "ok" : "BROKEN"})\n`);
    return v.ok ? 0 : 1;
  }
  process.stderr.write("usage: qz-platform-audit.ts <append|verify|keygen|sign|export> ...\n");
  return 2;
}

if (import.meta.main) process.exit(await main());
