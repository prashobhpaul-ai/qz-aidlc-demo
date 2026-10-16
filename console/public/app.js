// QualiZeal AI-DLC Console. Plain JS, polls the harness's records every 2 seconds.
'use strict';

const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const time = (iso) => (iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '');
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const BOT = 'qualizeal-harness';

const ui = { view: 'run', run: null, follow: true, viewing: null, issue: null, mr: null, mrTab: 'overview', S: null, jira: null, mrs: null, lastStatus: {}, name: '' };
try { ui.name = localStorage.getItem('qz-console-name') || ''; } catch { /* storage off */ }

const STEPS = [
  { id: 'intake', label: 'Intake' },
  { id: 'plan', label: 'Plan' },
  { id: 'build', label: 'Build' },
  { id: 'verify', label: 'Verify' },
  { id: 'approve', label: 'Approve & merge' },
  { id: 'release', label: 'Release & evidence' },
];

// ---------- data ----------
async function getJSON(u) { const r = await fetch(u, { cache: 'no-store' }); return r.json(); }
async function post(u, body) { const r = await fetch(u, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); return r.json(); }

async function refresh() {
  try {
    const [S, jira, mrs] = await Promise.all([getJSON(`/api/state${ui.run ? `?run=${encodeURIComponent(ui.run)}` : ''}`), getJSON('/api/jira'), getJSON('/api/mrs')]);
    if (!ui.run && S.run) ui.run = S.run.runId;
    if (S.active && ui.lastActive && S.active !== ui.lastActive && ui.run === ui.lastActive) { ui.run = S.active; ui.follow = true; return refresh(); }
    ui.lastActive = S.active;
    ui.S = S; ui.jira = jira; ui.mrs = mrs;
    $('#live').textContent = '● Live';
    render();
  } catch { $('#live').textContent = '○ Offline'; }
}

// ---------- derived run state ----------
function derive(S) {
  const st = S.stages || {};
  const g = S.gates || {};
  const done = (id) => st[id] && st[id].status === 'done';
  const planStage = (id) => (S.plan ? S.plan.stages.find((x) => x.id === id) : null);
  const skipped = (id) => planStage(id) && planStage(id).mode === 'skipped';
  const ok = (id) => done(id) || skipped(id) || !planStage(id);
  const ready = !S.readiness || S.readiness.ready;
  const mr = S.mr && S.mr.run === S.run.runId ? S.mr : (S.mr && S.mr.replayed ? S.mr : null);
  const merged = mr && mr.status === 'merged';
  const steps = {
    intake: !ready ? 'blocked' : done('route') ? 'done' : 'todo',
    plan: done('requirements') && g.G1 ? 'done' : 'todo',
    build: ok('design') && done('build') ? 'done' : 'todo',
    verify: ['checks', 'test-design', 'test-scripts', 'test-finish', 'test-run', 'review', 'compliance'].every(ok) ? 'done' : (['checks', 'test-run', 'compliance'].some((id) => st[id] && st[id].status === 'failed') ? 'blocked' : 'todo'),
    approve: g.G2 && (!S.run.scm && !mr ? true : merged) ? 'done' : 'todo',
    release: done('handoff') ? 'done' : 'todo',
  };
  if (!ready) for (const k of ['plan', 'build', 'verify', 'approve', 'release']) steps[k] = 'todo';
  const current = STEPS.find((s) => steps[s.id] !== 'done');
  let status = 'queued';
  if (!ready) status = 'returned';
  else if (steps.release === 'done') status = mr ? 'released' : 'complete';
  else if (merged) status = 'merged';
  else if (g.G2) status = 'ready to merge';
  else if (steps.verify === 'done' || (done('requirements') && !g.G1)) status = 'awaiting human';
  else if (steps.build === 'done') status = 'verifying';
  else if (done('route')) status = 'running';
  return { steps, current: current ? current.id : 'release', status, ready, mr, merged, done, skipped, g, st };
}

// ---------- render ----------
function render() {
  const S = ui.S;
  $('#who').textContent = S.whoAmI || '';
  if (!ui.name) ui.name = S.whoAmI || '';
  renderRunSelect(S);
  if (!S.run) { $('#subtitle').textContent = 'No run yet. Start one from Kiro: Run node harness/run.js start WI-202'; $('#stepBody').innerHTML = '<p class="muted">No run yet.</p>'; caption('Intake', 'Waiting for a work item.'); return; }
  const D = derive(S);
  const issue = S.issue;
  $('#subtitle').textContent = `Run ${S.run.runId} · ${issue ? `${issue.key} ${issue.summary}` : S.run.workItem} · trace ${S.run.traceId}`;
  renderChips(D);
  if (ui.view === 'run') renderRun(S, D);
  if (ui.view === 'jira') renderJira();
  if (ui.view === 'mr') renderMRs();
  captionFor(S, D);
}

function renderRunSelect(S) {
  const sel = $('#runSelect');
  const opts = (S.runs || []).map((r) => `<option value="${esc(r.runId)}"${r.runId === (S.run && S.run.runId) ? ' selected' : ''}>${esc(r.runId)}${r.runId === S.active ? ' (active)' : ''}${r.ready ? '' : ' (returned)'}</option>`).join('');
  if (sel.dataset.v !== opts) { sel.innerHTML = opts; sel.dataset.v = opts; }
}

