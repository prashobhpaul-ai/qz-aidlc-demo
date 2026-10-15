# Coverage — QZD-102 Flag defects that breach their response SLA

**Acceptance criteria covered: 6/6 (100%)** · cases 15 · automation candidates 11 · negative/boundary/auth 3

## Criteria → cases

| Criterion | Neg | Cases | API | UI | Parity | Manual | Automated |
| --- | --- | --- | --- | --- | --- | --- | --- |
| AC-1: Given a defect in status NEW, When the time since it was logged is lon |  | TC-QZD-102-001, TC-QZD-102-002, TC-QZD-102-003, TC-QZD-102-005, TC-QZD-102-006, TC-QZD-102-010 | 6 | 0 | 0 | 0 | 6 |
| AC-2: Given a defect that has left NEW, When the list is shown, Then it is n |  | TC-QZD-102-001, TC-QZD-102-002, TC-QZD-102-005, TC-QZD-102-007 | 4 | 0 | 0 | 0 | 4 |
| AC-3: Given the defect list screen, When a defect is breached, Then it shows |  | TC-QZD-102-001, TC-QZD-102-002, TC-QZD-102-005, TC-QZD-102-008 | 4 | 0 | 0 | 0 | 4 |
| AC-4: Given the API, When a client calls GET /api/defects?breached=true, The |  | TC-QZD-102-001, TC-QZD-102-002, TC-QZD-102-005, TC-QZD-102-009 | 4 | 0 | 0 | 0 | 4 |
| AC-5: Given the API, When breached has a value other than true or false, The | yes | TC-QZD-102-002, TC-QZD-102-004, TC-QZD-102-005 | 3 | 0 | 0 | 0 | 3 |
| AC-6: Given a defect is due within the next hour, When the list is shown, Th |  | TC-QZD-102-001, TC-QZD-102-013 | 2 | 0 | 0 | 0 | 2 |

## Parameters → techniques

| Parameter | Techniques |
| --- | --- |
| severity | equivalence-partitioning |
| breached | equivalence-partitioning |

## Interfaces

| Endpoint | Authorisation case |
| --- | --- |
| GET /api/defects | no |

## Gaps

- endpoint GET /api/defects has no authorisation case
