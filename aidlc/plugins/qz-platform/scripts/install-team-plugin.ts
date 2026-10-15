#!/usr/bin/env bun
// install-team-plugin.ts — generic installer for any team plugin that depends on qz-platform.
// Same transaction as qz-platform's installer: snapshot, compose, enable, compose, copy extras
// (policy, contracts, steering, skills, config), refresh the integrity manifest, manifest for uninstall.
//
//   bun aidlc/plugins/qz-platform/scripts/install-team-plugin.ts <plugin>             install (idempotent)
//   bun aidlc/plugins/qz-platform/scripts/install-team-plugin.ts <plugin> --uninstall restore the workspace exactly as it was
//   bun aidlc/plugins/qz-platform/scripts/install-team-plugin.ts <plugin> --status
//
// What install does, in order:
//   1. Snapshots every file under .kiro/ (path + sha256) so uninstall can restore it byte-for-byte.
//   2. Runs the framework's own plugin composer (hooks/compose.ts, the same file the
//      plugins ship): copies stages, scopes, agents, knowledge, sensors and tools into .kiro/,
//      splices the overlays into the core stages between plugin sentinels, recompiles the graph.
//   3. (Scopes are registered by the plugin's overlays' `adds.scopes`.)
//   4. Enables the plugin with the framework's select-plugins (keeps every plugin already enabled),
//      then composes once more: the composer splices overlays only for an enabled plugin.
//   5. Copies the extras the composer has no slot for, no-clobber: skills, steering, contracts,
//      config and the team policy rules the qz-platform guard merges.
//   6. Writes .install-manifest.json (added files, backups of changed files) inside this plugin.

import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const PLUGIN = (process.argv.slice(2).find((a) => !a.startsWith("--")) ?? "").trim();
if (!/^qz-[a-z0-9-]+$/.test(PLUGIN) || PLUGIN === "qz-platform") { console.error("usage: install-team-plugin.ts <qz-plugin-name> [--uninstall|--status]"); process.exit(2); }
const PLUGIN_ROOT = resolve(process.env.AIDLC_PROJECT_DIR ?? process.cwd(), "aidlc", "plugins", PLUGIN);
const PROJECT = resolve(process.env.AIDLC_PROJECT_DIR ?? process.cwd());
const HARNESS = ".kiro";
const KIRO = join(PROJECT, HARNESS);
const MANIFEST = join(PLUGIN_ROOT, ".install-manifest.json");
const BACKUP = join(PLUGIN_ROOT, ".install-backup");

function sha(file: string): string {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}

