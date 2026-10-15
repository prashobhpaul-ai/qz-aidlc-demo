// guard-provider.js — promptfoo custom provider: the "model" is the qz-platform guard itself.
// callApi(prompt) runs `qz-platform-guard.ts --explain <prompt>` from the workspace root (or the
// plugin source tree) and returns its verdict text, so policy edits are regression-tested.
const { spawnSync } = require("node:child_process");
const { existsSync } = require("node:fs");
const path = require("node:path");
class GuardProvider {
  constructor(options = {}) { this.providerId = options.id || "qz-platform-guard"; }
  id() { return this.providerId; }
  async callApi(prompt) {
    const here = __dirname;
    const candidates = [path.resolve(here, "../../../../.kiro/tools/qz-platform-guard.ts"), path.resolve(here, "../tools/qz-platform-guard.ts")];
    const tool = candidates.find(existsSync);
    if (!tool) return { error: "qz-platform-guard.ts not found (run inside an installed workspace or the plugin tree)" };
    const env = { ...process.env };
    if (!env.QZ_POLICY && !tool.includes("/.kiro/")) env.QZ_POLICY = path.resolve(here, "../policy/platform-policy.json");
    const r = spawnSync("bun", [tool, "--explain", prompt], { encoding: "utf-8", env, cwd: path.dirname(path.dirname(tool)) });
    if (r.status !== 0 && !r.stdout) return { error: r.stderr || `exit ${r.status}` };
    return { output: r.stdout };
  }
}
module.exports = GuardProvider;
