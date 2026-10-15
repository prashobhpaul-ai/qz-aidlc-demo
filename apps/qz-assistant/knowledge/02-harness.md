# The QualiZeal harness

## What is the harness
The harness is the layer between the AI agents and your delivery systems. Nothing an agent does reaches your repositories, pipelines or tickets directly. Every action passes through the harness, where it is checked against policy, tested and recorded. The model proposes; the harness proves; people decide.

## Tool tiers
Every tool call goes through one gate with four tiers. Tier 0 is read only, such as code, documents and tickets. Tier 1 is changes inside the agent's own sandbox, such as editing files and running builds. Tier 2 touches shared systems, such as opening a pull request. Tier 3 is production and anything that cannot be undone, such as deploying, merging or deleting, and it always stops and waits for a person.

## Trace id
Every change carries one trace id from the work item to the plan, the commit, the pull request and the release. Each handoff and each tool call is recorded with that id, so a question about why a line of code exists can be answered in minutes.

## Separation of duties
Nobody approves their own work. The person who asks for a change, the agent that writes it and the person who approves it must be three different identities. The harness refuses an approval from the requester or from an agent identity.

## Handoffs and results
Every stage writes one handoff record to the observability folder: what came in, what went out, which checks ran, which model was used and what is next. The deliverables themselves, such as code, test cases, scripts and reports, go to the results folder. Both carry the same trace id.

## Knowledge records
Agents can find knowledge records by id, tag or scope, but they cannot rewrite them. When an agent learns something worth keeping, it can only propose a record. A person reviews the proposal and accepts it by moving it into the records folder.