function renderChips(D) {
  const names = ['queued', 'running', 'verifying', 'awaiting human', 'ready to merge', 'merged', 'released'];
  const cur = D.status === 'returned' ? null : D.status === 'complete' ? 'released' : D.status;
  $('#chips').innerHTML = (D.status === 'returned' ? '<span class="chip bad">returned to product owner</span>' : '') + names.map((n) => `<span class="chip${n === cur ? (n === 'awaiting human' ? ' warn' : ' on') : ''}">${n}</span>`).join('');
}

function renderRun(S, D) {
  if (ui.follow || !ui.viewing) ui.viewing = D.current;
  $('#stepper').innerHTML = STEPS.map((s, i) => {
    const state = D.steps[s.id] === 'done' ? 'done' : D.steps[s.id] === 'blocked' ? 'blocked' : s.id === D.current ? 'current' : '';
    return `<li class="step ${state}${ui.viewing === s.id ? ' viewing' : ''}" data-step="${s.id}"><span class="n">${state === 'done' ? '✓' : state === 'blocked' ? '!' : i + 1}</span>${s.label}</li>`;
  }).join('');
  const body = { intake: stepIntake, plan: stepPlan, build: stepBuild, verify: stepVerify, approve: stepApprove, release: stepRelease }[ui.viewing](S, D);
  const keep = document.activeElement && document.activeElement.id === 'name' ? document.activeElement.value : null;
  if ($('#stepBody').dataset.html !== body) {
    $('#stepBody').innerHTML = body; $('#stepBody').dataset.html = body;
    if (keep !== null && $('#name')) { $('#name').value = keep; $('#name').focus(); }
    if (ui.viewing === 'build') loadDiffPreview(S, D);
  }
  renderComponents(S, D);
  renderMetrics(S, D);
}

const dot = (ok, label = ok ? '✓' : '✕') => `<span class="dot ${ok === null ? 'wait' : ok ? 'ok' : 'no'}">${ok === null ? '' : label}</span>`;
const hand = (S, stage) => [...S.handoffs].reverse().find((h) => h.stage === stage);

function storyCard(issue) {
  if (!issue) return '';
  return `<div class="box story">
    <div class="meta">${esc(issue.key)} · ${esc(issue.type || 'Story')} · Priority ${esc(issue.priority || 'Medium')} · Reporter ${esc(issue.reporter || '-')} · <span class="tag ${issue.status === 'Done' ? 'green' : issue.status === 'To Do' ? 'grey' : ''}">${esc(issue.status)}</span></div>
    <h3>${esc(issue.summary)}</h3>
    <div>${esc(issue.description)}</div>
    ${issue.acceptanceCriteria && issue.acceptanceCriteria.length ? `<ul class="ac">${issue.acceptanceCriteria.map((a) => `<li><b>${esc(a.id)}</b>${esc(a.text)}</li>`).join('')}</ul>` : ''}
    <div class="muted small" style="margin-top:8px">Pulled from Jira through the work-tracker adapter (${esc(issue.adapter)}).</div>
  </div>`;
}

function stepIntake(S, D) {
  const r = S.readiness || { checks: [] };
  const blockers = r.checks.filter((x) => !x.ok);
  return `<h2>Intake and readiness ${S.issue ? `<span class="tag">${esc(S.issue.key)}</span>` : ''}</h2>
    ${storyCard(S.issue)}
    <div class="grid2">
      <div class="box"><h4>Readiness check</h4><ul class="checklist">${r.checks.map((x) => `<li>${dot(x.ok, x.ok ? '✓' : '✕')}<span>${esc(x.id.replace(/-/g, ' '))}</span><span class="d">${esc(x.ok ? 'ok' : 'missing')}</span></li>`).join('')}</ul></div>
      ${D.ready ? `<div class="box green"><h4>Accepted</h4><p>Ready for agents: ${esc((r.checks.find((x) => x.id === 'acceptance-criteria') || {}).detail || '')}. No agent time was spent deciding this; the check is a script.</p>${S.run.scm ? `<p>Feature branch <span class="branch">${esc(S.run.scm.branch)}</span> created from ${esc(S.run.scm.base)}.</p>` : ''}${S.issue ? `<p>Jira ${esc(S.issue.key)} moved to <b>In Progress</b> by the harness.</p>` : ''}</div>`
    : `<div class="box red"><h4>Returned to product owner</h4><ol>${blockers.map((b) => `<li>${esc(b.detail)}</li>`).join('')}</ol><p class="small">Posted as a comment on the Jira story. No agent ran, no credits spent.</p></div>`}
    </div>`;
}

function stepPlan(S, D) {
  if (!S.plan) return '<h2>Plan</h2><p class="muted">Not routed: the story did not pass readiness.</p>';
  const p = S.plan;
  const req = hand(S, 'requirements');
  const g1 = S.gates.G1;
  const reqDone = D.done('requirements');
  return `<h2>Plan <span class="tag">tier ${esc(p.complexity.tier)} · ${esc(p.complexity.points)} points</span></h2>
    <div class="box"><h4>Routing decided by a script, not a model</h4>
      <div class="row" style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">${p.complexity.signals.map((x) => `<span class="tag grey">${esc(x.id)} +${esc(x.points)}</span>`).join('')}</div>
      <table class="t"><thead><tr><th>Stage</th><th>Runs as</th><th>Model</th></tr></thead><tbody>${p.stages.map((x) => `<tr><td>${esc(x.id)}</td><td>${x.mode === 'model' ? `agent ${esc(x.agent)}` : x.mode === 'skipped' ? '<span class="muted">skipped at this tier</span>' : 'script (no credits)'}</td><td>${x.model ? esc(x.model) : '-'}</td></tr>`).join('')}</tbody></table>
      <p class="small muted">${esc(p.summary.commandStages)} script stages, ${esc(p.summary.modelStages)} model stages. Estimate ${esc(p.summary.estimatedCredits)} credits against about ${esc(p.summary.allModelPathEstimate)} if every stage used a model.</p>
    </div>
    ${req ? `<div class="box"><h4>Requirements <span class="tag grey">${esc(req.by)} · ${esc(req.model || '')}</span></h4><p>${esc(req.summary)}</p>${S.requirements ? `<pre class="code req">${esc(S.requirements)}</pre>` : ''}</div>` : '<div class="box"><h4>Requirements</h4><p class="muted">The analyst agent is turning the story into requirements and acceptance criteria…</p></div>'}
    ${gateBox('G1', 'Human gate: plan approval', 'A person approves the plan before any code is written.', g1, reqDone)}`;
}

