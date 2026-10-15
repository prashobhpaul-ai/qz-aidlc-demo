# Requirements analysis - QZD-102 Flag defects that breach their response SLA

**Intent:** make late, untriaged defects visible so critical issues are picked up before a client escalates.
**Source:** `.kiro/knowledge/qz-demo-shared/requirements/QZD-102-sla-breach-flags.md` (local file; no Jira in this workspace)

## User story

As a **delivery manager**, I want defects that have waited too long for a first response to stand out, so that critical issues are picked up before the client escalates.

## Functional requirements

| Id | Requirement | From |
|---|---|---|
| FR-1 | Each severity has a response SLA: S1 4 h, S2 24 h, S3 72 h, S4 168 h, measured from `createdAt` until the defect leaves NEW. | story |
| FR-2 | A NEW defect older than its SLA is **breached**; the API returns `sla.breached` and `sla.hoursOverdue` (1 decimal). | AC1 |
| FR-3 | A defect that has left NEW is never breached. | AC2 |
| FR-4 | The list screen shows an "SLA breached" badge with hours overdue, using text and an icon, not colour alone. | AC3 |
| FR-5 | `GET /api/defects?breached=true` returns only breached defects, most overdue first. | AC4 |
| FR-6 | Any other value of `breached` than `true`/`false` returns 400 `VALIDATION_FAILED`. | AC5 |
| FR-7 | A NEW defect due within the next hour shows a "Due soon" badge. | AC6 |

## Non-functional requirements

| Id | Requirement |
|---|---|
| NFR-1 | No new dependencies; SLA is calculated on read, not stored. |
| NFR-2 | Rules take time from the injected clock so tests are deterministic. |
| NFR-3 | Badges meet the brand rule: colour plus text or icon. |

## Clarifications

| # | Question | Answer used |
|---|---|---|
| 1 | Should breached defects also be emailed to the delivery manager? | Out of scope for this change; raised as a follow-up item. |
| 2 | Does "leaves NEW" include REJECTED? | Yes. Any status other than NEW stops the clock. |
| 3 | What does `breached=false` return? | Defects that are not breached (including those that are no longer NEW). |

## Out of scope

Notifications, configurable SLAs per client, and resolution-time SLAs.
