'use strict';

// The QualiZeal stage map: how a Jira story moves through AWS AI-DLC's Inception and Construction phases inside the
// harness. Each QZ stage names the AWS AI-DLC stage(s) it carries out, and whether a script (command), an agent
// (model) or a person (human) does it. Command stages cost no model tokens: that is the first efficiency lever.

const path = require('node:path');
const c = require('./common');
const flows = require('./flows');

const STAGES = [
  { id: 'intake', phase: 'Inception', mode: 'command', title: 'Intake and readiness', aws: ['workspace-detection', 'practices-discovery'],
    purpose: 'Pull the story from Jira and check it against the Definition of Ready. A story that is not ready goes back with questions before any agent runs.' },
  { id: 'route', phase: 'Inception', mode: 'command', title: 'Sizing, model routing and plan', aws: ['delivery-planning', 'units-generation'],
    purpose: 'Score complexity, pick the tier, choose the agent and model for each stage, decide which AWS stages run or skip, create the feature branch.' },
  { id: 'requirements', phase: 'Inception', mode: 'model', role: 'analyst', title: 'Requirements', aws: ['requirements-analysis', 'user-stories'],
    purpose: 'Turn the story into structured requirements: user story, Given/When/Then acceptance criteria, scope. Ask the person about anything unclear, one multiple-choice question at a time.' },
  { id: 'design', phase: 'Inception', mode: 'model', role: 'architect', title: 'Functional design', aws: ['functional-design', 'domain-design', 'contract-design'], minTier: 'M',
    purpose: 'Design data, rules and interfaces for changes that need it. Skipped for small changes.' },
  { id: 'G1', phase: 'Inception', mode: 'human', gate: 'G1', title: 'Gate 1: plan approval', aws: ['approval-handoff'],
    purpose: 'A person approves the requirements and plan before any code is written. The agent that wrote them cannot approve them.' },
  { id: 'test-design', phase: 'Construction', mode: 'command', title: 'Test design', aws: ['build-and-test'],
    purpose: 'Design test cases from the acceptance criteria before code exists, with a traceability matrix.' },
  { id: 'build', phase: 'Construction', mode: 'model', role: 'developer', title: 'Build', aws: ['code-generation'],
    purpose: 'Write the change and its unit tests on the feature branch.' },
  { id: 'checks', phase: 'Construction', mode: 'command', title: 'Scripted checks', aws: ['build-and-test'],
    purpose: 'Format, lint, secrets, unit tests, coverage, criteria traced, policy scan. Failures go back to the agent with a retry budget.' },
  { id: 'test-scripts', phase: 'Construction', mode: 'command', title: 'Test script skeletons', aws: ['build-and-test'],
    purpose: 'Generate end-to-end spec skeletons from the test cases, on the page-object framework.' },
  { id: 'test-finish', phase: 'Construction', mode: 'model', role: 'automation', title: 'Test automation', aws: ['build-and-test'],
    purpose: 'Complete the generated specs so they are maintainable tests, not throwaway scripts.' },
  { id: 'test-run', phase: 'Construction', mode: 'command', title: 'Test run', aws: ['build-and-test'],
    purpose: 'Run unit, API and end-to-end tests in a real browser.' },
  { id: 'review', phase: 'Construction', mode: 'model', role: 'reviewer', title: 'Review and PR write-up', aws: ['code-generation'],
    purpose: 'Review the diff against the requirements and write the pull request description and the reviewer comment in plain, human language.' },
  { id: 'compliance', phase: 'Construction', mode: 'command', title: 'Compliance and pull request', aws: ['ci-pipeline'],
    purpose: 'Prove compliance by code, commit the work, push the feature branch and open the pull request on GitHub. Jira moves to In Review.' },
  { id: 'G2', phase: 'Construction', mode: 'human', gate: 'G2', title: 'Gate 2: merge approval', aws: ['approval-handoff'],
    purpose: 'A person approves in the chat. The harness seals exactly what was approved and posts the agent\'s summary and the approval on the pull request. A person merges on GitHub.' },
  { id: 'release', phase: 'Release', mode: 'command', title: 'Release and close', aws: ['deployment-pipeline'],
    purpose: 'After a person merged on GitHub: tag the release, close the Jira story, post the run summary with tokens on the pull request.' },
];

const TIER_ORDER = { S: 1, M: 2, L: 3 };
const byId = (id) => STAGES.find((s) => s.id === id) || null;

// The stages a run of a given tier executes, in order.
function planFor(tier, flow = flows.get()) {
  return STAGES.filter((s) => !flow.skip.includes(s.id) && (flow.always.includes(s.id) || !s.minTier || TIER_ORDER[tier] >= TIER_ORDER[s.minTier])).map((s) => s.id);
}
// A stage as a run's flow names it.
const forRun = (run, id) => { const s = byId(id); return s && flows.dress(s, flows.of(run)); };

