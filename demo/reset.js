'use strict';

// Puts the demo back to its starting point. A person runs it (the guard refuses it to agents):
//   - not merged: closes the run's pull request, deletes its branch on GitHub, moves local main back to where the run started
//   - merged: adds one commit on main that puts the files back to where the run started ("Undo <KEY> demo run"), signed by
//     the person, and publishes it (fast-forward, never forced). History stays honest: the merge and its undo are both there.
//   - takes back exactly the comments and links the harness added in Jira, and moves the open stories back to To Do
//   - archives the run's records under observability/archive/ (the audit chain is kept: it is the record)

const fs = require('node:fs');
const path = require('node:path');
const c = require('../harness/lib/common');
const scm = require('../harness/lib/scm');
const tracker = require('../harness/lib/tracker');
const audit = require('../harness/lib/audit');
const workitems = require('../harness/lib/workitems');

// Files a person changed outside the app and the run's results (for example new harness files copied in) are kept:
// read before the reset, written back after it, and committed by the next PREP DEMO.
function keepChanges() {
  const out = scm.git(['status', '--porcelain', '-uall']).out.split('\n').filter(Boolean);
  // Each line is "XY path"; the first line can arrive with its leading space trimmed, so strip the status by pattern.
  const files = out.map((l) => l.replace(/^[ MADRCUT?!]{1,2}\s+/, '').replace(/^"|"$/g, '')).map((p) => (p.includes(' -> ') ? p.split(' -> ')[1] : p))
    .filter((p) => !p.startsWith('apps/qz-assistant/') && !p.startsWith('results/') && !p.startsWith('observability/'));
  const saved = [];
  for (const p of files) { try { if (fs.statSync(c.abs(p)).isFile()) saved.push({ p, data: fs.readFileSync(c.abs(p)) }); } catch { /* deleted */ } }
  return saved;
}
function restore(saved) {
  for (const { p, data } of saved) { c.ensureDir(path.dirname(c.abs(p))); fs.writeFileSync(c.abs(p), data); }
  return saved.length;
}

(async () => {
  const lines = [];
  const kept = keepChanges();
  const run = c.activeRun();
  let merged = false;
  let story = null; // the run's story text: a story made live is only in the run's own commit
  if (run) {
    const cfg = scm.gh();
    if (cfg && run.pr) {
      try {
        const pr = await scm.pr(cfg, run.pr.number);
        merged = pr.merged;
        if (merged) lines.push(`PR #${pr.number} was merged on GitHub by ${pr.mergedBy}; its change will be undone on main.`);
        else { await scm.close(cfg, run.pr.number, run.branch); lines.push(`PR #${run.pr.number} closed and ${run.branch} deleted on GitHub.`); }
      } catch (e) { lines.push(`GitHub: ${e.message}`); }
    } else if (cfg && run.branch) {
      try { await scm.close(cfg, 0, run.branch).catch(() => {}); } catch { /* no PR yet */ }
    }
    if (run.workItem && c.exists(run.workItem)) story = { p: run.workItem, data: fs.readFileSync(c.abs(run.workItem)) };
    scm.git(['checkout', '-f', 'main']);
    if (!merged && run.baseSha) { scm.git(['reset', '--hard', run.baseSha]); lines.push(`Local main back at ${run.baseSha.slice(0, 7)}.`); }
    if (run.branch) { scm.git(['branch', '-D', run.branch]); lines.push(`Deleted local branch ${run.branch}.`); }
    scm.git(['clean', '-fdq', '--', 'apps/qz-assistant']);
    const arch = c.ensureDir(path.join(c.OBS, 'archive'));
    try { fs.renameSync(c.runDir(run.runId), path.join(arch, run.runId)); } catch { /* already moved */ }
    // A merged run's results were committed with it and are on main now; only an unmerged run's results are removed.
    if (!merged) { try { fs.rmSync(path.join(c.RESULTS, run.runId), { recursive: true, force: true }); } catch { /* none */ } }
    lines.push(`Run ${run.runId} archived to observability/archive/.`);
  } else {
    scm.git(['checkout', '-f', 'main']);
  }
  // Bring local main up to GitHub's main; after a merged run, undo the run's change with one new commit and publish it.
  const gh = scm.gh();
  if (gh) {
    try {
      const head = scm.syncMain(gh, 'main');
      lines.push(`Local main matches GitHub main (${head.slice(0, 7)}).`);
      // Undo only the run's own merge. If main has moved on since, going back would throw away other people's work.
      const movedOn = merged && run.merge && !head.startsWith(run.merge.sha) && !run.merge.sha.startsWith(head);
      if (movedOn) lines.push(`main has other changes after ${run.key} was merged, so nothing was undone on main.`);
      else if (merged && run.baseSha && !scm.git(['diff', '--quiet', run.baseSha, 'HEAD']).ok) {
        scm.git(['read-tree', '-u', '--reset', run.baseSha]);
        const cm = scm.git(['commit', '-q', '-m', `Undo ${run.key} demo run (reset by ${c.whoAmI()})`, '-m', `Puts main back to ${run.baseSha.slice(0, 7)}, where run ${run.runId} started, so the story can be shown again.`]);
        if (!cm.ok) throw new Error(`undo commit failed: ${cm.err}`);
        lines.push(await scm.publishMain(gh));
        lines.push(`${run.key}'s change undone on main with one new commit; the merge stays in the history.`);
      }
    } catch (e) { lines.push(`GitHub main: ${e.message}`); }
  }
  if (story && !c.exists(story.p)) restore([story]);
  if (restore(kept)) lines.push(`Kept ${kept.length} changed file(s) outside the app (they are committed by PREP DEMO).`);
  c.setState({ activeRun: null });
  // Stories made live by "jira new" (they have an alias) keep their state, except the one this reset is about.
  const open = [...new Set([...workitems.all().filter((w) => !w.labels.includes('done') && !w.alias).map((w) => w.key), ...(run ? [run.key] : [])])];
  for (const key of open) {
    try {
      const n = await tracker.undo(key);
      const t = await tracker.transition(key, 'To Do');
      lines.push(`Jira ${key}: ${n} harness comment(s)/link(s) removed, ${t.ok ? 'To Do' : t.reason}.`);
    } catch (e) { lines.push(`Jira ${key}: ${e.message}`); }
  }
  audit.append('demo.reset', { run: run ? run.runId : null, by: c.whoAmI() });
  lines.push('Done. Type PREP DEMO before the next take.');
  console.log(lines.join('\n'));
})();
