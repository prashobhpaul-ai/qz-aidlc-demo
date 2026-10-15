# Test cases for review — QZD-102 Flag defects that breach their response SLA

15 cases · P1 4, P2 8, P3 3 · levels api 15 · automation candidates 11

Approve, edit or reject each case. Approval of this set is what allows scripts to be written.

| Case | Priority | Level | Technique | Title | Traces | Auto | Quality |
| --- | --- | --- | --- | --- | --- | --- | --- |
| TC-QZD-102-001 | P1 | api | use-case-flow | End to end: Flag defects that breach their response SLA | AC-1 AC-2 AC-3 AC-4 AC-6 | 70 | 100 |
| TC-QZD-102-002 | P1 | api | equivalence-partitioning | Rejects malformed breached (value outside the allowed list) | AC-1 AC-2 AC-3 AC-4 AC-5 | 80 | 95 |
| TC-QZD-102-003 | P1 | api | equivalence-partitioning | Rejects malformed severity (missing, null, empty, value outside the allowed list) | AC-1 | 80 | 95 |
| TC-QZD-102-004 | P1 | api | criterion-negative | The API returns 400 with error code VALIDATION_FAILED when breached has a value other than | AC-5 | 80 | 100 |
| TC-QZD-102-005 | P2 | api | equivalence-partitioning | Accepts every allowed breached value (true, false) | AC-1 AC-2 AC-3 AC-4 AC-5 | 80 | 95 |
| TC-QZD-102-006 | P2 | api | equivalence-partitioning | Accepts every allowed severity value (S1, S2, S3, S4) | AC-1 | 80 | 95 |
| TC-QZD-102-007 | P2 | api | criterion-positive | It is never marked as breached, whatever its age when the list is shown | AC-2 | 70 | 100 |
| TC-QZD-102-008 | P2 | api | criterion-positive | It shows an "SLA breached" badge with the hours overdue, and the badge does not rely on co | AC-3 | 83 | 100 |
| TC-QZD-102-009 | P2 | api | criterion-positive | Only breached defects are returned, most overdue first when calls GET /api/defects?breache | AC-4 | 70 | 100 |
| TC-QZD-102-010 | P2 | api | criterion-positive | The defect is marked as breached when the time since it was logged is longer than its seve | AC-1 | 83 | 100 |
| TC-QZD-102-011 | P2 | api | state-transition-invalid | State: "triage" is refused in final state REJECTED |  | 55 | 80 |
| TC-QZD-102-012 | P2 | api | state-transition-invalid | State: "triage" is refused in final state TRIAGED |  | 55 | 80 |
| TC-QZD-102-013 | P3 | api | criterion-positive | It shows a "Due soon" badge when the list is shown | AC-6 | 70 | 100 |
| TC-QZD-102-014 | P3 | api | state-transition | State: NEW → REJECTED on reject |  | 55 | 80 |
| TC-QZD-102-015 | P3 | api | state-transition | State: NEW → TRIAGED on triage |  | 55 | 80 |

## TC-QZD-102-001 — End to end: Flag defects that breach their response SLA

Happy path through AC-1, AC-2, AC-3, AC-4, AC-6 in one flow, as a user would do it.

Priority P1 (risk 7: core user journey) · e2e / use-case-flow · level api · tags @smoke

Preconditions:
- Test environment is dev or QA
- Synthetic test data only
- A valid bearer token for the caller's role

| # | Action | Data | Expected | Automation code |
| --- | --- | --- | --- | --- |
| 1 | The time since it was logged is longer than its severity's response SLA | {{data.severity}} | the defect is marked as breached |  |
| 2 | The list is shown |  | it is never marked as breached, whatever its age |  |
| 3 | A defect is breached | {{data.breached}} | it shows an "SLA breached" badge with the hours overdue, and the badge does not rely on colour alone |  |
| 4 | A client calls GET /api/defects?breached=true | {{data.breached}} | only breached defects are returned, most overdue first |  |
| 5 | The list is shown |  | it shows a "Due soon" badge |  |

Data:
```
severity: S1
breached: true
```

## TC-QZD-102-002 — Rejects malformed breached (value outside the allowed list)

Equivalence partitioning on breached: each invalid class is rejected without side effects.

Priority P1 (risk 7: negative path; R-1 service levels and escalation (L2×I3)) · negative / equivalence-partitioning · level api · tags @regression

Preconditions:
- Environment local or qa; never production
- A valid bearer token for the caller's role
- Synthetic test data only

| # | Action | Data | Expected | Automation code |
| --- | --- | --- | --- | --- |
| 1 | Prepare an otherwise valid input with breached set to each invalid class | value outside the allowed list | Input is ready |  |
| 2 | Submit it to GET /api/defects |  | For every class: the input is rejected with a validation error and nothing is saved |  |

Data:
```
severity: S1
breached: {"class":"value outside the allowed list","value":"ZZZ_INVALID"}
```

Quality 95: -5 creates data but has no cleanup

