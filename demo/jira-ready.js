'use strict';

// Puts the Jira stories in their starting state before a take, so nobody edits Jira by hand (PREP DEMO runs it):
//   - every story in work-items/ exists in Jira and carries the text from its work-item file (rewritten each time)
//   - on the stories shown live (not Done), every comment written by the .env.jira account and every web link is removed,
//     so earlier takes and earlier demo versions leave nothing behind; comments by other people stay
//   - a story labelled done stays Done and is not touched; every other story is put in To Do
// It does nothing while a story is running, so it never undoes a live take.

const c = require('../harness/lib/common');
const tracker = require('../harness/lib/tracker');
const workitems = require('../harness/lib/workitems');

(async () => {
  const say = (s) => console.log(s);
  const run = c.activeRun();
  if (run && run.status === 'running') { say(`Jira left as it is: ${run.key} is running (type RESET DEMO first to start over).`); return; }
  const i = tracker.info();
  say(`Jira: ${i.mode === 'jira-cloud' ? `${i.base}, project ${i.project}` : `local board, because ${tracker.whyLocal()}`}`);
  for (const wi of workitems.all()) {
    try {
      const want = wi.labels.includes('done') ? 'Done' : 'To Do';
      if (want === 'Done' || wi.alias) { // a story made live by "jira new" that was finished stays finished
        const now = await tracker.get(wi.key).catch(() => null);
        if (now && now.status === 'Done') { say(`  ${wi.key}: Done · left as it is`); continue; }
      }
      const e = await tracker.ensure(wi);
      let removed = 0;
      if (want === 'To Do') { const r = await tracker.cleanStory(wi.key); removed = r.comments + r.links; } else removed = await tracker.undo(wi.key);
      const cur = await tracker.get(wi.key);
      const t = cur && cur.status === want ? { ok: true } : await tracker.transition(wi.key, want);
      say(`  ${wi.key}: ${t.ok ? want : t.reason} · text ${e.action}${removed ? ` · ${removed} old comment(s)/link(s) removed` : ' · no old comments'}`);
    } catch (err) { say(`  ${wi.key}: FAILED ${err.message}`); process.exitCode = 1; }
  }
})();
