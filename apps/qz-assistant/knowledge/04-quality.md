# Quality and checks

## Checks at every step
When the agent edits code, formatting and lint rules run straight away. At commit, secrets are scanned. At the pull request, the full test suite runs with coverage, along with static security analysis and dependency scanning. At merge, branch rules and code owners apply. At release, a software bill of materials is produced and images are scanned and signed. From the pull request onward, the CI pipeline re-runs everything and has the final say.

## Test engineering
Test design is deterministic. From a story, the harness derives the test basis, asks multiple-choice clarifying questions, and designs test cases by technique: acceptance criteria, boundary values, decision tables, all-pairs combinations, state transitions and accessibility. Each case has a priority, tags and an automation score. Skeleton scripts are generated in the suite's own style and an agent fills only the details.

## Traceability of tests
Every acceptance criterion in a work item must be covered by at least one test, and test names start with the criterion id. The coverage report shows the mapping and any gap.

## Readiness check
Before any agent picks up a work item, a readiness check runs. It checks for a user story, at least two testable acceptance criteria in Given, When, Then form, no vague words such as fast or user-friendly, and a named scope. A ticket that fails goes back to the person who wrote it before any credit is spent.
