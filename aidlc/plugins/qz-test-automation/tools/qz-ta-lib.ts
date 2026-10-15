// qz-ta-lib.ts — shared helpers for the qz-test-automation tools.
// Deterministic only: no model calls, no network. Every tool reads local files and writes local files.

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

export const HERE = dirname(fileURLToPath(import.meta.url));
export const PLUGIN = "qz-test-automation";
export const VERSION = "1.3.0";

// ---------- arguments ----------
export interface Args { _: string[]; [k: string]: string | boolean | string[] }
export function parseArgs(argv: string[]): Args {
  const out: Args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith("--")) { out[key] = next; i++; }
      else out[key] = true;
    } else out._.push(a);
  }
  return out;
}
export function str(a: Args, k: string, d = ""): string { const v = a[k]; return typeof v === "string" ? v : d; }
export function num(a: Args, k: string, d: number): number { const v = a[k]; const n = typeof v === "string" ? Number(v) : NaN; return Number.isFinite(n) ? n : d; }
export function flag(a: Args, k: string): boolean { return a[k] === true || a[k] === "true"; }

// ---------- files ----------
export function readJson<T = any>(file: string): T { return JSON.parse(readFileSync(file, "utf-8")) as T; }
export function tryJson<T = any>(file: string): T | null { try { return readJson<T>(file); } catch { return null; } }
export function writeText(file: string, text: string): string { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, text); return file; }
export function writeJson(file: string, v: unknown): string { return writeText(file, JSON.stringify(v, null, 2) + "\n"); }
export function sha256(text: string | Buffer): string { return createHash("sha256").update(text).digest("hex"); }

export function walk(dir: string, out: string[] = [], skip = /(^|\/)(node_modules|\.git|target|playwright-report|allure-results|allure-report|test-results)(\/|$)/): string[] {
  if (!existsSync(dir)) return out;
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    const rel = p.split(sep).join("/");
    if (skip.test(rel)) continue;
    let st; try { st = statSync(p); } catch { continue; }
    if (st.isDirectory()) walk(p, out, skip); else out.push(p);
  }
  return out;
}

export function globToRegExp(glob: string): RegExp {
  let re = "";
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === "*") {
      if (glob[i + 1] === "*") { re += glob[i + 2] === "/" ? "(?:.*/)?" : ".*"; i += glob[i + 2] === "/" ? 2 : 1; }
      else re += "[^/]*";
    } else if (c === "?") re += "[^/]";
    else if ("\\^$+.()|{}[]".includes(c)) re += "\\" + c;
    else re += c;
  }
  return new RegExp(`^${re}$`);
}
export function matchesAny(path: string, globs: string[]): boolean {
  const p = path.split(sep).join("/");
  return globs.some((g) => globToRegExp(g).test(p));
}

// ---------- workspace ----------
export function projectRoot(start = process.cwd()): string {
  let cur = resolve(start);
  for (;;) {
    if (existsSync(join(cur, ".kiro"))) return cur;
    const up = dirname(cur);
    if (up === cur) return resolve(start);
    cur = up;
  }
}
export function harnessDir(): string {
  const env = process.env.AIDLC_HARNESS_DIR;
  const root = projectRoot();
  return env ? resolve(root, env) : join(root, ".kiro");
}
/** The active intent's record dir, if the AI-DLC engine has one; else null. */
export function activeRecordDir(): string | null {
  const root = projectRoot();
  try {
    const spaceFile = join(root, "aidlc", "active-space");
    const space = existsSync(spaceFile) ? readFileSync(spaceFile, "utf-8").trim() || "default" : "default";
    const intentFile = join(root, "aidlc", "spaces", space, "intents", "active-intent");
    if (!existsSync(intentFile)) return null;
    const intent = readFileSync(intentFile, "utf-8").trim();
    const dir = join(root, "aidlc", "spaces", space, "intents", intent);
    return intent && existsSync(dir) ? dir : null;
  } catch { return null; }
}
/** Where tools write by default: <record>/qz-test-automation/ inside a workflow, else ./qz-ta-out/. */
export function defaultOutDir(a: Args): string {
  const explicit = str(a, "out-dir");
  if (explicit) return resolve(explicit);
  const rec = activeRecordDir();
  return rec ? join(rec, PLUGIN) : resolve("qz-ta-out");
}

// ---------- configuration (default config + team profile) ----------
export type Config = Record<string, any>;
function deepMerge(base: any, over: any): any {
  if (Array.isArray(over) || typeof over !== "object" || over === null) return over;
  const out: any = { ...(typeof base === "object" && base && !Array.isArray(base) ? base : {}) };
  for (const [k, v] of Object.entries(over)) {
    if (k.startsWith("$")) continue;
    out[k] = k in out ? deepMerge(out[k], v) : v;
  }
  return out;
}
function defaultConfigFile(): string | null {
  if (process.env.QZ_TA_CONFIG && existsSync(process.env.QZ_TA_CONFIG)) return resolve(process.env.QZ_TA_CONFIG);
  const candidates = [
    join(harnessDir(), PLUGIN, "config.json"),
    join(HERE, "..", "config", `${PLUGIN}.json`),
    join(HERE, "..", PLUGIN, "config.json"),
  ];
  return candidates.find(existsSync) ?? null;
}
export function findProfile(name?: string): string | null {
  const h = harnessDir();
  if (name) {
    if (existsSync(name)) return resolve(name);
    for (const c of [join(h, name, "qz-ta-profile.json"), join(h, `qz-${name}`, "qz-ta-profile.json")]) if (existsSync(c)) return c;
    return null;
  }
  if (process.env.QZ_TA_PROFILE === "none") return null;
  if (process.env.QZ_TA_PROFILE && existsSync(process.env.QZ_TA_PROFILE)) return resolve(process.env.QZ_TA_PROFILE);
  if (!existsSync(h)) return null;
  for (const d of readdirSync(h).sort()) {
    const f = join(h, d, "qz-ta-profile.json");
    if (existsSync(f)) return f;
  }
  return null;
}
export function loadConfig(a: Args): Config {
  const f = defaultConfigFile();
  let cfg: Config = f ? readJson(f) : {};
  const prof = findProfile(str(a, "profile") || undefined);
  if (str(a, "profile") && !prof) throw new Error(`profile '${str(a, "profile")}' not found`);
  if (prof) cfg = deepMerge(cfg, readJson(prof));
  cfg.$profileFile = prof;
  cfg.$configFile = f;
  return cfg;
}