function gateBox(id, title, why, g, ready) {
  if (g) return `<div class="box green"><h4>${esc(title)} ✓</h4><p>Approved by <b>${esc(g.approvedBy)}</b> at ${esc(time(g.approvedAt))}. Requester ${esc(g.requester)}, agent qz-agent, approver ${esc(g.approvedBy)}: three different identities.</p></div>`;
  if (!ready) return `<div class="box"><h4>${esc(title)}</h4><p class="muted">${esc(why)} Opens when the stage before it is done.</p></div>`;
  return `<div class="box amber"><h4>${esc(title)} <span class="tag amber">waiting for a person</span></h4><p>${esc(why)} Type <b>APPROVE ${id}</b> in the Kiro chat, or approve here. The agent cannot approve; the guard blocks it.</p>
    <div class="gate"><input id="name" placeholder="Your name" value="${esc(ui.name)}"><button class="btn green" data-approve="${id}">Approve ${id}</button></div><div id="actionResult" class="result"></div></div>`;
}

function stepBuild(S, D) {
  const b = hand(S, 'build');
  const des = hand(S, 'design');
  const files = S.mr && S.mr.run === S.run.runId ? S.mr.files : S.workingChanges;
  return `<h2>Build ${b ? `<span class="tag grey">${esc(b.by)} · ${esc(b.model)}</span>` : ''}</h2>
    <div class="grid4" style="margin-bottom:12px">
      <div class="kv"><div class="k">Branch</div><div class="v" style="font-size:13px;font-family:var(--mono)">${esc(S.run.scm ? S.run.scm.branch : 'reference build')}</div></div>
      <div class="kv"><div class="k">Workspace</div><div class="v" style="font-size:14px">${esc(S.run.app || '-')}</div></div>
      <div class="kv"><div class="k">Allowed paths</div><div class="v" style="font-size:14px">app + results only</div></div>
      <div class="kv"><div class="k">Data</div><div class="v" style="font-size:14px">synthetic only</div></div>
    </div>
    ${des ? `<div class="box"><h4>Design</h4><p>${esc(des.summary)}</p></div>` : D.skipped('design') ? '<p class="muted small">Design skipped at this tier: the story is small enough to build straight from the criteria.</p>' : ''}
    ${b ? `<div class="box"><h4>The coding agent wrote the change and its tests</h4><p>${esc(b.summary)}</p></div>` : `<div class="box"><h4>Build</h4><p class="muted">${S.gates.G1 ? 'The developer agent is writing the code and unit tests on the feature branch. The files appear below as it works.' : 'Waiting for G1, then the developer agent writes the code and unit tests on the feature branch.'}</p></div>`}
    ${files && files.length ? `<div class="box"><h4>Changed files</h4><ul class="files">${files.map((f) => `<li><span>${esc(f.path)}</span><span><span class="plus">+${f.additions}</span> <span class="minus">−${f.deletions}</span></span></li>`).join('')}</ul></div>` : ''}
    <div id="diffPreview"></div>`;
}

async function loadDiffPreview(S) {
  const mine = S.mr && S.mr.run === S.run.runId;
  if (!S.run.scm && !(S.mr && S.mr.replayed)) return;
  const text = mine ? await (await fetch(`/api/mr/${S.mr.id}/diff`)).text() : S.run.scm ? await (await fetch(`/api/workdiff?run=${encodeURIComponent(S.run.runId)}`)).text() : '';
  if (!text.trim() || !$('#diffPreview')) return;
  $('#diffPreview').innerHTML = `<div class="box"><h4>Code the agent wrote</h4>${diffHtml(text, 160)}</div>`;
}

function diffHtml(text, maxLines = 4000) {
  const lines = text.split('\n').filter((l) => !/^(index |new file mode|deleted file mode|similarity|rename )/.test(l));
  const out = [];
  for (const l of lines.slice(0, maxLines)) {
    if (l.startsWith('diff --git')) out.push(`<div class="file">${esc(l.replace(/^diff --git a\/(\S+) b\/.*/, '$1'))}</div>`);
    else if (l.startsWith('+++') || l.startsWith('---') || l === 'new file') continue;
    else if (l.startsWith('@@')) out.push(`<div class="hunk">${esc(l)}</div>`);
    else if (l.startsWith('+')) out.push(`<div class="add">${esc(l)}</div>`);
    else if (l.startsWith('-')) out.push(`<div class="del">${esc(l)}</div>`);
    else out.push(`<div>${esc(l)}</div>`);
  }
  if (lines.length > maxLines) out.push(`<div class="hunk">… ${lines.length - maxLines} more lines (see Merge requests → Changes)</div>`);
  return `<div class="diff">${out.join('')}</div>`;
}

