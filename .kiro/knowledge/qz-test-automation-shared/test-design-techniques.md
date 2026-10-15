# Test design techniques the system applies

`design` applies each technique the test basis supports. The technique name is on every case, so a reviewer can see why the case exists.

| Technique | From | Produces | Notes |
|---|---|---|---|
| criterion-positive / criterion-negative | each acceptance criterion | one case per criterion, steps from Given/When/Then | Negative when the criterion is about refusal or error |
| equivalence-partitioning | each parameter | one data-driven case for the invalid classes (missing, null, empty, wrong type, outside list, too long, bad format) and one for every allowed value | Invalid classes depend on type, required, list, length and pattern |
| boundary-value-analysis | numeric limits | accept-at-boundaries (min, min+step, max-step, max) and reject-outside (min-step, max+step) | Inclusive or exclusive limit decides the values; unconfirmed limits become questions |
| decision-table | `## Decision table` rows | one case per rule row | Conditions → outcome |
| all-pairs | 3+ enumerated or boolean inputs | one data-driven case whose rows cover every pair of values | Typically 40–80% fewer rows than all combinations |
| state-transition / -invalid | `## States` transitions | one case per transition, one refusal per final state | |
| authorisation-matrix | each authenticated endpoint | the profile's auth checks (for example 401 no token, 403 expired, 404 invalid endpoint) | |
| use-case-flow | 2+ positive criteria | one end-to-end happy path | Always P1 |
| differential-parity | criteria that say "same as the current system", or profile `design.parity` | compare current and new implementation for the same inputs | |
| accessibility-checklist | each screen | keyboard order, labels, announced errors | Manual by default |
| agent:<name> | the designer agent | business scenarios and risks rules cannot derive | Must trace and pass quality |

Level choice: API for logic, calculation and data-driven checks when the story has an API; UI for screen behaviour; parity for replacement of existing behaviour. A team profile can change the patterns.

Priority comes from risk: likelihood × impact from the `## Risks` section and the profile's keyword areas (money, security, integration, compliance), plus one for boundary and negative paths. 7–9 is P1, 5–6 P2, 3–4 P3, below P4.
