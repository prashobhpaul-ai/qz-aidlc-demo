#!/usr/bin/env bun
// install.ts — add (or remove) the qz-platform plugin on an AI-DLC workspace on Kiro
// without editing any framework source file by hand.
//
//   bun aidlc/plugins/qz-platform/install.ts                 install (idempotent)
//   bun aidlc/plugins/qz-platform/install.ts --uninstall     restore the workspace exactly as it was
//   bun aidlc/plugins/qz-platform/install.ts --status        show what the plugin added or changed
//
// What install does, in order:
//   1. Snapshots every file under .kiro/ (path + sha256) so uninstall can restore it byte-for-byte.
//   2. Runs the framework's own plugin composer (hooks/compose.ts, the same file the plugins
//      ship): copies the stage, sensors, tools and knowledge into .kiro/, splices the overlay
//      into build-and-test between plugin sentinels, recompiles the graph.
//   3. Enables the plugin with the framework's select-plugins (keeps every plugin already enabled),
//      then composes once more: the composer splices overlays only for an enabled plugin.
//   4. Copies the extras the composer has no slot for, no-clobber: steering, policy, contracts,
//      the vendored JSON Schema validator and the two Kiro IDE hook registrations.
//   5. Wires the guard (preToolUse) and the audit (postToolUse) into every Kiro CLI agent
//      definition under .kiro/agents/*.json — additive, reversible.
//   6. Writes the framework-integrity manifest and .install-manifest.json (added, modified,
//      removed files with backups) inside this plugin.

import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const PLUGIN_ROOT = dirname(fileURLToPath(import.meta.url));
const PROJECT = resolve(process.env.AIDLC_PROJECT_DIR ?? process.cwd());
const HARNESS = process.env.AIDLC_HARNESS_DIR ?? ".kiro";
const KIRO = join(PROJECT, HARNESS);
const MANIFEST = join(PLUGIN_ROOT, ".install-manifest.json");
const BACKUP = join(PLUGIN_ROOT, ".install-backup");
const PLUGIN = "qz-platform";
const GUARD_CMD = `bun ${HARNESS}/tools/qz-platform-guard.ts`;
const AUDIT_CMD = `bun ${HARNESS}/tools/qz-platform-audit.ts hook`;

const sha = (f: string) => createHash("sha256").update(readFileSync(f)).digest("hex");

function walk(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const n of readdirSync(dir)) { const p = join(dir, n); statSync(p).isDirectory() ? walk(p, out) : out.push(p); }
  return out;
}
function snapshot(): Map<string, string> {
  const m = new Map<string, string>();
  for (const f of walk(KIRO)) m.set(relative(PROJECT, f), sha(f));
  return m;
}
function run(cmd: string[], env: Record<string, string> = {}, label = cmd.join(" ")): string {
  const r = spawnSync(cmd[0], cmd.slice(1), { cwd: PROJECT, encoding: "utf-8", env: { ...process.env, AIDLC_HARNESS_DIR: HARNESS, AIDLC_PROJECT_DIR: PROJECT, ...env } });
  if (r.status !== 0) throw new Error(`${label} failed (exit ${r.status}): ${(r.stderr || r.stdout || "").slice(0, 1200)}`);
  return r.stdout ?? "";
}
const bun = (tool: string, args: string[]) => run([process.execPath, join(KIRO, "tools", tool), ...args], {}, `${tool} ${args.join(" ")}`);
const compose = (label: string) => run([process.execPath, join(PLUGIN_ROOT, "hooks", "compose.ts")], { PLUGIN_ROOT, AIDLC_PLUGIN_ROOT: PLUGIN_ROOT }, label);

function currentSelection(): string[] {
  try { const h = JSON.parse(readFileSync(join(KIRO, "tools", "data", "harness.json"), "utf-8")); if (Array.isArray(h.plugins)) return h.plugins; } catch { /* default */ }
  return ["aidlc"];
}
function copyExtra(src: string, dst: string): void {
  if (!existsSync(src)) return;
  if (statSync(src).isDirectory()) {
    for (const f of walk(src)) { const t = join(dst, relative(src, f)); if (existsSync(t)) continue; mkdirSync(dirname(t), { recursive: true }); cpSync(f, t); }
  } else if (!existsSync(dst)) { mkdirSync(dirname(dst), { recursive: true }); cpSync(src, dst); }
}

