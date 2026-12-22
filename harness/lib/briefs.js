'use strict';

// Briefs: what the harness hands an agent for a model stage. A brief packs only what the stage needs (the story or
// requirements, the code areas the router found, the house rules for that kind of work, a digest of the AWS AI-DLC stage)
// instead of the whole repository. Both sizes are measured: the difference is the context-packing saving.

const fs = require('node:fs');
const path = require('node:path');
const c = require('./common');
const stages = require('./stages');
const clarify = require('./clarify');
const extensions = require('./extensions');
const flows = require('./flows');

const APP = 'apps/qz-assistant';

function walk(dir, filter = () => true, out = []) {
  const d = c.abs(dir);
  if (!fs.existsSync(d)) return out;
  for (const n of fs.readdirSync(d)) {
    if (n === 'node_modules' || n.startsWith('.')) continue;
    const p = path.join(d, n);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p, filter, out); else if (filter(p)) out.push(c.rel(p));
  }
  return out;
}

function steeringFiles() {
  const dir = path.join(c.ROOT, '.kiro', 'steering');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((n) => n.endsWith('.md')).map((n) => path.join(dir, n)).filter((p) => /^---[\s\S]*?inclusion:\s*always[\s\S]*?---/m.test(c.readText(p).slice(0, 400))).map(c.rel);
}

function areaFiles(run) {
  const map = c.readJson(path.join(c.ROOT, 'knowledge', 'code-map.json'), { modules: [] });
  const files = new Set();
  for (const m of map.modules) if (run.plan.areas.includes(m.id)) m.files.forEach((f) => files.add(f));
  return [...files].filter((f) => c.exists(f));
}

function awsDigest(slugs) {
  return slugs.map((s) => stages.awsStage(s)).filter(Boolean).map((a) => [
    `- AWS AI-DLC stage \`${a.slug}\` (${a.phase}, ${a.execution === 'ALWAYS' ? 'always runs' : `conditional: ${a.condition}`}). Lead persona in AWS: ${a.lead || '-'}.`,
    `  Its steps, which this stage follows in short form: ${a.steps.slice(0, 12).join(' · ')}.`,
    `  Full text if you need a detail: ${a.file}`,
  ].join('\n')).join('\n');
}

function questionRules(run, stageId) {
  const left = clarify.MAX - clarify.asked(run.runId);
  const qfile = `results/${run.runId}/questions-${stageId}.json`;
  return [
    '## If anything is unclear: ask, do not assume',
    left > 0
      ? [
        `If the story or the requirements leave a behaviour open, or two readings are possible, do not pick one yourself. ${left} question(s) left for this run (max ${clarify.MAX}).`,
        `1. Write the questions to \`${qfile}\` as a JSON list: \`[{"question": "...", "options": ["...", "...", "..."], "why": "one line"}]\`. 2 to 4 options each, short and distinct, the one you recommend first. Fewer, better questions.`,
        `2. Run: \`node harness/run.js ask ${qfile}\``,
        (c.config('model-routing.json').dispatch || 'inline') === 'inline' ? '3. Show the person the question it prints, exactly as printed, and stop. The harness holds every change until they answer, then hands you this stage again with the answers.' : '3. Stop at once and reply exactly: QUESTIONS PENDING. The harness puts the questions to the person one at a time and holds every change until they answer, then hands you this stage again with the answers.',
      ].join('\n')
      : `The ${clarify.MAX}-question limit for this run is reached. Write what is still unknown under "Open questions" with an owner; the person decides at the gate.`,
  ].join('\n');
}

function answersBlock(run) {
  const a = clarify.summary(run.runId);
  if (!a.length) return '';
  return ['## Answers from the person (use them; do not ask these again)', ...a.map((x) => `- Q${x.n}: ${x.question} → **${x.answer}** (${x.by})${x.reason ? `. Why: ${x.reason}` : ''}`)].join('\n');
}

function header(run, st, active) {
  return [
    `# Brief: ${st.title} · ${run.key} ${run.summary}`,
    '',
    `Run ${run.runId} · trace ${run.traceId} · flow ${flows.of(run).name} · tier ${run.tier} · phase ${st.phase}`,
    `Agent: ${active.agent} · model: ${active.model} (${active.size}) · attempt ${active.attempt}`,
    '',
    `## Goal\n${st.purpose}`,
    '',
    '## AWS AI-DLC method for this stage',
    awsDigest(st.aws),
  ].join('\n');
}

const FOOTER = [
  '## House rules',
  '- Change only the files listed under "Write". The guard refuses anything else, and every refusal is recorded.',
  '- No git, no GitHub, no Jira: the harness commits, pushes, opens the pull request and moves the story.',
  '- Never approve a gate or answer a question for the person.',
  '- Every script you write must run without errors: the harness loads, opens or runs each one and sends it back if it fails.',
  '- Do not write or edit the owner line (line 1, "Owner: ... | Timestamp: ..."): the harness puts it there and keeps the time right.',
  '- When you have finished, reply with DONE and two lines: what you produced, and anything the person should know.',
].join('\n');