## TC-QZD-102-003 — Rejects malformed severity (missing, null, empty, value outside the allowed list)

Equivalence partitioning on severity: each invalid class is rejected without side effects.

Priority P1 (risk 7: negative path; R-1 service levels and escalation (L2×I3)) · negative / equivalence-partitioning · level api · tags @regression

Preconditions:
- Environment local or qa; never production
- A valid bearer token for the caller's role
- Synthetic test data only

| # | Action | Data | Expected | Automation code |
| --- | --- | --- | --- | --- |
| 1 | Prepare an otherwise valid input with severity set to each invalid class | missing; null; empty; value outside the allowed list | Input is ready |  |
| 2 | Submit it to GET /api/defects |  | For every class: the input is rejected with a validation error and nothing is saved |  |

Data:
```
severity: {"class":"missing","value":"<absent>"} | {"class":"null","value":null} | {"class":"empty","value":""} | {"class":"value outside the allowed list","value":"ZZZ_INVALID"}
breached: true
```

Quality 95: -5 creates data but has no cleanup

## TC-QZD-102-004 — The API returns 400 with error code VALIDATION_FAILED when breached has a value other than true or false

Negative path check for AC-5: Given the API, When breached has a value other than true or false, Then the API returns 400 with error code VALIDATION_FAILED.

Priority P1 (risk 7: negative path; R-1 service levels and escalation (L2×I3)) · negative / criterion-negative · level api · tags @regression

Preconditions:
- Environment local or qa; never production
- A valid bearer token for the caller's role
- Synthetic test data only

| # | Action | Data | Expected | Automation code |
| --- | --- | --- | --- | --- |
| 1 | Arrange: the API |  | Precondition is in place |  |
| 2 | Breached has a value other than true or false | {{data.breached}} | the API returns 400 with error code VALIDATION_FAILED |  |

Data:
```
severity: S1
breached: true
```

## TC-QZD-102-005 — Accepts every allowed breached value (true, false)

Equivalence partitioning on breached: each allowed value is a valid class.

Priority P2 (risk 6: R-1 service levels and escalation (L2×I3)) · equivalence / equivalence-partitioning · level api · tags @regression

Preconditions:
- Environment local or qa; never production
- A valid bearer token for the caller's role
- Synthetic test data only

| # | Action | Data | Expected | Automation code |
| --- | --- | --- | --- | --- |
| 1 | Prepare an otherwise valid input with breached = {{each}} | true, false | Input is ready |  |
| 2 | Submit it to GET /api/defects |  | Accepted for every value |  |

Data:
```
severity: S1
breached: true | false
```

Quality 95: -5 creates data but has no cleanup

## TC-QZD-102-006 — Accepts every allowed severity value (S1, S2, S3, S4)

Equivalence partitioning on severity: each allowed value is a valid class.

Priority P2 (risk 6: R-1 service levels and escalation (L2×I3)) · equivalence / equivalence-partitioning · level api · tags @regression

Preconditions:
- Environment local or qa; never production
- A valid bearer token for the caller's role
- Synthetic test data only

| # | Action | Data | Expected | Automation code |
| --- | --- | --- | --- | --- |
| 1 | Prepare an otherwise valid input with severity = {{each}} | S1, S2, S3, S4 | Input is ready |  |
| 2 | Submit it to GET /api/defects |  | Accepted for every value |  |

Data:
```
severity: S1 | S2 | S3 | S4
breached: true
```

Quality 95: -5 creates data but has no cleanup

## TC-QZD-102-007 — It is never marked as breached, whatever its age when the list is shown

Acceptance check for AC-2: Given a defect that has left NEW, When the list is shown, Then it is never marked as breached, whatever its age.

Priority P2 (risk 6: R-1 service levels and escalation (L2×I3)) · functional / criterion-positive · level api · tags @regression

Preconditions:
- Environment local or qa; never production
- A valid bearer token for the caller's role
- Synthetic test data only

| # | Action | Data | Expected | Automation code |
| --- | --- | --- | --- | --- |
| 1 | Arrange: a defect that has left NEW |  | Precondition is in place |  |
| 2 | The list is shown |  | it is never marked as breached, whatever its age |  |

Data:
```
severity: S1
breached: true
```

## TC-QZD-102-008 — It shows an "SLA breached" badge with the hours overdue, and the badge does not rely on colour alone when is breached

Acceptance check for AC-3: Given the defect list screen, When a defect is breached, Then it shows an "SLA breached" badge with the hours overdue, and the badge does not rely on colour alone.

Priority P2 (risk 6: R-1 service levels and escalation (L2×I3)) · functional / criterion-positive · level api · tags @regression

Preconditions:
- Environment local or qa; never production
- A valid bearer token for the caller's role
- Synthetic test data only

| # | Action | Data | Expected | Automation code |
| --- | --- | --- | --- | --- |
| 1 | Arrange: the defect list screen |  | Precondition is in place | DefectsService.log (100%) |
| 2 | A defect is breached | {{data.breached}} | it shows an "SLA breached" badge with the hours overdue, and the badge does not rely on colour alone |  |

