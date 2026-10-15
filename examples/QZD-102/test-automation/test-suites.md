# Suites — QZD-102

**Preview from draft cases.** Related existing tests found: 0. Flaky tests held out: none. Manual cases (run by a person): 4.

## QZD-102 smoke (smoke)

Fast confidence after every deploy: P1 cases for this work item plus related smoke tests the suite already has.

Members 1 · estimated 0.3 min · budget 15 min

```
npx playwright test --project=api --grep "End to end: Flag defects that breach their response SLA"
```

| Ref | Source | Level | Priority | Why |
| --- | --- | --- | --- | --- |
| TC-QZD-102-001 | new | api | P1 | P1 happy path for this work item |

## QZD-102 regression (regression)

Everything approved for this work item plus every related existing test.

Members 11 · estimated 3.3 min

```
npx playwright test --project=api --grep "End to end: Flag defects that breach their response SLA|Rejects malformed breached \(value outside the allowed list\)|Rejects malformed severity \(missing, null, empty, value outside the allowed list|The API returns 400 with error code VALIDATION_FAILED when breached has a value |Accepts every allowed breached value \(true, false\)|Accepts every allowed severity value \(S1, S2, S3, S4\)|It is never marked as breached, whatever its age when the list is shown|It shows an \"SLA breached\" badge with the hours overdue, and the badge does not |Only breached defects are returned, most overdue first when calls GET /api/defec|The defect is marked as breached when the time since it was logged is longer tha|It shows a \"Due soon\" badge when the list is shown"
```

| Ref | Source | Level | Priority | Why |
| --- | --- | --- | --- | --- |
| TC-QZD-102-001 | new | api | P1 | approved case |
| TC-QZD-102-002 | new | api | P1 | approved case |
| TC-QZD-102-003 | new | api | P1 | approved case |
| TC-QZD-102-004 | new | api | P1 | approved case |
| TC-QZD-102-005 | new | api | P2 | approved case |
| TC-QZD-102-006 | new | api | P2 | approved case |
| TC-QZD-102-007 | new | api | P2 | approved case |
| TC-QZD-102-008 | new | api | P2 | approved case |
| TC-QZD-102-009 | new | api | P2 | approved case |
| TC-QZD-102-010 | new | api | P2 | approved case |
| TC-QZD-102-013 | new | api | P3 | approved case |

## QZD-102 risk (risk)

Highest-risk tests first (risk score from the test basis and failure history); run first when time is short.

Members 11 · estimated 3.3 min

```
npx playwright test --project=api --grep "End to end: Flag defects that breach their response SLA|Rejects malformed breached \(value outside the allowed list\)|Rejects malformed severity \(missing, null, empty, value outside the allowed list|The API returns 400 with error code VALIDATION_FAILED when breached has a value |Accepts every allowed breached value \(true, false\)|Accepts every allowed severity value \(S1, S2, S3, S4\)|It is never marked as breached, whatever its age when the list is shown|It shows an \"SLA breached\" badge with the hours overdue, and the badge does not |Only breached defects are returned, most overdue first when calls GET /api/defec|The defect is marked as breached when the time since it was logged is longer tha|It shows a \"Due soon\" badge when the list is shown"
```

| Ref | Source | Level | Priority | Why |
| --- | --- | --- | --- | --- |
| TC-QZD-102-001 | new | api | P1 | risk 7 |
| TC-QZD-102-002 | new | api | P1 | risk 7 |
| TC-QZD-102-003 | new | api | P1 | risk 7 |
| TC-QZD-102-004 | new | api | P1 | risk 7 |
| TC-QZD-102-005 | new | api | P2 | risk 6 |
| TC-QZD-102-006 | new | api | P2 | risk 6 |
| TC-QZD-102-007 | new | api | P2 | risk 6 |
| TC-QZD-102-008 | new | api | P2 | risk 6 |
| TC-QZD-102-009 | new | api | P2 | risk 6 |
| TC-QZD-102-010 | new | api | P2 | risk 6 |
| TC-QZD-102-013 | new | api | P3 | risk 4 |

## Manual cases

| Case | Title | Why manual |
| --- | --- | --- |
| TC-QZD-102-011 | State: "triage" is refused in final state REJECTED | every step has an expected result |
| TC-QZD-102-012 | State: "triage" is refused in final state TRIAGED | every step has an expected result |
| TC-QZD-102-014 | State: NEW → REJECTED on reject | every step has an expected result |
| TC-QZD-102-015 | State: NEW → TRIAGED on triage | every step has an expected result |