function stepVerify(S, D) {
  const ck = S.checks;
  const tr = S.testRun;
  const td = S.testDesign;
  const st = D.st;
  const rung = (n, name, ok, detail, skip) => `<div class="rung ${skip ? 'skip' : ok === null ? '' : ok ? 'ok' : 'no'}"><b>${n}. ${esc(name)}</b><span>${esc(detail)}</span></div>`;
  const has = (id) => st[id];
  const rows = [
    rung(1, 'Format', ck ? ck.format.length === 0 : null, ck ? `${ck.format.length} findings` : 'pending'),
    rung(2, 'Lint', ck ? !ck.lint.some((x) => x.severity === 'critical') : null, ck ? `${ck.lint.length} findings` : 'pending'),
    rung(3, 'Secrets', ck ? ck.secrets.length === 0 : null, ck ? `${ck.secrets.length} hits` : 'pending'),
    rung(4, 'Unit tests', ck ? ck.unit.failed === 0 : null, ck ? `${ck.unit.passed} of ${ck.unit.total} passed` : 'pending'),
    rung(5, 'Coverage', ck ? ck.unit.coverage >= 80 : null, ck ? `${ck.unit.coverage}% (floor 80)` : 'pending'),
    rung(6, 'Criteria traced', ck ? ck.traceability.missing.length === 0 : null, ck ? `${ck.traceability.covered.length}/${ck.traceability.criteria.length} to tests` : 'pending'),
    rung(7, 'Policy scan', ck ? ck.policyDiff.ok : null, ck ? 'diff scanned' : 'pending'),
    rung(8, 'Test design', has('test-design') ? st['test-design'].status === 'done' : null, td ? `${(S.testCases || []).length} cases, ${td.coverage ? td.coverage.acCoveredPct : 100}% AC` : 'pending'),
    rung(9, 'Test scripts', has('test-finish') ? st['test-finish'].status === 'done' : null, has('test-finish') ? 'skeletons completed' : has('test-scripts') ? 'skeletons generated' : 'pending'),
    rung(10, 'End to end', tr ? tr.e2e.ran ? tr.e2e.ok : true : null, tr ? (tr.e2e.ran ? `${tr.e2e.expected} passed in a real browser` : 'not run') : 'pending'),
    rung(11, 'Review', D.skipped('review') ? null : has('review') ? st.review.status === 'done' : null, D.skipped('review') ? 'skipped at tier S' : has('review') ? (hand(S, 'review') || {}).summary || 'done' : 'pending', D.skipped('review')),
    rung(12, 'Compliance', has('compliance') ? st.compliance.status === 'done' : null, has('compliance') ? 'audit chain, duties, guardrails' : 'pending'),
  ];
  const fails = S.handoffs.filter((h) => ['checks', 'test-run', 'compliance'].includes(h.stage) && h.status === 'failed');
  return `<h2>Verification ladder <span class="tag">scripts judge the agent's work</span></h2>
    <div class="ladder">${rows.join('')}</div>
    ${fails.length ? `<div class="box red"><h4>Sent back ${fails.length} time(s)</h4>${fails.map((f) => `<p>${esc(f.stage)}: ${esc(f.summary)}</p>`).join('')}<p class="small">The harness sends the exact failures back to the agent, within a retry budget of 2.</p></div>` : ''}
    ${(S.testCases || []).length ? `<div class="box"><h4>Test cases designed from the story (no model)</h4><table class="t"><thead><tr><th>ID</th><th>Title</th><th>Type</th><th>Level</th><th>Automated</th></tr></thead><tbody>${S.testCases.map((x) => `<tr><td>${esc(x.id)}</td><td>${esc(x.title)}</td><td>${esc(x.type)}</td><td>${esc(x.level)}</td><td>${x.automated ? '<span class="tag green">yes</span>' : '<span class="tag grey">manual</span>'}</td></tr>`).join('')}</tbody></table></div>` : ''}`;
}

function stepApprove(S, D) {
  const mr = D.mr;
  const g2 = S.gates.G2;
  const compliance = D.done('compliance');
  if (!mr && !S.run.scm) return `<h2>Human gate: release approval</h2>${gateBox('G2', 'G2', 'A person approves after compliance.', g2, compliance)}`;
  if (!mr) return `<h2>Human gate: merge approval</h2><div class="box"><p class="muted">The harness opens the merge request once every check, the test run and compliance pass.</p></div>`;
  const passed = (mr.checks || []).filter((x) => x.ok).length;
  return `<h2>Human gate: merge approval <span class="tag amber">Engineering lead</span></h2>
    ${mrSummary(mr, S, D)}
    <div class="box"><ul class="checklist">
      <li>${dot(true)}<span>Acceptance criteria ${esc((S.issue && S.issue.acceptanceCriteria || []).map((a) => a.id).join(', '))} traced to tests</span></li>
      <li>${dot(true)}<span>Evidence attached for every check (${passed} of ${(mr.checks || []).length})</span></li>
      <li><span class="dot lock">🔒</span><span style="color:var(--red);font-weight:600">The agent has no permission to approve or merge</span></li>
    </ul></div>
    ${mrActions(mr, g2)}`;
}