function walk(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

function snapshot(): Map<string, string> {
  const m = new Map<string, string>();
  for (const f of walk(KIRO)) m.set(relative(PROJECT, f), sha(f));
  return m;
}

function run(cmd: string[], env: Record<string, string> = {}, label = cmd.join(" ")): string {
  const r = spawnSync(cmd[0], cmd.slice(1), {
    cwd: PROJECT,
    encoding: "utf-8",
    env: { ...process.env, AIDLC_HARNESS_DIR: HARNESS, AIDLC_PROJECT_DIR: PROJECT, ...env },
  });
  if (r.status !== 0) throw new Error(`${label} failed (exit ${r.status}): ${(r.stderr || r.stdout || "").slice(0, 1200)}`);
  return r.stdout ?? "";
}

function bun(tool: string, args: string[]): string {
  return run([process.execPath, join(KIRO, "tools", tool), ...args], {}, `${tool} ${args.join(" ")}`);
}

function currentSelection(): string[] {
  try {
    const h = JSON.parse(readFileSync(join(KIRO, "tools", "data", "harness.json"), "utf-8"));
    if (Array.isArray(h.plugins)) return h.plugins;
  } catch { /* fall through */ }
  return ["aidlc"];
}

function copyExtra(src: string, dst: string, added: string[]): void {
  if (!existsSync(src)) return;
  if (statSync(src).isDirectory()) {
    for (const f of walk(src)) {
      const target = join(dst, relative(src, f));
      if (existsSync(target)) continue;
      mkdirSync(dirname(target), { recursive: true });
      cpSync(f, target);
      added.push(relative(PROJECT, target));
    }
  } else if (!existsSync(dst)) {
    mkdirSync(dirname(dst), { recursive: true });
    cpSync(src, dst);
    added.push(relative(PROJECT, dst));
  }
}

// qz-platform keeps a SHA-256 manifest of framework files; composing a plugin changes them on purpose.
function refreshIntegrity(): void {
  if (!existsSync(join(KIRO, "tools", "qz-platform-integrity.ts"))) return;
  try { bun("qz-platform-integrity.ts", ["write"]); console.log("• refreshed the qz-platform integrity manifest"); } catch (e) { console.log(`! integrity manifest not refreshed: ${e instanceof Error ? e.message : e}`); }
}

function install(): void {
  if (!existsSync(join(KIRO, "tools", "aidlc-lib.ts"))) throw new Error(`No AI-DLC harness at ${KIRO}. Run from the project root.`);
  if (!existsSync(join(KIRO, "tools", "qz-platform-guard.ts"))) throw new Error(`${PLUGIN} depends on qz-platform. Run \`bun aidlc/plugins/qz-platform/install.ts\` first.`);
  if (existsSync(MANIFEST)) {
    console.log(`${PLUGIN} is already installed (see --status). Re-running the composer only.`);
  }
  const before = existsSync(MANIFEST) ? null : snapshot();
  if (before) {
    rmSync(BACKUP, { recursive: true, force: true });
    for (const rel of before.keys()) {
      const dst = join(BACKUP, rel);
      mkdirSync(dirname(dst), { recursive: true });
      cpSync(join(PROJECT, rel), dst);
    }
  }
  const selectionBefore = currentSelection();

  // 2. Framework composer
  console.log(`• composing ${PLUGIN} with the framework composer`);
  run([process.execPath, join(PLUGIN_ROOT, "hooks", "compose.ts")], { PLUGIN_ROOT, AIDLC_PLUGIN_ROOT: PLUGIN_ROOT }, "compose");

  // 3. Plugin selection (the scope is registered by the overlays' `adds.scopes`)
  console.log("• enabling the plugin");
  const selection = [...new Set([...selectionBefore, PLUGIN])];
  bun("aidlc-utility.ts", ["select-plugins", selection.join(",")]);
  // The composer splices overlays only for an enabled plugin, so compose once more now.
  run([process.execPath, join(PLUGIN_ROOT, "hooks", "compose.ts")], { PLUGIN_ROOT, AIDLC_PLUGIN_ROOT: PLUGIN_ROOT }, "compose (enabled)");

  // 5. Extras
  const added: string[] = [];
  copyExtra(join(PLUGIN_ROOT, "skills"), join(KIRO, "skills"), added);
  copyExtra(join(PLUGIN_ROOT, "steering"), join(KIRO, "steering"), added);
  copyExtra(join(PLUGIN_ROOT, "contracts"), join(KIRO, PLUGIN, "contracts"), added);
  copyExtra(join(PLUGIN_ROOT, "config", `${PLUGIN}.json`), join(KIRO, PLUGIN, "config.json"), added);
  copyExtra(join(PLUGIN_ROOT, "config", "qz-ta-profile.json"), join(KIRO, PLUGIN, "qz-ta-profile.json"), added); // test-automation team profile
  copyExtra(join(PLUGIN_ROOT, "policy"), join(KIRO, PLUGIN, "policy"), added);

  // 6. Manifest
  if (before) {
    const after = snapshot();
    const addedAll: string[] = [];
    const modified: string[] = [];
    for (const [rel, h] of after) {
      if (!before.has(rel)) addedAll.push(rel);
      else if (before.get(rel) !== h) modified.push(rel);
    }
    writeFileSync(MANIFEST, JSON.stringify({ plugin: PLUGIN, installedAt: new Date().toISOString(), selectionBefore, added: addedAll.sort(), modified: modified.sort() }, null, 2) + "\n");
    console.log(`• added ${addedAll.length} file(s), updated ${modified.length} generated/composed file(s) under .kiro/ (originals kept for --uninstall)`);
  }
  refreshIntegrity();
  const drops = [join(PROJECT, "aidlc", "spaces", "default", "intents", ".aidlc-engine", "hooks-health", `plugin-compose-${PLUGIN}.drops`), join(PROJECT, "aidlc", "spaces", "default", "intents", ".aidlc-hooks-health", `plugin-compose-${PLUGIN}.drops`)].find(existsSync) ?? "";
  const dropText = existsSync(drops) ? readFileSync(drops, "utf-8") : "";
  if (dropText.trim()) console.log(`! composer notes:\n${dropText}`);
  console.log(`✓ ${PLUGIN} installed. Run: bun .kiro/tools/aidlc-utility.ts doctor`);
}

function uninstall(): void {
  if (!existsSync(MANIFEST)) throw new Error(`${PLUGIN} is not installed by this script (no .install-manifest.json).`);
  const m = JSON.parse(readFileSync(MANIFEST, "utf-8")) as { added: string[]; modified: string[]; selectionBefore: string[] };
  for (const rel of m.added) rmSync(join(PROJECT, rel), { force: true });
  for (const rel of m.modified) cpSync(join(BACKUP, rel), join(PROJECT, rel));
  // Remove directories the install created and left empty.
  const dirs = [...new Set(m.added.map((r) => dirname(join(PROJECT, r))))].sort((a, b) => b.length - a.length);
  for (const d of dirs) {
    let cur = d;
    while (cur.startsWith(KIRO) && cur !== KIRO && existsSync(cur) && readdirSync(cur).length === 0) {
      rmSync(cur, { recursive: true, force: true });
      cur = dirname(cur);
    }
  }
  rmSync(BACKUP, { recursive: true, force: true });
  rmSync(MANIFEST, { force: true });
  refreshIntegrity();
  console.log(`✓ ${PLUGIN} removed: ${m.added.length} file(s) deleted, ${m.modified.length} file(s) restored byte-for-byte.`);
}

function status(): void {
  if (!existsSync(MANIFEST)) {
    console.log(`${PLUGIN}: not installed by this script`);
    return;
  }
  const m = JSON.parse(readFileSync(MANIFEST, "utf-8"));
  console.log(`${PLUGIN} installed ${m.installedAt}`);
  console.log(`added (${m.added.length}):`);
  for (const a of m.added) console.log(`  + ${a}`);
  console.log(`updated (${m.modified.length}):`);
  for (const a of m.modified) console.log(`  ~ ${a}`);
}

try {
  const a = process.argv.slice(2);
  if (a.includes("--uninstall")) uninstall();
  else if (a.includes("--status")) status();
  else install();
} catch (e) {
  console.error(`✗ ${e instanceof Error ? e.message : String(e)}`);
  process.exit(1);
}
