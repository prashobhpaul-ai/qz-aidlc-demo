#!/usr/bin/env bun
// qz-platform-integrity.ts — SHA-256 manifest of the framework files agents must not change.
//   bun qz-platform-integrity.ts write    (after install/upgrade, by a person or CI)
//   bun qz-platform-integrity.ts check    exit 1 and list changed/added/removed files
// Manifest: <harness>/qz-platform/integrity.json. Covered: hooks, agents, steering, settings,
// tools, aidlc-common, skills/aidlc, qz-platform/policy, AGENTS.md, org.md.
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(process.env.AIDLC_PROJECT_DIR ?? process.cwd());
const H = process.env.AIDLC_HARNESS_DIR ?? ".kiro";
const COVER = ["hooks", "agents", "steering", "settings", "tools", "aidlc-common", "skills/aidlc", "qz-platform/policy"].map((p) => join(ROOT, H, p)).concat([join(ROOT, "AGENTS.md"), join(ROOT, "aidlc", "spaces", "default", "memory", "org.md")]);
const SKIP = /(^|\/)(data\/(stage-graph|scope-grid|harness)\.json|.*\.drops)$/;
const manifestFile = () => join(ROOT, H, "qz-platform", "integrity.json");
async function sha(f: string) { return [...new Uint8Array(await crypto.subtle.digest("SHA-256", readFileSync(f)))].map((b) => b.toString(16).padStart(2, "0")).join(""); }
function walk(d: string, out: string[] = []): string[] { if (!existsSync(d)) return out; if (statSync(d).isFile()) { out.push(d); return out; } for (const n of readdirSync(d)) { const p = join(d, n); statSync(p).isDirectory() ? walk(p, out) : out.push(p); } return out; }
export async function snapshot(): Promise<Record<string, string>> {
  const m: Record<string, string> = {};
  for (const c of COVER) for (const f of walk(c)) { const rel = relative(ROOT, f).replace(/\\/g, "/"); if (!SKIP.test(rel)) m[rel] = await sha(f); }
  return m;
}
async function main(): Promise<number> {
  const cmd = process.argv[2];
  if (cmd === "write") { const m = await snapshot(); writeFileSync(manifestFile(), JSON.stringify({ writtenAt: new Date().toISOString(), files: m }, null, 2) + "\n"); process.stdout.write(`integrity manifest: ${Object.keys(m).length} file(s)\n`); return 0; }
  if (cmd === "check") {
    if (!existsSync(manifestFile())) { process.stdout.write("no integrity manifest yet (run write)\n"); return 0; }
    const old = JSON.parse(readFileSync(manifestFile(), "utf-8")).files as Record<string, string>; const now = await snapshot();
    const changed = Object.keys(now).filter((k) => old[k] && old[k] !== now[k]), added = Object.keys(now).filter((k) => !old[k]), removed = Object.keys(old).filter((k) => !now[k]);
    for (const k of changed) process.stdout.write(`CHANGED ${k}\n`); for (const k of added) process.stdout.write(`ADDED   ${k}\n`); for (const k of removed) process.stdout.write(`REMOVED ${k}\n`);
    const bad = changed.length + added.length + removed.length;
    process.stdout.write(bad ? `integrity: ${bad} difference(s) against the manifest\n` : `integrity ok: ${Object.keys(now).length} file(s) unchanged\n`);
    return bad ? 1 : 0;
  }
  process.stderr.write("usage: qz-platform-integrity.ts <write|check>\n"); return 2;
}
if (import.meta.main) process.exit(await main());