function mrSummary(mr, S) {
  return `<div class="box"><h4>Merge request ${esc(mr.id)}: ${esc(mr.title.replace(/^[^:]+:\s*/, ''))} ${statusTag(mr)}</h4>
    <p class="small muted">${esc(mr.author)} wants to merge <span class="branch">${esc(mr.source)}</span> into <span class="branch">${esc(mr.target)}</span>${mr.replayed ? ' · reference replay' : ''}</p>
    <div class="grid4">
      <div class="kv"><div class="k">Changes</div><div class="v">${mr.files.length} files, +${mr.additions} −${mr.deletions}</div></div>
      <div class="kv"><div class="k">Checks</div><div class="v">${(mr.checks || []).filter((x) => x.ok).length} of ${(mr.checks || []).length} passed</div></div>
      <div class="kv"><div class="k">Fix loops</div><div class="v">${S ? S.metrics.fixLoops : 0}</div></div>
      <div class="kv"><div class="k">Risk tier</div><div class="v">${esc(S && S.plan ? S.plan.complexity.tier : '-')}</div></div>
    </div></div>`;
}
const statusTag = (mr) => `<span class="tag ${mr.status === 'merged' ? 'green' : 'amber'}">${mr.status === 'merged' ? 'Merged' : mr.approvals.length ? 'Approved' : 'Open'}</span>`;

function mrActions(mr, g2) {
  if (mr.status === 'merged') return `<div class="box green"><h4>Merged ✓</h4><p>Merged into ${esc(mr.target)} by <b>${esc(mr.mergedBy)}</b> at ${esc(time(mr.mergedAt))}${mr.mergeSha && mr.mergeSha !== 'reference' ? ` (commit <code>${esc(mr.mergeSha)}</code>)` : ''}. Approved by ${esc(mr.approvals.map((a) => a.by).join(', '))}.</p></div>`;
  if (!g2) return `<div class="box amber"><h4>Waiting for a person to approve</h4><p>Type <b>APPROVE G2</b> in the Kiro chat, or approve here.</p><div class="gate"><input id="name" placeholder="Your name" value="${esc(ui.name)}"><button class="btn green" data-approve="G2">Approve</button><button class="btn" disabled>Merge</button></div><div id="actionResult" class="result"></div></div>`;
  return `<div class="box green"><h4>✓ Approved by ${esc(g2.approvedBy)}. Ready to merge.</h4><p>Merge here, or type <b>MERGE ${esc(mr.id)}</b> in the Kiro chat.</p><div class="gate"><input id="name" placeholder="Your name" value="${esc(ui.name)}"><button class="btn green" data-merge="${esc(mr.id)}">Merge ${esc(mr.id)}</button></div><div id="actionResult" class="result"></div></div>`;
}

function stepRelease(S, D) {
  const mr = D.mr;
  const rel = mr && mr.release;
  const comp = hand(S, 'compliance');
  const audit = comp && comp.checks.find((x) => x.name === 'audit chain');
  return `<h2>Release and evidence ${rel ? `<span class="tag green">${esc(rel.version)}</span>` : ''}</h2>
    ${rel ? `<div class="box green"><h4>Released ${esc(rel.version)}</h4><p>Tag on ${esc(rel.sha)} from ${esc(rel.mr)}, ${esc(rel.environment)}. Jira ${esc(rel.issue)} moved to <b>Done</b> by the harness.</p></div>`
      : D.merged ? '<div class="box amber"><h4>Merged. Release pending</h4><p>Next: the handoff stage tags the release, writes the release notes and closes the story. Ask Kiro to finish the run.</p><button class="btn" data-release="1">Finish the run now</button><div id="actionResult" class="result"></div></div>'
      : '<div class="box"><p class="muted">Released after a person merges.</p></div>'}
    ${audit ? `<div class="box ${audit.ok ? 'green' : 'red'}"><h4>Cross-checked with the audit chain ${audit.ok ? '✓' : '✕'}</h4><p class="small">${esc(audit.detail)}. Nothing the agent did is missing from the log.</p></div>` : ''}
    <div class="box"><h4>Evidence ledger <span class="tag grey">observability/${esc(S.run.runId)}/handoffs</span></h4>
      <ul class="ledger">${S.handoffs.map((h) => `<li><span class="seq">${String(h.seq).padStart(2, '0')}</span><span><b>${esc(h.stage)}</b> ${h.status === 'done' || h.status === 'approved' ? '' : `<span class="tag ${h.status === 'failed' || h.status === 'blocked' ? 'red' : 'grey'}">${esc(h.status)}</span>`} <span class="muted">${esc(h.by)}${h.model ? ` · ${esc(h.model)}` : ''}</span><br><span class="small">${esc(h.summary)}</span></span><span class="when">${esc(time(h.at))}</span></li>`).join('')}</ul>
      <p class="small muted">Deliverables in results/${esc(S.run.runId)}/ · one trace id ${esc(S.run.traceId)} across both folders.</p>
    </div>`;
}