function build(run, stageId, active, extra = {}) {
  const st = stages.forRun(run, stageId);
  const R = `results/${run.runId}`;
  const wi = run.workItem;
  let read = []; let write = []; let body = []; let full = [];
  const knowledge = walk('knowledge', (p) => p.endsWith('.md'));
  const app = walk(APP, (p) => /\.(js|mjs|html|css|md|json)$/.test(p));

  if (stageId === 'requirements') {
    read = [wi, 'knowledge/templates/requirements.md', 'knowledge/product-context.md', ...areaFiles(run)];
    write = [`${R}/requirements.md`, `${R}/questions-requirements.json`];
    body = [
      '## Write',
      `\`${R}/requirements.md\`, following knowledge/templates/requirements.md exactly: user story; acceptance criteria as numbered lines \`- AC1: Given ..., when ..., then ...\`; scope In/Out; open questions with owners, but only those the person could not settle: ask them first (at most 2 questions). Keep the story's AC numbering where you can.`,
      answersBlock(run),
      questionRules(run, 'requirements'),
    ];
    full = [wi, ...knowledge, ...app, '.kiro/aidlc-common/stages/inception/requirements-analysis.md', '.kiro/aidlc-common/stages/inception/user-stories.md'];
  } else if (stageId === 'design') {
    read = [`${R}/requirements.md`, 'knowledge/coding-conventions.md', ...areaFiles(run)];
    write = [`${R}/design.md`];
    body = ['## Write', `\`${R}/design.md\`: data, rules and interfaces the change needs, and which files change. Short.`, answersBlock(run), questionRules(run, 'design')];
    full = [...knowledge, ...app, '.kiro/aidlc-common/stages/construction/functional-design.md'];
  } else if (stageId === 'build') {
    read = [`${R}/requirements.md`, `${R}/test-cases.md`, 'knowledge/coding-conventions.md', ...areaFiles(run)];
    if (c.exists(`${R}/design.md`)) read.push(`${R}/design.md`);
    write = [`${APP}/public/`, `${APP}/src/`, `${APP}/server.js`, `${APP}/tests/unit/`, `${APP}/tests/api/`];
    const failures = extra.failures ? ['## The checks failed last time: fix exactly these', ...extra.failures.map((f) => `- ${f}`)].join('\n') : '';
    body = [
      '## Write',
      `The change in ${APP} (only under: ${write.join(', ')}), and unit tests for any logic you add in ${APP}/tests/unit/ (node:test, files ending .test.mjs). Name the acceptance criterion a test covers in its title, for example "AC3: ...".`,
      'Keep to the existing structure: conversation state in public/conversation.js (no DOM there), wiring in public/app.js, markup in public/index.html.',
      failures,
      answersBlock(run),
      questionRules(run, 'build'),
    ];
    full = [...knowledge, ...app, `${R}/requirements.md`, `${R}/test-cases.md`, '.kiro/aidlc-common/stages/construction/code-generation.md'];
  } else if (stageId === 'test-finish') {
    const specs = (run.generatedSpecs || []).filter((f) => c.exists(f));
    read = [`${R}/test-cases.md`, ...specs, `${APP}/tests/e2e/pages/assistant.page.js`, 'knowledge/testing-standards.md', `${APP}/public/index.html`];
    write = [`${APP}/tests/e2e/`];
    const failures = extra.failures ? ['## The end-to-end run failed last time: fix exactly these', ...extra.failures.map((f) => `- ${f}`)].join('\n') : '';
    body = [
      '## Write',
      `Complete every \`// QZ-TODO\` step in: ${specs.join(', ')}. Use the page object (add methods to it if a step needs one; no raw selectors in specs). Every test ends with at least one expect. Keep the test titles: they carry the TC and AC ids that trace each criterion.`,
      failures,
      answersBlock(run),
      questionRules(run, 'test-finish'),
    ];
    full = [...knowledge, ...app, `${R}/test-cases.md`, '.kiro/aidlc-common/stages/construction/build-and-test.md'];
  } else if (stageId === 'review') {
    read = [`${R}/requirements.md`, `${R}/diff.patch`, `${R}/test-results.md`, 'knowledge/pr-guidelines.md'];
    write = [`${R}/review-notes.md`, `${R}/pr-description.md`, `${R}/pr-comment.md`];
    body = [
      '## Write (three files, plain human language, as a careful senior engineer would write them)',
      `1. \`${R}/review-notes.md\`: check the diff against each acceptance criterion; list anything missing or risky. If you find a real defect, say so plainly at the top.`,
      `2. \`${R}/pr-description.md\`: the pull request description, following knowledge/pr-guidelines.md (Summary, What changed, How I tested, Notes for the reviewer). No marketing words, no emoji, no repetition of the evidence table (the harness adds that).`,
      `3. \`${R}/pr-comment.md\`: a short comment (3 to 6 sentences) for the reviewer who opens the pull request after it is approved in Kiro: what this change does for the user, what to look at first, and anything you would double-check by hand. Write it the way a teammate would, first person.`,
      answersBlock(run),
    ];
    full = [...knowledge, ...app, ...walk(R, () => true)];
  }
  // A person sent this stage back at a gate: the reason goes first, so the agent fixes exactly that.
  if (extra.failures && !['build', 'test-finish'].includes(stageId)) {
    body.unshift(['## Sent back by a person: change exactly this', ...extra.failures.map((f) => `- ${f}`), 'Keep everything else that was approved or answered.'].join('\n'));
  }
  if (flows.of(run).skip.includes('build')) body.push('## This is a test-only story\nNo product code changes. If a test shows that the product does not do what a criterion says, do not bend the test: write the defect plainly in your output, a person decides.');
  const plugged = extensions.briefLines(stageId);
  if (plugged.length) body.push(['## Added by client plugins', ...plugged.map((l) => `- ${l}`)].join('\n'));
  const brief = [header(run, st, active), '', '## Read (only these; they are enough)', ...read.map((f) => `- ${f}`), '', ...body.filter(Boolean).flatMap((b) => [b, '']), FOOTER].join('\n');
  return { brief, read, write, full: [...new Set(full)].filter((f) => c.exists(f)), steering: steeringFiles(), agentPrompt: `.kiro/agents/${active.agent}.md` };
}

module.exports = { build, steeringFiles, walk, APP };
