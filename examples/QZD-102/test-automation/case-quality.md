# Test case quality — QZD-102

Average 93/100 · threshold 70 · below threshold 0/15

Rubric: traceability, an expected result per step, no vague wording, one action per step, preconditions, data for data-driven techniques, cleanup when data is created, unique and descriptive titles, no unconfirmed limits.

| Case | Title | Score | Findings |
| --- | --- | --- | --- |
| TC-QZD-102-001 | End to end: Flag defects that breach their response SLA | 100 | — |
| TC-QZD-102-002 | Rejects malformed breached (value outside the allowed list) | 95 | -5 creates data but has no cleanup |
| TC-QZD-102-003 | Rejects malformed severity (missing, null, empty, value outside the al | 95 | -5 creates data but has no cleanup |
| TC-QZD-102-004 | The API returns 400 with error code VALIDATION_FAILED when breached ha | 100 | — |
| TC-QZD-102-005 | Accepts every allowed breached value (true, false) | 95 | -5 creates data but has no cleanup |
| TC-QZD-102-006 | Accepts every allowed severity value (S1, S2, S3, S4) | 95 | -5 creates data but has no cleanup |
| TC-QZD-102-007 | It is never marked as breached, whatever its age when the list is show | 100 | — |
| TC-QZD-102-008 | It shows an "SLA breached" badge with the hours overdue, and the badge | 100 | — |
| TC-QZD-102-009 | Only breached defects are returned, most overdue first when calls GET  | 100 | — |
| TC-QZD-102-010 | The defect is marked as breached when the time since it was logged is  | 100 | — |
| TC-QZD-102-011 | State: "triage" is refused in final state REJECTED | 80 | -20 not traced to any criterion, rule or parameter |
| TC-QZD-102-012 | State: "triage" is refused in final state TRIAGED | 80 | -20 not traced to any criterion, rule or parameter |
| TC-QZD-102-013 | It shows a "Due soon" badge when the list is shown | 100 | — |
| TC-QZD-102-014 | State: NEW → REJECTED on reject | 80 | -20 not traced to any criterion, rule or parameter |
| TC-QZD-102-015 | State: NEW → TRIAGED on triage | 80 | -20 not traced to any criterion, rule or parameter |
