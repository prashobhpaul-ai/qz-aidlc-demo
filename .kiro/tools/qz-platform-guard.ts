#!/usr/bin/env bun
// qz-platform-guard.ts — policy-driven PreToolUse guard for every Kiro agent.
//
// Zero dependencies. Reads the tool call the way the framework's Kiro adapter does
// (Kiro IDE 1.x / Kiro CLI: JSON on stdin {tool_name, tool_input}; Kiro IDE 0.12:
// USER_PROMPT env, {toolName, toolArgs}) and answers with Kiro's reject contract:
// exit 2 + reason on stderr blocks the call; exit 0 lets it through.
//
// Policy: <harness>/qz-platform/policy/platform-policy.json plus every
// <harness>/*/policy/*-policy.json a team plugin ships. Team rules can add deny/ask
// rules and extend lists; they can never remove a platform deny.
//
// Every decision is appended to the signed audit chain (qz-platform-audit.ts).
//
//   bun qz-platform-guard.ts                      hook mode (stdin)
//   bun qz-platform-guard.ts --scan-diff <base>   CI mode: added lines in git diff
//   bun qz-platform-guard.ts --explain '<cmd>'    print the rules a command would trip
//   QZ_GUARD=off                                  session off switch (logged)

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { append as auditAppend, chainFile } from "./qz-platform-audit.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
export interface Finding { rule: string; message: string; action: "deny" | "ask" | "warn" }
export interface ToolCall { name: string; input: Record<string, any> }
type Rule = { id: string; tool?: string; match: string; flags?: string; message?: string; placeholderSafe?: boolean; luhn?: boolean; writeVerbs?: boolean };
export interface Policy {
  version: string; settings?: { maxCommandChars?: number; unverifiableCalls?: string; frameworkPaths?: string[] };
  allow?: Rule[]; deny?: Rule[]; ask?: Rule[];
  write?: { denyPaths?: string[]; secretPatterns?: Rule[]; placeholder?: string; piiPatterns?: Rule[] };
  read?: { denyPaths?: string[] };
  mcp?: { denyTools?: Rule[]; writeVerbs?: string };
  network?: { allowedHosts?: string[]; deniedHostPatterns?: string[]; envVarNames?: string[]; allowedEnvironments?: string[]; deniedEnvTokens?: string[] };
  injection?: string[];
}

// --------------------------------------------------------------------------- policy loading
export function harnessDir(): string {
  const h = resolve(HERE, ".."); // <harness>/tools -> <harness>
  return existsSync(join(h, "qz-platform")) ? h : resolve(HERE, "..", ".."); // source tree: plugin root's parent
}
export function policyFiles(): string[] {
  const out: string[] = [];
  const src = join(HERE, "..", "policy", "platform-policy.json");
  const inst = join(harnessDir(), "qz-platform", "policy", "platform-policy.json");
  if (process.env.QZ_POLICY) out.push(...process.env.QZ_POLICY.split(":"));
  else if (existsSync(inst)) out.push(inst);
  else if (existsSync(src)) out.push(src);
  const h = harnessDir();
  if (existsSync(h)) for (const n of readdirSync(h)) {
    const pd = join(h, n, "policy");
    if (n !== "qz-platform" && existsSync(pd)) for (const f of readdirSync(pd)) if (f.endsWith("-policy.json")) out.push(join(pd, f));
  }
  return out.filter(existsSync);
}
function mergeInto(base: Policy, ext: Partial<Policy>): Policy {
  const m: Policy = structuredClone(base);
  const concat = <T>(a?: T[], b?: T[]) => [...(a ?? []), ...(b ?? [])];
  // Team files never contribute `allow`: an allow short-circuits every deny, so only the platform policy may grant one.
  m.deny = concat(m.deny, ext.deny); m.ask = concat(m.ask, ext.ask); m.injection = concat(m.injection, ext.injection);
  if (ext.write) m.write = { ...m.write, denyPaths: concat(m.write?.denyPaths, ext.write.denyPaths), secretPatterns: concat(m.write?.secretPatterns, ext.write.secretPatterns), piiPatterns: concat(m.write?.piiPatterns, ext.write.piiPatterns), placeholder: m.write?.placeholder ?? ext.write.placeholder };
  if (ext.read) m.read = { denyPaths: concat(m.read?.denyPaths, ext.read.denyPaths) };
  if (ext.mcp) m.mcp = { ...m.mcp, denyTools: concat(m.mcp?.denyTools, ext.mcp.denyTools) };
  if (ext.network) m.network = { ...m.network, allowedHosts: concat(m.network?.allowedHosts, ext.network.allowedHosts), deniedHostPatterns: concat(m.network?.deniedHostPatterns, ext.network.deniedHostPatterns), envVarNames: concat(m.network?.envVarNames, ext.network.envVarNames), allowedEnvironments: concat(m.network?.allowedEnvironments, ext.network.allowedEnvironments), deniedEnvTokens: concat(m.network?.deniedEnvTokens, ext.network.deniedEnvTokens) };
  return m;
}
let _policy: Policy | null = null;
export function loadPolicy(): Policy {
  if (_policy) return _policy;
  const files = policyFiles();
  if (!files.length) throw new Error("no platform policy found");
  let p = JSON.parse(readFileSync(files[0], "utf-8")) as Policy;
  for (const f of files.slice(1)) p = mergeInto(p, JSON.parse(readFileSync(f, "utf-8")));
  return (_policy = p);
}
export function resetPolicy(): void { _policy = null; }
const rx = (r: Rule | string, flags = "") => new RegExp(typeof r === "string" ? r : r.match, typeof r === "string" ? flags : (r.flags ?? flags));