Data:
```
severity: S1
breached: true
```

## TC-QZD-102-009 — Only breached defects are returned, most overdue first when calls GET /api/defects?breached=true

Acceptance check for AC-4: Given the API, When a client calls GET /api/defects?breached=true, Then only breached defects are returned, most overdue first.

Priority P2 (risk 6: R-1 service levels and escalation (L2×I3)) · functional / criterion-positive · level api · tags @regression

Preconditions:
- Environment local or qa; never production
- A valid bearer token for the caller's role
- Synthetic test data only

| # | Action | Data | Expected | Automation code |
| --- | --- | --- | --- | --- |
| 1 | Arrange: the API |  | Precondition is in place |  |
| 2 | A client calls GET /api/defects?breached=true | {{data.breached}} | only breached defects are returned, most overdue first |  |

Data:
```
severity: S1
breached: true
```

## TC-QZD-102-010 — The defect is marked as breached when the time since it was logged is longer than its severity's response SLA

Acceptance check for AC-1: Given a defect in status NEW, When the time since it was logged is longer than its severity's response SLA, Then the defect is marked as breached.

Priority P2 (risk 6: R-1 service levels and escalation (L2×I3)) · functional / criterion-positive · level api · tags @regression

Preconditions:
- Environment local or qa; never production
- A valid bearer token for the caller's role
- Synthetic test data only

| # | Action | Data | Expected | Automation code |
| --- | --- | --- | --- | --- |
| 1 | Arrange: a defect in status NEW |  | Precondition is in place | DefectsService.move (100%) |
| 2 | The time since it was logged is longer than its severity's response SLA | {{data.severity}} | the defect is marked as breached |  |

Data:
```
severity: S1
breached: true
```

## TC-QZD-102-011 — State: "triage" is refused in final state REJECTED

Invalid transition: REJECTED has no outgoing transitions, so "triage" must be refused without changing state.

Priority P2 (risk 5: negative path) · state / state-transition-invalid · level api · tags @regression

Preconditions:
- An item in state REJECTED
- Environment local or qa; never production
- A valid bearer token for the caller's role
- Synthetic test data only

| # | Action | Data | Expected | Automation code |
| --- | --- | --- | --- | --- |
| 1 | Trigger "triage" |  | Refused; the item stays in state REJECTED |  |

Quality 80: -20 not traced to any criterion, rule or parameter

## TC-QZD-102-012 — State: "triage" is refused in final state TRIAGED

Invalid transition: TRIAGED has no outgoing transitions, so "triage" must be refused without changing state.

Priority P2 (risk 5: negative path) · state / state-transition-invalid · level api · tags @regression

Preconditions:
- An item in state TRIAGED
- Environment local or qa; never production
- A valid bearer token for the caller's role
- Synthetic test data only

| # | Action | Data | Expected | Automation code |
| --- | --- | --- | --- | --- |
| 1 | Trigger "triage" |  | Refused; the item stays in state TRIAGED |  |

Quality 80: -20 not traced to any criterion, rule or parameter

## TC-QZD-102-013 — It shows a "Due soon" badge when the list is shown

Acceptance check for AC-6: Given a defect is due within the next hour, When the list is shown, Then it shows a "Due soon" badge.

Priority P3 (risk 4) · functional / criterion-positive · level api · tags @regression

Preconditions:
- Environment local or qa; never production
- A valid bearer token for the caller's role
- Synthetic test data only

| # | Action | Data | Expected | Automation code |
| --- | --- | --- | --- | --- |
| 1 | Arrange: a defect is due within the next hour |  | Precondition is in place |  |
| 2 | The list is shown |  | it shows a "Due soon" badge |  |

Data:
```
severity: S1
breached: true
```

## TC-QZD-102-014 — State: NEW → REJECTED on reject

State-transition testing: from NEW, the event "reject" moves the item to REJECTED.

Priority P3 (risk 4) · state / state-transition · level api · tags @regression

Preconditions:
- An item in state NEW
- Environment local or qa; never production
- A valid bearer token for the caller's role
- Synthetic test data only

| # | Action | Data | Expected | Automation code |
| --- | --- | --- | --- | --- |
| 1 | Trigger "reject" |  | The item is in state REJECTED |  |

Quality 80: -20 not traced to any criterion, rule or parameter

## TC-QZD-102-015 — State: NEW → TRIAGED on triage

State-transition testing: from NEW, the event "triage" moves the item to TRIAGED.

Priority P3 (risk 4) · state / state-transition · level api · tags @regression

Preconditions:
- An item in state NEW
- Environment local or qa; never production
- A valid bearer token for the caller's role
- Synthetic test data only

| # | Action | Data | Expected | Automation code |
| --- | --- | --- | --- | --- |
| 1 | Trigger "triage" |  | The item is in state TRIAGED |  |

Quality 80: -20 not traced to any criterion, rule or parameter