// ---------- contract validation (reuses the qz-platform validator) ----------
export async function validateContract(file: string, schema?: string): Promise<{ valid: boolean; errors: string[] }> {
  const candidates = [join(HERE, "qz-platform-validate.ts"), join(HERE, "..", "..", "qz-platform", "tools", "qz-platform-validate.ts")];
  const v = candidates.find(existsSync);
  if (!v) return { valid: true, errors: ["qz-platform validator not found; contract not checked"] };
  // Load our schema directly (no QZ_CONTRACTS env: its ':' separator breaks on Windows drive letters).
  const name = schema ?? (file.split(/[\\/]/).pop() ?? "").split(".")[0];
  const sf = [join(harnessDir(), PLUGIN, "contracts"), join(HERE, "..", "contracts")].map((d) => join(d, `${name}.schema.json`)).find(existsSync);
  const mod = await import(v);
  if (!sf) { const r = mod.validateFile(file, schema); return { valid: r.valid, errors: r.errors }; }
  let data: unknown;
  try { data = readJson(file); } catch (e) { return { valid: false, errors: [`not valid JSON: ${e instanceof Error ? e.message : e}`] }; }
  const errors: string[] = mod.validateValue(data, readJson(sf));
  return { valid: errors.length === 0, errors };
}

// ---------- text ----------
const STOP = new Set("a an the and or of to in on for with by is are be as at it this that from into than then when given should must can will user system verify validate check ensure test case".split(" "));
export function normalise(t: string): string { return t.toLowerCase().replace(/[`'"“”‘’]/g, "").replace(/[^a-z0-9@#\-\s]/g, " ").replace(/\s+/g, " ").trim(); }
export function tokens(t: string): string[] { return normalise(t).split(" ").filter((w) => w && !STOP.has(w)); }
export function shingles(t: string, n = 2): Set<string> {
  const w = tokens(t);
  const out = new Set<string>();
  if (w.length < n) { for (const x of w) out.add(x); return out; }
  for (let i = 0; i + n <= w.length; i++) out.add(w.slice(i, i + n).join(" "));
  for (const x of w) out.add(x);
  return out;
}
export function jaccard(a: Set<string>, b: Set<string>): number {
  if (!a.size && !b.size) return 1;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  return inter / (a.size + b.size - inter);
}
export function slug(t: string, max = 60): string { return normalise(t).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, max) || "item"; }
export function camel(t: string): string { const w = normalise(t).replace(/[^a-z0-9 ]/g, " ").split(" ").filter(Boolean); return w.map((x, i) => (i ? x[0].toUpperCase() + x.slice(1) : x)).join("") || "item"; }
export function pascal(t: string): string { const c = camel(t); return c[0].toUpperCase() + c.slice(1); }
export function pad(n: number, w = 3): string { return String(n).padStart(w, "0"); }

// ---------- deterministic randomness ----------
export function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------- output helpers ----------
export function mdTable(head: string[], rows: (string | number)[][]): string {
  const esc = (v: string | number) => String(v ?? "").replace(/\|/g, "\\|").replace(/\n/g, " ");
  return [`| ${head.join(" | ")} |`, `| ${head.map(() => "---").join(" | ")} |`, ...rows.map((r) => `| ${r.map(esc).join(" | ")} |`)].join("\n");
}
export function csvRow(cells: (string | number | undefined | null)[]): string {
  return cells.map((c) => { const s = c === undefined || c === null ? "" : String(c); return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(",");
}
export function rel(p: string): string { return relative(process.cwd(), p).split(sep).join("/") || "."; }
export function nowIso(): string { return new Date().toISOString(); }

export function die(msg: string, code = 2): never { console.error(`✗ ${msg}`); process.exit(code); }
export function requireFile(p: string, what: string): string { if (!p) die(`${what} is required`); if (!existsSync(p)) die(`${what} not found: ${p}`); return resolve(p); }

// ---------- shared model ----------
export interface Step { n: number; action: string; data?: string; expected: string; binding?: { kind: string; symbol: string; file?: string; confidence: number } }
export interface TestCase {
  id: string; title: string; objective: string; type: string; technique: string; level: string; priority: string;
  risk: { score: number; reasons: string[] };
  preconditions: string[]; data: { ref?: string; values: Record<string, unknown> };
  steps: Step[]; cleanup?: string[];
  trace: { acIds: string[]; ruleIds: string[]; parameters: string[] };
  tags: string[]; xrayKey: string;
  automation: { candidate: boolean; score: number; reasons: string[]; specFile?: string; testTitle?: string };
  status: string;
  duplicates?: { ref: string; similarity: number; where?: string }[];
  quality?: { score: number; findings: string[] };
}
export interface CaseSet { workItem: string; version: string; generatedBy: string; generatedAt: string; profile?: string; cases: TestCase[] }

export function priorityFromRisk(score: number): string { return score >= 7 ? "P1" : score >= 5 ? "P2" : score >= 3 ? "P3" : "P4"; }