// --------------------------------------------------------------------------- helpers
export function normalise(t: string): string { return (t ?? "").replace(/[​-‍﻿]/g, "").replace(/\\\r?\n/g, " "); }
export function globToRegExp(g: string): RegExp {
  let re = "";
  for (let i = 0; i < g.length; i++) {
    const c = g[i];
    if (c === "*") { if (g[i + 1] === "*") { re += ".*"; i++; if (g[i + 1] === "/") i++; } else re += "[^/]*"; }
    else if (c === "?") re += "[^/]"; else re += c.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp(`^${re}$`);
}
const hostMatches = (h: string, pats: string[]) => pats.some((p) => globToRegExp(p.toLowerCase()).test(h.toLowerCase()) || h.toLowerCase() === p.toLowerCase());
function luhnOk(v: string): boolean {
  const n = [...v].filter((c) => /\d/.test(c)).map(Number); if (n.length < 13) return false;
  let t = 0; const par = n.length % 2;
  n.forEach((d, i) => { let x = d; if (i % 2 === par) { x *= 2; if (x > 9) x -= 9; } t += x; });
  return t % 10 === 0;
}
export function segments(cmd: string): string[] { return cmd.split(/&&|\|\||;|\||\n/).map((s) => s.trim()).filter(Boolean); }

// --------------------------------------------------------------------------- scanners
export function scanSecrets(text: string, p = loadPolicy()): Finding[] {
  const t = normalise(text); const out: Finding[] = [];
  const ph = p.write?.placeholder ? new RegExp(p.write.placeholder, "i") : null;
  for (const r of p.write?.secretPatterns ?? []) {
    const m = rx(r).exec(t); if (!m) continue;
    if (r.placeholderSafe && ph && ph.test(t.slice(Math.max(0, m.index - 40), m.index + m[0].length + 40))) continue;
    out.push({ rule: r.id, action: "deny", message: "Credential-like value. Reference it from the approved secret store instead of inlining it." });
  }
  return out;
}
export function scanPii(text: string, p = loadPolicy()): Finding[] {
  const t = normalise(text); const out: Finding[] = [];
  for (const r of p.write?.piiPatterns ?? []) {
    for (const m of t.matchAll(rx(r, "g"))) {
      if (r.luhn && !luhnOk(m[0])) continue;
      out.push({ rule: r.id, action: "deny", message: "Personal data pattern. Use synthetic test data." }); break;
    }
  }
  return out;
}
export function scanInjection(text: string, p = loadPolicy()): Finding[] {
  return (p.injection ?? []).some((s) => new RegExp(s, "i").test(normalise(text))) ? [{ rule: "INP-INJECTION", action: "warn", message: "Instruction-override wording detected; guardrails stay on." }] : [];
}
function envDenied(v: string, p: Policy): boolean {
  const n = p.network ?? {}; const low = v.toLowerCase();
  if ((n.allowedEnvironments ?? []).map((a) => a.toLowerCase()).includes(low)) return false;
  const denied = n.deniedEnvTokens ?? ["prod", "prd", "production"];
  return low.split(/[^a-z0-9]+/).filter(Boolean).some((t) => denied.includes(t) || /^(prod|prd|production)\d+$/.test(t));
}
export function checkNetwork(text: string, p = loadPolicy()): Finding[] {
  const out: Finding[] = []; const n = p.network ?? {}; const names = new Set(n.envVarNames ?? []);
  for (const m of text.matchAll(/(?:\$env:)?\b([A-Z_]{2,40})\s*=\s*['"]?([A-Za-z0-9_\-.]+)/g)) if (names.has(m[1]) && envDenied(m[2], p)) out.push({ rule: "ENV-PROD", action: "deny", message: `${m[1]}=${m[2]} targets a production-class environment.` });
  for (const m of text.matchAll(/--(?:env|environment|profile|stage)[= ]+['"]?([A-Za-z0-9_\-.]+)/g)) if (envDenied(m[1], p)) out.push({ rule: "ENV-PROD", action: "deny", message: `Environment '${m[1]}' is production-class.` });
  for (const m of text.matchAll(/https?:\/\/([A-Za-z0-9.\-]+)/g)) if (hostMatches(m[1], n.deniedHostPatterns ?? [])) out.push({ rule: "HOST-DENIED", action: "deny", message: `Host ${m[1]} is outside the approved non-production list.` });
  const callers = [...text.matchAll(/\b(?:curl|wget)\b[^\n]*?\bhttps?:\/\/([A-Za-z0-9.\-]+)/gi), ...text.matchAll(/\b(?:Invoke-WebRequest|iwr|Invoke-RestMethod|irm)\b[^\n]*?https?:\/\/([A-Za-z0-9.\-]+)/gi)].map((m) => m[1]);
  for (const h of callers) if (!hostMatches(h, n.allowedHosts ?? [])) out.push({ rule: "SH-EGRESS", action: "deny", message: `${h} is not an approved destination for agent network calls.` });
  return out;
}
const WRITE_VERBS = /^(sed|perl|tee|mv|rm|cp|ln|truncate|chmod|set-content|add-content|out-file|remove-item|move-item|copy-item|new-item|del|erase|move|copy|ren|rename)$/i;
export function tampersWithFramework(cmd: string, p = loadPolicy()): boolean {
  const prot = (p.settings?.frameworkPaths ?? []).map((s) => new RegExp(s, "i"));
  const hits = (s: string) => prot.some((r) => r.test(s.replace(/\\/g, "/")));
  for (const seg of segments(cmd.replace(/\\/g, "/"))) {
    for (const m of seg.matchAll(/>{1,2}\s*(['"]?)(\S+)\1/g)) if (hits(m[2])) return true;
    const verb = (seg.split(/\s+/)[0] ?? "").replace(/^.*\//, "");
    if (WRITE_VERBS.test(verb)) {
      if (verb.toLowerCase() === "sed" && !/\s-i/.test(seg)) continue;
      if (verb.toLowerCase() === "perl" && !/\s-[a-z]*i/.test(seg)) continue;
      if (hits(seg)) return true;
    }
  }
  return false;
}
export function checkShell(cmd: string, p = loadPolicy()): Finding[] {
  const limit = p.settings?.maxCommandChars ?? 20000;
  if ((cmd ?? "").length > limit) return [{ rule: "SH-TOO-LONG", action: "deny", message: `Command longer than ${limit} characters is refused rather than partly checked.` }];
  const c = normalise(cmd);
  if ((p.allow ?? []).filter((r) => r.tool === "shell" || r.tool === "any").some((r) => segments(c).every((s) => rx(r).test(s)))) return [];
  const out: Finding[] = [];
  for (const r of p.deny ?? []) if ((r.tool === "shell" || r.tool === "any") && rx(r).test(c)) out.push({ rule: r.id, action: "deny", message: r.message ?? r.id });
  for (const r of p.ask ?? []) if ((r.tool === "shell" || r.tool === "any") && rx(r).test(c)) out.push({ rule: r.id, action: "ask", message: r.message ?? r.id });
  if (tampersWithFramework(c, p)) out.push({ rule: "SH-TAMPER", action: "deny", message: "Agents do not edit the framework, hooks, agents, steering, settings or tools." });
  out.push(...checkNetwork(c, p), ...scanSecrets(c, p));
  return out;
}
export function checkWrite(path: string, content: string, p = loadPolicy()): Finding[] {
  const pth = (path ?? "").replace(/\\/g, "/"); const out: Finding[] = [];
  if ((p.settings?.frameworkPaths ?? []).some((s) => new RegExp(s, "i").test(pth))) out.push({ rule: "WR-FRAMEWORK", action: "deny", message: "Agents do not edit the framework, hooks, agents, steering, settings or tools." });
  for (const d of p.write?.denyPaths ?? []) if (new RegExp(d).test(pth)) out.push({ rule: "WR-SENSITIVE", action: "deny", message: `${pth} is a protected file.` });
  for (const r of p.deny ?? []) if ((r.tool === "write" || r.tool === "any") && rx(r).test(pth)) out.push({ rule: r.id, action: "deny", message: r.message ?? r.id });
  for (const r of p.ask ?? []) if ((r.tool === "write" || r.tool === "any") && rx(r).test(pth)) out.push({ rule: r.id, action: "ask", message: r.message ?? r.id });
  if (content) out.push(...scanSecrets(content, p), ...scanPii(content, p), ...checkNetwork(normalise(content), p).filter((f) => f.rule === "HOST-DENIED"), ...scanInjection(content, p));
  return out;
}
export function checkRead(path: string, p = loadPolicy()): Finding[] {
  return (p.read?.denyPaths ?? []).some((d) => new RegExp(d).test(path ?? "")) ? [{ rule: "RD-SENSITIVE", action: "deny", message: `${path} holds credentials and is not read by agents.` }] : [];
}
export function checkMcp(toolName: string, p = loadPolicy()): Finding[] {
  const n = normalise(toolName ?? "").toLowerCase(); if (!n) return [];
  const verbs = new RegExp(p.mcp?.writeVerbs ?? "(create|edit|update|delete|post|put|merge)");
  const leaf = n.split(/[/_@.]+/).pop() ?? n;
  for (const r of p.mcp?.denyTools ?? []) {
    if (!new RegExp(r.match, "i").test(n)) continue;
    if (r.writeVerbs && !(verbs.test(leaf) || verbs.test(n))) continue;
    return [{ rule: r.id, action: "deny", message: r.message ?? r.id }];
  }
  return [];
}

// --------------------------------------------------------------------------- tool call evaluation
const SHELL_TOOLS = /^(execute_bash|executebash|bash|shell|run_command|execute_command|executepwsh|powershell)$/i;
const WRITE_TOOLS = /^(fs_write|fs_append|str_replace|write|create|edit|strreplace|fswrite|fsappend)$/i;
const READ_TOOLS = /^(fs_read|read|readfile|readcode|readmultiplefiles)$/i;
export function parsePayload(raw: string): ToolCall {
  try {
    const p = JSON.parse(raw); let input = p.tool_input ?? p.toolArgs ?? {};
    if (typeof input === "string") { try { input = JSON.parse(input); } catch { input = { command: input }; } }
    return { name: String(p.tool_name ?? p.toolName ?? ""), input: input && typeof input === "object" ? input : {} };
  } catch { return { name: "", input: {} }; }
}
const commandOf = (i: Record<string, any>) => String(i.command ?? i.cmd ?? i.script ?? "");
function writeTargets(i: Record<string, any>) {
  const one = (o: Record<string, any>) => ({ path: String(o.path ?? o.file_path ?? o.filePath ?? o.target ?? ""), content: String(o.file_text ?? o.content ?? o.new_str ?? o.newStr ?? o.text ?? o.contents ?? "") });
  return Array.isArray(i.operations) ? i.operations.map(one) : [one(i)];
}
export function evaluate(call: ToolCall): { findings: Finding[]; verifiable: boolean } {
  const p = loadPolicy(); const { name, input } = call; const f: Finding[] = [];
  if (/mcp|^@|___/i.test(name)) f.push(...checkMcp(name, p));
  if (SHELL_TOOLS.test(name)) { const c = commandOf(input); if (!c) return { findings: f, verifiable: false }; f.push(...checkShell(c, p)); }
  else if (WRITE_TOOLS.test(name)) { const t = writeTargets(input).filter((x) => x.path || x.content); if (!t.length) return { findings: f, verifiable: false }; for (const x of t) f.push(...checkWrite(x.path, x.content, p)); }
  else if (READ_TOOLS.test(name)) {
    const paths = [input.path, input.file_path, ...(Array.isArray(input.paths) ? input.paths : []), ...(Array.isArray(input.operations) ? input.operations.map((o: any) => o?.path) : [])].filter(Boolean).map(String);
    if (!paths.length) return { findings: f, verifiable: false }; for (const x of paths) f.push(...checkRead(x, p));
  } else if (!name && !Object.keys(input).length) return { findings: f, verifiable: false };
  return { findings: f, verifiable: true };
}

async function audit(body: Record<string, unknown>): Promise<void> {
  try { await auditAppend(chainFile(), { event: "guard", "gen_ai.operation.name": "execute_tool", actor: process.env.USER ?? process.env.USERNAME ?? "", ...body }); } catch { /* never blocks work */ }
}

// --------------------------------------------------------------------------- CI scan
export function scanAddedText(text: string): Finding[] {
  const p = loadPolicy(); const out = [...scanSecrets(text, p), ...scanPii(text, p), ...checkNetwork(normalise(text), p).filter((f) => f.rule === "HOST-DENIED")];
  if (/"mcpServers"\s*:/.test(text)) out.push({ rule: "CI-MCP-CONFIG", action: "deny", message: "An MCP server configuration is being added; the platform team approves MCP servers." });
  if (/@playwright\/mcp|playwright-mcp/i.test(text)) out.push({ rule: "CI-PW-MCP", action: "deny", message: "Playwright MCP is not approved in this workspace." });
  return out;
}
function scanDiff(base: string): number {
  const r = spawnSync("git", ["diff", "--unified=0", "--no-color", `${base}...HEAD`], { encoding: "utf-8", maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) { process.stderr.write(`git diff ${base}...HEAD failed: ${r.stderr}\n`); return 2; }
  let file = ""; const byFile = new Map<string, string[]>();
  for (const l of r.stdout.split("\n")) { if (l.startsWith("+++ ")) file = l.replace(/^\+\+\+ (b\/)?/, ""); else if (l.startsWith("+") && !l.startsWith("+++")) (byFile.get(file) ?? byFile.set(file, []).get(file)!).push(l.slice(1)); }
  let blocking = 0;
  for (const [f, lines] of byFile) {
    if (f === "/dev/null") continue;
    const fs = scanAddedText(lines.join("\n"));
    if (/(^|\/)\.kiro\/settings\/mcp\.json$/.test(f)) fs.push({ rule: "CI-MCP-CONFIG", action: "deny", message: "MCP configuration file changed." });
    for (const x of fs) { process.stdout.write(`${x.action === "deny" ? "BLOCK" : "WARN "}  ${x.rule.padEnd(18)} ${f}  ${x.message}\n`); if (x.action === "deny") blocking++; }
  }
  process.stdout.write(blocking ? `qz-platform scan: ${blocking} blocking finding(s)\n` : "qz-platform scan: clean\n");
  return blocking ? 1 : 0;
}

async function readStdin(ms = 1500): Promise<string> {
  if (process.stdin.isTTY) return "";
  return Promise.race([new Response(Bun.stdin.stream()).text(), new Promise<string>((r) => setTimeout(() => r(""), ms))]);
}
async function main(): Promise<number> {
  const a = process.argv.slice(2);
  if (a.includes("--scan-diff")) return scanDiff(a[a.indexOf("--scan-diff") + 1] ?? "origin/main");
  if (a.includes("--prompt")) {
    // UserPromptSubmit (Kiro CLI agent hook / Kiro IDE): advisory only. A person's prompt is never blocked;
    // instruction-override wording, pasted secrets and personal data are recorded so the audit trail shows them.
    let raw = (process.env.USER_PROMPT ?? "").trim(); if (!raw) raw = await readStdin();
    let prompt = raw; try { const j = JSON.parse(raw); prompt = String(j.prompt ?? j.user_prompt ?? j.message ?? raw); } catch { /* plain text */ }
    const p = loadPolicy(); const f = [...scanInjection(prompt, p), ...scanSecrets(prompt, p), ...scanPii(prompt, p)];
    await audit({ decision: f.length ? "prompt-flagged" : "prompt", "gen_ai.tool.name": "user_prompt", rules: f.map((x) => x.rule), args: prompt });
    if (f.some((x) => x.rule.startsWith("SEC-") || x.rule.startsWith("PII-"))) process.stdout.write("Platform guard: the prompt contains what looks like a secret or personal data. Do not copy it into files; use the secrets manager or a placeholder.\n");
    return 0;
  }
  if (a.includes("--explain")) { const f = checkShell(a[a.indexOf("--explain") + 1] ?? ""); process.stdout.write(f.length ? f.map((x) => `${x.action.toUpperCase()} [${x.rule}] ${x.message}`).join("\n") + "\n" : "allowed\n"); return 0; }
  if ((process.env.QZ_GUARD ?? "").toLowerCase() === "off") { await audit({ decision: "off" }); return 0; }
  let raw = (process.env.USER_PROMPT ?? "").trim(); if (!raw) raw = await readStdin();
  const call = parsePayload(raw);
  let r: { findings: Finding[]; verifiable: boolean };
  try { r = evaluate(call); } catch (e) { await audit({ decision: "error", "gen_ai.tool.name": call.name, error: String(e) }); return SHELL_TOOLS.test(call.name) && commandOf(call.input) ? 2 : 0; }
  const argsText = SHELL_TOOLS.test(call.name) ? commandOf(call.input) : JSON.stringify(call.input);
  if (!r.verifiable) { await audit({ decision: "unverifiable", "gen_ai.tool.name": call.name }); return loadPolicy().settings?.unverifiableCalls === "deny" ? 2 : 0; }
  const deny = r.findings.filter((f) => f.action === "deny"), ask = r.findings.filter((f) => f.action === "ask");
  if (deny.length) {
    await audit({ decision: "block", "gen_ai.tool.name": call.name, rules: deny.map((d) => d.rule), args: argsText });
    process.stderr.write(`Platform guard blocked this ${call.name || "tool"} call:\n${deny.map((d) => `- [${d.rule}] ${d.message}`).join("\n")}\n`); return 2;
  }
  if (ask.length) {
    await audit({ decision: "ask", "gen_ai.tool.name": call.name, rules: ask.map((d) => d.rule), args: argsText });
    process.stderr.write(`Platform guard needs a person to confirm this ${call.name} call:\n${ask.map((d) => `- [${d.rule}] ${d.message}`).join("\n")}\nRe-run after a human has confirmed (set QZ_GUARD_CONFIRM=1 for this one call).\n`);
    return process.env.QZ_GUARD_CONFIRM === "1" ? 0 : 2;
  }
  await audit({ decision: "allow", "gen_ai.tool.name": call.name, args: argsText, warn: r.findings.map((f) => f.rule) });
  return 0;
}
if (import.meta.main) process.exit(await main());