// ---------- side panel ----------
function renderComponents(S, D) {
  const s = D.steps;
  const on = { intake: true, plan: s.intake === 'done' && D.ready, build: s.plan === 'done', verify: s.build === 'done', approve: s.verify === 'done', release: s.approve === 'done' };
  const nowStep = D.current;
  const groups = [
    ['Harness', [
      ['Intake and readiness', 'intake', 'script'], ['Model router', 'intake', S.plan ? `tier ${S.plan.complexity.tier}` : ''], ['Knowledge plane', 'plan', 'rules v1'], ['Tool plane (guard)', 'plan', 'every call'],
      ['Run controller', 'build', 'retry ≤ 2'], ['Verification ladder', 'verify', '12 rungs'], ['Human gates', 'approve', 'G1, G2, merge'], ['Evidence ledger', 'release', 'signed chain']]],
    ['Integrations', [['Jira adapter', 'intake', 'local'], ['Source-control adapter', 'build', 'git']]],
    ['Execution layer', [['Feature branch workspace', 'build', ''], ['Short-lived credentials', 'build', 'task scope'], ['Data boundary', 'build', 'synthetic']]],
    ['Model layer', [['Model gateway (Kiro)', 'plan', 'pinned per tier']]],
  ];
  $('#components').innerHTML = groups.map(([g, items]) => `<div class="comp-group">${g}</div>${items.map(([name, step, note]) => `<div class="comp ${step === nowStep && D.status !== 'released' ? 'now' : on[step] ? 'on' : ''}"><i></i>${esc(name)}<em>${on[step] ? esc(note) : ''}</em></div>`).join('')}`).join('');
}

function renderMetrics(S) {
  const m = S.metrics;
  const kv = (k, v) => `<div class="kv"><div class="k">${k}</div><div class="v">${v}</div></div>`;
  $('#metrics').innerHTML = [
    kv('Run time', mmss(m.runSeconds)), kv('Model stages', `${m.modelStages}`), kv('Credits (est.)', `${m.estimatedCredits}${m.actualCredits !== null ? ` / ${m.actualCredits}` : ''}`),
    kv('Fix loops', m.fixLoops), kv('Human decisions', m.humanDecisions), kv('Client data used', m.clientData),
  ].join('') + `<div class="muted small" style="grid-column:1/-1">All-model path for the same story: about ${m.allModelPath} credits.</div>`;
}

// ---------- caption ----------
function caption(badge, text, kind = '') { $('#capBadge').textContent = badge; $('#capBadge').className = `badge ${kind}`; $('#capText').textContent = text; }
function captionFor(S, D) {
  const g = S.gates;
  const mr = D.mr;
  if (!D.ready) return caption('Intake', 'It is not ready, so the harness sends the questions back to the product owner. No agent time spent.', 'bad');
  if (D.steps.release === 'done') return caption('Evidence', mr && mr.release ? `Released ${mr.release.version}. Jira is Done. Every step is recorded and cross-checked against the audit log.` : 'Run complete. Every step is recorded and cross-checked against the audit log.', 'done');
  if (D.merged) return caption('Release', `Merged by ${mr.mergedBy}. The harness tags the release and closes the Jira story.`);
  if (g.G2 && mr) return caption('Human gate', `Approved by ${g.G2.approvedBy}. A person merges ${mr.id}; the agent cannot.`, 'human');
  if (D.done('compliance')) return caption('Human gate', mr ? `The harness opened ${mr.id}. The agent cannot merge. An engineering lead reviews the evidence and approves.` : 'Compliance passed. A person approves the release.', 'human');
  if (D.done('requirements') && !g.G1) return caption('Human gate', 'A person approves the plan before any code is written.', 'human');
  const failed = ['checks', 'test-run', 'compliance'].find((id) => D.st[id] && D.st[id].status === 'failed');
  if (failed) return caption('Verify', `The ${failed} stage sent the work back with the exact failures; the agent fixes them within the retry budget.`, 'bad');
  if (D.done('build')) return caption('Verify', 'Scripts check the agent\'s work: format, lint, secrets, tests, coverage, traceability, policy, a real browser.');
  if (g.G1) return caption('Build', 'The coding agent writes the change and its tests on the feature branch. Any coding agent can sit here.');
  if (D.done('route')) return caption('Plan', `Story pulled from Jira and routed to tier ${S.plan.complexity.tier}. The analyst agent turns it into requirements and acceptance criteria.`);
  return caption('Intake', 'A new story arrives from Jira. The harness checks it is ready before any agent starts.');
}