// --- Kiro CLI agent wiring (additive, idempotent) ------------------------------------
export function wireAgent(agent: Record<string, any>): boolean {
  const hooks = (agent.hooks ??= {});
  const pre: any[] = (hooks.preToolUse ??= []);
  const post: any[] = (hooks.postToolUse ??= []);
  let changed = false;
  for (const matcher of ["execute_bash", "fs_write", "fs_read"]) {
    if (!pre.some((h) => h.matcher === matcher && String(h.command).includes("qz-platform-guard"))) { pre.unshift({ matcher, command: GUARD_CMD, timeout_ms: 15000 }); changed = true; }
  }
  for (const matcher of ["execute_bash", "fs_write"]) {
    if (!post.some((h) => h.matcher === matcher && String(h.command).includes("qz-platform-audit"))) { post.push({ matcher, command: AUDIT_CMD, timeout_ms: 15000 }); changed = true; }
  }
  // Kiro CLI 2.16+ tool names (shell / write) beside the legacy ones (execute_bash / fs_write): both generations are in use.
  for (const matcher of ["shell", "write", "str_replace", "fs_append"]) {
    if (!pre.some((h) => h.matcher === matcher && String(h.command).includes("qz-platform-guard"))) { pre.push({ matcher, command: GUARD_CMD, timeout_ms: 15000 }); changed = true; }
  }
  for (const matcher of ["shell", "write"]) {
    if (!post.some((h) => h.matcher === matcher && String(h.command).includes("qz-platform-audit"))) { post.push({ matcher, command: AUDIT_CMD, timeout_ms: 15000 }); changed = true; }
  }
  const ups: any[] = (hooks.userPromptSubmit ??= []);
  if (!ups.some((h) => String(h.command).includes("qz-platform-guard"))) { ups.push({ command: `${GUARD_CMD} --prompt`, timeout_ms: 10000 }); changed = true; }
  return changed;
}
function wireAgents(): number {
  const dir = join(KIRO, "agents");
  if (!existsSync(dir)) return 0;
  let n = 0;
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".json"))) {
    const p = join(dir, f);
    let a: Record<string, any>;
    try { a = JSON.parse(readFileSync(p, "utf-8")); } catch { continue; }
    if (wireAgent(a)) { writeFileSync(p, JSON.stringify(a, null, 2) + "\n"); n++; }
  }
  return n;
}

