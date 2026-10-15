# Suites — WI-201

Related existing tests found: 4. Flaky tests held out: none. Manual cases (run by a person): 8.

## WI-201 smoke (smoke)

Fast confidence after every deploy: P1 cases for this work item plus related smoke tests the suite already has.

Members 1 · estimated 0.3 min · budget 15 min

```
npx playwright test --grep "WI-201"
```

| Ref | Source | Level | Priority | Why |
| --- | --- | --- | --- | --- |
| WI-201 | existing | api | P1 | related (2 shared words) |

## WI-201 regression (regression)

Everything approved for this work item plus every related existing test.

Members 6 · estimated 1.8 min

```
npx playwright test --project=api --grep "The API returns 400 with error code VALIDATION_FAILED when calls POST /api/chat |The last 50 turns are returned with time, question, whether it was answered and " && npx playwright test --grep "WI-201"
```

| Ref | Source | Level | Priority | Why |
| --- | --- | --- | --- | --- |
| TC-WI-201-002 | new | api | P2 | approved case |
| TC-WI-201-007 | new | api | P3 | approved case |
| WI-201 | existing | api | P1 | related (2 shared words) |
| WI-201 | existing | api | P3 | related (2 shared words) |
| WI-201 | existing | api | P3 | related (2 shared words) |
| WI-201 | existing | api | P3 | related (4 shared words) |

## WI-201 risk (risk)

Highest-risk tests first (risk score from the test basis and failure history); run first when time is short.

Members 6 · estimated 1.8 min

```
npx playwright test --project=api --grep "The API returns 400 with error code VALIDATION_FAILED when calls POST /api/chat |The last 50 turns are returned with time, question, whether it was answered and " && npx playwright test --grep "WI-201"
```

| Ref | Source | Level | Priority | Why |
| --- | --- | --- | --- | --- |
| TC-WI-201-002 | new | api | P2 | risk 5 |
| TC-WI-201-007 | new | api | P3 | risk 4 |
| WI-201 | existing | api | P1 | related (2 shared words) |
| WI-201 | existing | api | P3 | related (2 shared words) |
| WI-201 | existing | api | P3 | related (2 shared words) |
| WI-201 | existing | api | P3 | related (4 shared words) |

## Manual cases

| Case | Title | Why manual |
| --- | --- | --- |
| TC-WI-201-001 | End to end: Company assistant with voice, tested end to end | 1/8 steps bound to existing automation code |
| TC-WI-201-003 | An answer from the local knowledge files appears within 2 seconds with its sourc | 1/3 steps bound to existing automation code |
| TC-WI-201-004 | Every acceptance criterion here is covered by at least one test named after it,  | every step has an expected result |
| TC-WI-201-005 | The assistant says it does not have that knowledge and suggests what it can answ | every step has an expected result |
| TC-WI-201-006 | The browser reads the answer aloud using speech synthesis, and a Stop button sil | 1/2 steps bound to existing automation code |
| TC-WI-201-008 | The microphone button is disabled with a title explaining why, and typing still  | every step has an expected result |
| TC-WI-201-009 | The recognised text is submitted as my question and the reply is spoken back whe | every step has an expected result |
| TC-WI-201-010 | Accessibility: Assistant is usable by keyboard and screen reader | accessibility: mostly manual judgement |