// ---------- Jira ----------
function renderJira() {
  const j = ui.jira;
  if (!j) return;
  $('#jiraTitle').textContent = `${j.project ? j.project.key : ''} board`;
  $('#jiraSub').textContent = j.mode === 'cloud' ? `Jira Cloud · ${j.site} · read and moved by the harness through the work-tracker adapter; people approve.` : 'Work tracker · Jira adapter (local stand-in). The harness reads stories and moves them; people approve.';
  const cols = ['To Do', 'In Progress', 'In Review', 'Done'];
  const colOf = (i) => { const n = String(i.status).toLowerCase(); if (/review|qa|testing/.test(n)) return 'In Review'; if (i.statusCategory === 'done' || /done|closed|resolved/.test(n)) return 'Done'; if (i.statusCategory === 'indeterminate' || /progress|doing|develop/.test(n)) return 'In Progress'; return 'To Do'; };
  const html = cols.map((col) => `<div class="col"><h4>${col} (${j.issues.filter((i) => colOf(i) === col).length})</h4>${j.issues.filter((i) => colOf(i) === col).map((i) => {
    const moved = ui.lastStatus[i.key] && ui.lastStatus[i.key] !== i.status;
    return `<div class="ticket${ui.issue === i.key ? ' sel' : ''}${moved ? ' flash' : ''}" data-issue="${esc(i.key)}"><div class="s">${esc(i.summary)}</div><div class="m"><span class="key">${esc(i.key)}</span><span>${esc(i.priority || '')}${i.links && i.links.mergeRequest ? ` · ${esc(i.links.mergeRequest)}` : ''}${i.links && i.links.release ? ` · ${esc(i.links.release)}` : ''}</span></div></div>`;
  }).join('')}</div>`).join('');
  for (const i of j.issues) ui.lastStatus[i.key] = i.status;
  if ($('#board').dataset.html !== html) { $('#board').innerHTML = html; $('#board').dataset.html = html; }
  const issue = j.issues.find((i) => i.key === ui.issue);
  $('.jira').classList.toggle('wide', !issue);
  $('#issue').hidden = !issue;
  if (!issue) return;
  const links = issue.links || {};
  const ih = `<div class="muted small">${esc(issue.key)} · ${esc(issue.type)} · reporter ${esc(issue.reporter)} · assignee ${esc(issue.assignee || 'unassigned')}</div>
    <h3>${esc(issue.summary)}</h3>
    ${issue.url ? `<p class="small"><a href="${esc(issue.url)}" target="_blank" rel="noopener">Open ${esc(issue.key)} in Jira ↗</a></p>` : ''}
    <div class="row"><span class="tag ${issue.status === 'Done' ? 'green' : issue.status === 'To Do' ? 'grey' : ''}">${esc(issue.status)}</span><span class="tag grey">${esc(issue.priority)}</span>${(issue.labels || []).map((l) => `<span class="tag grey">${esc(l)}</span>`).join('')}</div>
    <p>${esc(issue.description)}</p>
    ${issue.acceptanceCriteria.length ? `<h4 style="font-size:14px">Acceptance criteria</h4><ul class="ac">${issue.acceptanceCriteria.map((a) => `<li><b>${esc(a.id)}</b>${esc(a.text)}</li>`).join('')}</ul>` : ''}
    ${Object.keys(links).length ? `<h4 style="font-size:14px;margin-top:12px">Development</h4><ul class="files" style="font-family:inherit">${links.branch ? `<li><span>Branch</span><span class="branch">${esc(links.branch)}</span></li>` : ''}${links.mergeRequest ? `<li><span>Merge request</span><a href="#" data-goto-mr="${esc(links.mergeRequest)}">${esc(links.mergeRequest)}</a></li>` : ''}${links.release ? `<li><span>Release</span><span class="tag green">${esc(links.release)}</span></li>` : ''}${links.run ? `<li><span>Harness run</span><span class="small">${esc(links.run)}</span></li>` : ''}</ul>` : ''}
    <h4 style="font-size:14px;margin-top:12px">Activity</h4>
    <ul class="activity">${[...(issue.comments || [])].reverse().map((cm) => `<li><span class="by ${cm.by === BOT ? 'bot' : ''}">${esc(cm.by === BOT ? 'QualiZeal harness' : cm.by)}</span><span class="when">${esc(new Date(cm.at).toLocaleString())}</span><br>${esc(cm.text)}</li>`).join('') || '<li class="muted">No activity yet.</li>'}</ul>`;
  if ($('#issue').dataset.html !== ih) { $('#issue').innerHTML = ih; $('#issue').dataset.html = ih; }
}

