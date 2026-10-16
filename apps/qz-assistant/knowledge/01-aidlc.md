# AI-DLC

## What is AI-DLC
AI-DLC is the AI-driven development lifecycle. It is an open-source method from AWS that structures AI-assisted software delivery into phases and stages, with a human approval gate after each stage. QualiZeal uses it as the working method and adds a harness on top.

## Phases of AI-DLC
AI-DLC has three working phases: Inception, Construction and Operations. Inception captures intent, requirements and design. Construction builds, tests and reviews the change. Operations covers deployment, observability and incident response. Initialization comes before Inception and sets up the workspace.

## Approval gates
An approval gate is the point where a person reads what the agents produced and decides whether the work continues. The agents cannot pass a gate on their own. In the QualiZeal setup there are two main gates: G1 after the plan and requirements, and G2 to approve the merge request the harness opens. After G2 a person merges, and the harness tags the release.

## Scopes
A scope decides which stages run. Express and poc run a short path for small items, mvp runs most stages without operations, and enterprise runs the full compliance, security and operations set. The QualiZeal router picks the scope from the work item's complexity.