// ---------- reading AWS AI-DLC's own stage files ----------
const AWS_DIR = path.join(c.ROOT, '.claude', 'aidlc-common', 'stages');
const AWS_PHASE_DIRS = ['initialization', 'ideation', 'inception', 'construction', 'operation'];

function awsStage(slug) {
  for (const dir of AWS_PHASE_DIRS) {
    const file = path.join(AWS_DIR, dir, `${slug}.md`);
    const text = c.readText(file);
    if (!text) continue;
    const fm = (text.match(/^---\n([\s\S]*?)\n---/) || [])[1] || '';
    const field = (k) => ((fm.match(new RegExp(`^${k}:\\s*(.*)$`, 'm')) || [])[1] || '').trim();
    const headings = (text.match(/^### .+$/gm) || []).map((h) => h.replace(/^###\s+/, ''));
    return { slug, phase: field('phase') || dir, execution: field('execution') || 'ALWAYS', condition: field('condition'), lead: field('lead_agent'), file: c.rel(file), steps: headings };
  }
  return null;
}

// The AWS stages of the two phases this demo covers, with what the QZ harness does with each.
const AWS_INCEPTION = ['workspace-detection', 'reverse-engineering', 'practices-discovery', 'requirements-analysis', 'user-stories', 'domain-design', 'contract-design', 'refined-mockups', 'delivery-planning', 'units-generation'];
const AWS_CONSTRUCTION = ['functional-design', 'nfr-requirements', 'nfr-design', 'infrastructure-design', 'code-generation', 'build-and-test', 'ci-pipeline'];

// What happens to each AWS stage for a story, given its tier and risk flags. Reasons quote AWS's own condition text.
function awsPlan(tier, flags = {}, flow = flows.get()) {
  const decide = (slug) => {
    const a = awsStage(slug) || { slug, execution: 'ALWAYS', condition: '' };
    const qz = STAGES.filter((s) => s.aws.includes(slug)).map((s) => s.id);
    let action = 'run';
    let why = '';
    const conditional = a.execution !== 'ALWAYS';
    if (slug === 'workspace-detection') { action = 'script'; why = 'Done by the intake script: no model needed.'; }
    else if (slug === 'reverse-engineering' || slug === 'practices-discovery') { action = 'script'; why = 'Answered by the knowledge plane (knowledge/ and the code map), indexed once, no model per story.'; }
    else if (slug === 'delivery-planning' || slug === 'units-generation') { action = 'script'; why = tier === 'L' ? 'Deterministic plan; large stories are split into units by the router.' : 'One unit of work: the router plans it, no model needed.'; }
    else if (slug === 'user-stories') { action = 'fold'; why = 'Single persona and one story: folded into Requirements.'; }
    else if (slug === 'domain-design' || slug === 'contract-design' || slug === 'refined-mockups') {
      action = TIER_ORDER[tier] >= 2 && slug !== 'refined-mockups' ? 'run' : 'skip';
      why = action === 'skip' ? `AWS condition not met for a tier ${tier} change: ${a.condition || 'conditional stage'}` : 'Carried out in Functional design.';
    } else if (slug === 'functional-design') {
      action = TIER_ORDER[tier] >= 2 ? 'run' : 'skip';
      why = action === 'skip' ? `AWS: "${a.condition}"` : 'Runs as the Functional design stage.';
    } else if (slug.startsWith('nfr-') || slug === 'infrastructure-design') {
      action = flags.nfr || tier === 'L' ? 'run' : 'skip';
      why = action === 'skip' ? `No performance, security or infrastructure change in this story. AWS: "${a.condition || 'conditional'}"` : 'Risk flags in the story require it.';
    } else if (slug === 'ci-pipeline') { action = 'script'; why = 'The repository\'s GitHub Actions governance workflow runs on the pull request.'; }
    else { action = 'run'; why = conditional ? a.condition : 'AWS: always executes.'; }
    // A flow can leave our stage out, or always run it, whatever the tier says.
    if (action === 'run' && qz.length && qz.every((id) => flow.skip.includes(id))) { action = 'skip'; why = `Not part of the ${flow.name} flow.`; }
    if (action === 'skip' && slug === 'functional-design' && flow.always.includes('design')) { action = 'run'; why = `Always runs in the ${flow.name} flow.`; }
    return { slug, phase: a.phase, execution: a.execution, action, why, qz, file: a.file };
  };
  return { inception: AWS_INCEPTION.map(decide), construction: AWS_CONSTRUCTION.map(decide) };
}

module.exports = { STAGES, byId, forRun, planFor, awsStage, awsPlan, TIER_ORDER };