function install(): void {
  if (!existsSync(join(KIRO, "tools", "aidlc-lib.ts"))) throw new Error(`No AI-DLC harness at ${KIRO}. Run from the project root.`);
  const first = !existsSync(MANIFEST);
  if (!first) console.log("qz-platform is already installed (see --status). Re-running the composer and wiring only.");
  const before = first ? snapshot() : null;
  if (before) {
    rmSync(BACKUP, { recursive: true, force: true });
    for (const rel of before.keys()) { const dst = join(BACKUP, rel); mkdirSync(dirname(dst), { recursive: true }); cpSync(join(PROJECT, rel), dst); }
  }
  const selectionBefore = currentSelection();

  console.log("• composing qz-platform with the framework composer");
  compose("compose");
  console.log("• enabling the plugin");
  bun("aidlc-utility.ts", ["select-plugins", [...new Set([...selectionBefore, PLUGIN])].join(",")]);
  compose("compose (enabled)");

  console.log("• copying policy, contracts, steering, validator and hook registrations");
  copyExtra(join(PLUGIN_ROOT, "steering"), join(KIRO, "steering"));
  copyExtra(join(PLUGIN_ROOT, "policy"), join(KIRO, PLUGIN, "policy"));
  copyExtra(join(PLUGIN_ROOT, "contracts"), join(KIRO, PLUGIN, "contracts"));
  copyExtra(join(PLUGIN_ROOT, "third_party"), join(KIRO, "third_party"));
  copyExtra(join(PLUGIN_ROOT, "hooks", "qz-platform-guard.json"), join(KIRO, "hooks", "qz-platform-guard.json"));
  copyExtra(join(PLUGIN_ROOT, "hooks", "qz-platform-audit.json"), join(KIRO, "hooks", "qz-platform-audit.json"));
  for (const legacy of ["qz-platform-guard.kiro.hook", "qz-platform-audit.kiro.hook"]) copyExtra(join(PLUGIN_ROOT, "hooks", legacy), join(KIRO, "hooks", legacy)); // Kiro IDE legacy hook format
  // The composer copies tools/ already; make sure the ones the hooks call are present even if it skipped them.
  for (const t of readdirSync(join(PLUGIN_ROOT, "tools"))) copyExtra(join(PLUGIN_ROOT, "tools", t), join(KIRO, "tools", t));

  const wired = wireAgents();
  console.log(`• wired guard (preToolUse) and audit (postToolUse) into ${wired} Kiro CLI agent definition(s)`);

  try { bun("qz-platform-integrity.ts", ["write"]); console.log("• wrote framework integrity manifest"); } catch (e) { console.log(`! integrity manifest not written: ${e instanceof Error ? e.message : e}`); }

  if (before) {
    const after = snapshot();
    const added: string[] = [], modified: string[] = [], removed: string[] = [];
    for (const [rel, h] of after) { if (!before.has(rel)) added.push(rel); else if (before.get(rel) !== h) modified.push(rel); }
    for (const rel of before.keys()) if (!after.has(rel)) removed.push(rel);
    writeFileSync(MANIFEST, JSON.stringify({ plugin: PLUGIN, installedAt: new Date().toISOString(), selectionBefore, added: added.sort(), modified: modified.sort(), removed: removed.sort() }, null, 2) + "\n");
    console.log(`• added ${added.length} file(s), updated ${modified.length}, moved ${removed.length} under ${HARNESS}/ (originals kept for --uninstall)`);
  }
  const drops = [join(PROJECT, "aidlc", "spaces", "default", "intents", ".aidlc-engine", "hooks-health", `plugin-compose-${PLUGIN}.drops`), join(PROJECT, "aidlc", "spaces", "default", "intents", ".aidlc-hooks-health", `plugin-compose-${PLUGIN}.drops`)].find(existsSync) ?? "";
  if (existsSync(drops) && readFileSync(drops, "utf-8").trim()) console.log(`! composer notes:\n${readFileSync(drops, "utf-8")}`);
  console.log("✓ qz-platform installed. Run: bun .kiro/tools/aidlc-utility.ts doctor && bun .kiro/tools/qz-platform-compliance.ts");
}

function uninstall(): void {
  if (!existsSync(MANIFEST)) throw new Error("qz-platform is not installed by this script (no .install-manifest.json).");
  const m = JSON.parse(readFileSync(MANIFEST, "utf-8")) as { added: string[]; modified: string[]; removed?: string[]; selectionBefore: string[] };
  for (const rel of m.added) rmSync(join(PROJECT, rel), { force: true });
  for (const rel of [...m.modified, ...(m.removed ?? [])]) { mkdirSync(dirname(join(PROJECT, rel)), { recursive: true }); cpSync(join(BACKUP, rel), join(PROJECT, rel)); }
  const dirs = [...new Set(m.added.map((r) => dirname(join(PROJECT, r))))].sort((a, b) => b.length - a.length);
  for (const d of dirs) { let cur = d; while (cur.startsWith(KIRO) && cur !== KIRO && existsSync(cur) && readdirSync(cur).length === 0) { rmSync(cur, { recursive: true, force: true }); cur = dirname(cur); } }
  rmSync(BACKUP, { recursive: true, force: true });
  rmSync(MANIFEST, { force: true });
  console.log(`✓ qz-platform removed: ${m.added.length} file(s) deleted, ${m.modified.length + (m.removed?.length ?? 0)} file(s) restored byte-for-byte.`);
}

function status(): void {
  if (!existsSync(MANIFEST)) { console.log("qz-platform: not installed by this script"); return; }
  const m = JSON.parse(readFileSync(MANIFEST, "utf-8"));
  console.log(`qz-platform installed ${m.installedAt}`);
  for (const [k, sym] of [["added", "+"], ["modified", "~"], ["removed", "-"]] as const) { console.log(`${k} (${(m[k] ?? []).length}):`); for (const a of m[k] ?? []) console.log(`  ${sym} ${a}`); }
}

if (import.meta.main) {
  try {
    const a = process.argv.slice(2);
    if (a.includes("--uninstall")) uninstall();
    else if (a.includes("--status")) status();
    else install();
  } catch (e) { console.error(`✗ ${e instanceof Error ? e.message : String(e)}`); process.exit(1); }
}