// ---------- merge requests ----------
function renderMRs() {
  const db = ui.mrs;
  if (!db) return;
  const list = [...db.mergeRequests].sort((a, b) => b.iid - a.iid);
  if (!ui.mr && list[0]) ui.mr = list[0].id;
  const lh = list.map((m) => `<li class="${ui.mr === m.id ? 'sel' : ''}" data-mr="${esc(m.id)}"><div class="t">${esc(m.id)} ${statusTag(m)}</div><div class="small">${esc(m.title)}</div><div class="small muted">${esc(m.source)} → ${esc(m.target)}</div></li>`).join('') || '<li class="muted">No merge requests yet. The harness opens one when a run passes compliance.</li>';
  if ($('#mrList').dataset.html !== lh) { $('#mrList').innerHTML = lh; $('#mrList').dataset.html = lh; }
  const mr = list.find((m) => m.id === ui.mr);
  if (!mr) return;
  const runState = ui.S && ui.S.run && ui.S.run.runId === mr.run ? ui.S : null;
  const g2 = runState ? runState.gates.G2 : (mr.approvals[0] ? { approvedBy: mr.approvals[0].by } : null);
  const head = `<h2>${esc(mr.title)}</h2>
    <p class="muted small">${statusTag(mr)} &nbsp;<b>${esc(mr.author)}</b> ${mr.status === 'merged' ? 'merged' : 'wants to merge'} ${mr.commits ? mr.commits.length : 0} commit(s) from <span class="branch">${esc(mr.source)}</span> into <span class="branch">${esc(mr.target)}</span> · opened ${esc(new Date(mr.createdAt).toLocaleString())}${mr.replayed ? ' · reference replay' : ''}</p>
    <div class="subtabs"><button class="subtab ${ui.mrTab === 'overview' ? 'active' : ''}" data-mrtab="overview">Overview</button><button class="subtab ${ui.mrTab === 'changes' ? 'active' : ''}" data-mrtab="changes">Changes (${mr.files.length})</button><button class="subtab ${ui.mrTab === 'commits' ? 'active' : ''}" data-mrtab="commits">Commits</button></div>`;
  let body = '';
  if (ui.mrTab === 'overview') {
    body = `<div class="grid2"><div class="box"><h4>Pipeline checks</h4><ul class="checklist">${(mr.checks || []).map((x) => `<li>${dot(x.ok)}<span>${esc(x.name)}</span><span class="d">${x.ok ? 'passed' : 'failed'}</span></li>`).join('')}</ul></div>
      <div class="box"><h4>Approvals</h4><ul class="checklist">${mr.approvals.map((a) => `<li>${dot(true)}<span>${esc(a.by)}</span><span class="d">${esc(time(a.at))}</span></li>`).join('') || '<li><span class="dot wait"></span><span class="muted">Waiting for an engineering lead</span></li>'}
      <li><span class="dot lock">🔒</span><span style="color:var(--red)">${esc(mr.author)} cannot approve or merge</span></li></ul></div></div>
      <div class="box"><h4>Linked</h4><p>Jira <b>${esc(mr.issue)}</b> · harness run ${esc(mr.run)} · trace ${esc(mr.traceId || '')}</p></div>
      ${mrActions(mr, g2)}${mr.release ? `<div class="box green"><h4>Released ${esc(mr.release.version)}</h4><p>Tagged by ${esc(mr.release.by)} at ${esc(time(mr.release.at))}.</p></div>` : ''}`;
  } else if (ui.mrTab === 'commits') {
    body = `<table class="t"><thead><tr><th>Commit</th><th>Author</th><th>Message</th></tr></thead><tbody>${(mr.commits || []).map((x) => `<tr><td><code>${esc(x.sha)}</code></td><td>${esc(x.author)}</td><td>${esc(x.subject)}</td></tr>`).join('')}</tbody></table>`;
  } else body = `<ul class="files" style="margin-bottom:10px">${mr.files.map((f) => `<li><span>${esc(f.path)}</span><span><span class="plus">+${f.additions}</span> <span class="minus">−${f.deletions}</span></span></li>`).join('')}</ul><div id="mrDiff"><p class="muted">Loading diff…</p></div>`;
  const html = head + body;
  const keep = document.activeElement && document.activeElement.id === 'name' ? document.activeElement.value : null;
  if ($('#mrDetail').dataset.html !== html) {
    $('#mrDetail').innerHTML = html; $('#mrDetail').dataset.html = html;
    if (keep !== null && $('#name')) { $('#name').value = keep; $('#name').focus(); }
    if (ui.mrTab === 'changes') fetch(`/api/mr/${mr.id}/diff`).then((r) => r.text()).then((t) => { if ($('#mrDiff')) $('#mrDiff').innerHTML = mr.replayed ? `<div class="box">${esc(t)}</div>` : diffHtml(t); });
  }
}

// ---------- events ----------
document.addEventListener('click', async (e) => {
  const t = e.target.closest('[data-view],[data-step],[data-issue],[data-mr],[data-mrtab],[data-approve],[data-merge],[data-release],[data-goto-mr]');
  if (!t) return;
  if (t.dataset.view) {
    ui.view = t.dataset.view;
    document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b.dataset.view === ui.view));
    for (const v of ['run', 'jira', 'mr']) $(`#view-${v}`).hidden = v !== ui.view;
    document.querySelectorAll('[data-html]').forEach((n) => { n.dataset.html = ''; });
    return render();
  }
  if (t.dataset.step) { ui.viewing = t.dataset.step; ui.follow = ui.viewing === derive(ui.S).current; $('#stepBody').dataset.html = ''; return render(); }
  if (t.dataset.issue) { ui.issue = ui.issue === t.dataset.issue ? null : t.dataset.issue; $('#issue').dataset.html = ''; return render(); }
  if (t.dataset.mr) { ui.mr = t.dataset.mr; ui.mrTab = 'overview'; return render(); }
  if (t.dataset.gotoMr) { e.preventDefault(); ui.mr = t.dataset.gotoMr; ui.mrTab = 'overview'; return document.querySelector('[data-view="mr"]').click(); }
  if (t.dataset.mrtab) { ui.mrTab = t.dataset.mrtab; return render(); }
  const name = ($('#name') && $('#name').value.trim()) || '';
  const result = (r) => { const el = $('#actionResult'); if (el) { el.textContent = r.out; el.className = `result ${r.ok ? 'good' : 'bad'}`; } };
  if (t.dataset.approve || t.dataset.merge) {
    if (!name) return result({ ok: false, out: 'Type your name first: approvals and merges are recorded against a person.' });
    ui.name = name; try { localStorage.setItem('qz-console-name', name); } catch { /* storage off */ }
    t.disabled = true;
    const r = t.dataset.approve ? await post('/api/gate', { gate: t.dataset.approve, by: name }) : await post('/api/merge', { mr: t.dataset.merge, by: name });
    result(r);
    if (r.ok) { document.querySelectorAll('[data-html]').forEach((n) => { n.dataset.html = ''; }); setTimeout(refresh, 300); } else t.disabled = false;
  }
  if (t.dataset.release) { t.disabled = true; const r = await post('/api/release', {}); result(r); setTimeout(refresh, 300); }
});

$('#runSelect').addEventListener('change', (e) => { ui.run = e.target.value; ui.follow = true; document.querySelectorAll('[data-html]').forEach((n) => { n.dataset.html = ''; }); refresh(); });

// Links from Jira (remote links) open the right view: #mr=MR-2
const hm = location.hash.match(/^#mr=(MR-\d+)/);
if (hm) { ui.mr = hm[1]; setTimeout(() => document.querySelector('[data-view="mr"]').click(), 0); }
refresh();
setInterval(() => { if (!(document.activeElement && document.activeElement.id === 'name')) refresh(); }, 2000);
