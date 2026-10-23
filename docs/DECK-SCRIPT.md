# The 3-slide deck and what to say on each slide

The deck is an animated web page ("Governed AI-DLC Deck"). It has three slides, arrow keys or the on-screen arrows move between them, **Replay animation** restarts the motion on the current slide, and **Speaker notes** opens the script below under the slide. Press **R** to replay and **N** for notes. To send it as a file, open it in Edge and use **Print → Save as PDF**; the PDF keeps the final frame of each animation.

Use the deck **before** the live demo (5 minutes), or on its own with leadership when there is no time for the demo. Each slide below has the same three parts as the operator guide: what to do, what the audience sees, and what to say.

---

## Slide 1 · From a Jira story to a merged pull request

**DO** Open the slide, click **Replay animation**, and start talking as the orange story token leaves the first node.

**THE AUDIENCE SEES** A pipeline in three bands: Inception, Construction, Release. Green nodes are scripts, blue nodes are custom agents, purple squares are people. The AID-5 token moves node to node, lights each one, and pauses at Gate 1, Gate 2 and Merge with a line of text underneath saying why.

**SAY**
"What you are looking at is one story going from Jira to a merged pull request. The method is AWS AI-DLC, exactly as AWS publishes it: Inception, Construction, and the gates in between. What we add is the control around it.

Watch the colours. Green stages are scripts: readiness, sizing, test design, checks, compliance, release. They spend nothing. Blue stages are our custom agents, and a script chose the model for each one based on the size of the story. Purple is a person: the plan is approved by a person, the pull request is approved by a person, and the merge is a click on GitHub."

*(When the token stops at G1)* "It stops here because the agent that wrote the plan is not allowed to approve it."

"The first thing the harness does is refuse a story that is not ready, before any agent starts. That is the cheapest token we save. And Jira moves on its own: To Do, In Progress, In Review, Done."

**IF ASKED** "Can this run on our tools instead of Jira and GitHub?" → "The Jira and GitHub parts are adapters behind one interface. We will build the adapter for your tracker and your source control."

---

## Slide 2 · Enterprise-ready: governance, observability, security

**DO** Open the slide and let the three animations play (about 3 seconds). Point at each column as its animation finishes: left, middle, right.

**THE AUDIENCE SEES** Left: a command `git push origin main` slides toward a guard box and bounces back with "REFUSED · SH-GIT-PUSH". Middle: audit records appear one after another, linked in a chain. Right: an agent typing APPROVE G1 is marked "ignored"; a person typing it is marked "recorded".

**SAY**
"Three things make this safe to put in front of an enterprise.

First, security. Every write, command and hand-off goes through a guard before it runs. Here an agent tries to push to main. The guard refuses it, names the rule, and writes the refusal to the log. The command never executes.

Second, observability. Every decision, hand-off, answer and gate is a record in a hash-chained audit log. Each record carries the hash of the one before it, so nothing can be removed or reordered without breaking the chain. Seven compliance checks read that evidence before a pull request can exist, and the pull request carries the evidence table.

Third, governance. Approvals only come from the person at the keyboard. An agent typing APPROVE is ignored. The person typing it is recorded by name and time. The requester cannot approve, the agent that wrote the code never reviews it, and the merge is a person on GitHub."

**IF ASKED** "What happens if the IDE changes its behaviour?" → "The guard fails closed. Anything it cannot read, it refuses."

---

## Slide 3 · Model selection and tokens

**DO** Open the slide and let the two bars grow before you speak the numbers (about 2 seconds).

**THE AUDIENCE SEES** A long grey bar (no harness, ~233k tokens) and a short orange bar (governed run, ~22k, 96% lower cost), then a strip showing where the saving comes from, and four facts on the right sliding in one by one.

**SAY**
"This is what the control costs, and what it saves. The grey bar is the same story with no harness: every stage on the largest model, the whole repository in context for each agent, and every AWS stage run. The orange bar is our governed run.

The saving comes from four places. Scripts instead of models for eight of the fourteen stages. Packed briefs instead of the whole repository. The smallest capable model per stage. And AWS stages that AWS's own conditions say to skip for a change this size.

Two honest notes. These are estimates: the harness measures every text it hands an agent and divides by 3.8 characters per token; the bill is Kiro credits, and we record those alongside. And the baseline is a model of an unguided run, not a measurement of one. We show the assumptions so a client can challenge them."

**CLOSE** "From a Jira story to a merged pull request: AWS's method, our control, and a person at every decision that matters. We will build this around your tools, your policies and your evidence requirements."

**IF ASKED** "Does each agent really run on the model you name?" → "In the current Kiro IDE, the stages run inside one chat on that chat's model, and the model the router chose is recorded and priced. Kiro cannot yet hand work to a custom sub-agent; when it can, one setting switches it, and each agent runs on its own model."

---

## Where the figures come from

- Tokens: `node harness/run.js tokens` after a rehearsal run of AID-5 (tier S). Totals vary a little between runs.
- The four levers and their shares: the "Where the saving came from" table in the same report.
- "8 of 14 stages as scripts", "7 checks", "7 compliance checks", "4 hooks", "7 custom agents", "5 plugins": counted in the repository (`node harness/run.js tour`).
