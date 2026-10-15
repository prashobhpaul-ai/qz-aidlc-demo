# QZD-102 Flag defects that breach their response SLA

As a delivery manager, I want defects that have waited too long for a response to stand out, so that critical issues are picked up before the client escalates.

Each severity has a response SLA, measured from when the defect was logged until it leaves NEW:

| Severity | Response SLA |
|---|---|
| S1 Critical | 4 hours |
| S2 Major | 24 hours |
| S3 Minor | 72 hours |
| S4 Cosmetic | 168 hours |

## Acceptance Criteria

AC1: Given a defect in status NEW, When the time since it was logged is longer than its severity's response SLA, Then the defect is marked as breached.

AC2: Given a defect that has left NEW, When the list is shown, Then it is never marked as breached, whatever its age.

AC3: Given the defect list screen, When a defect is breached, Then it shows an "SLA breached" badge with the hours overdue, and the badge does not rely on colour alone.

AC4: Given the API, When a client calls GET /api/defects?breached=true, Then only breached defects are returned, most overdue first.

AC5: Given the API, When breached has a value other than true or false, Then the API returns 400 with error code VALIDATION_FAILED.

AC6: Given a defect is due within the next hour, When the list is shown, Then it shows a "Due soon" badge.

## Parameters

| Name | Type | Required | Values |
|---|---|---|---|
| severity | enum | yes | S1, S2, S3, S4 |
| breached | enum | no | true, false |

## States

- NEW -> [triage] -> TRIAGED
- NEW -> [reject] -> REJECTED

## Interfaces

- GET /api/defects
- GET /api/defects?breached=true

## Open questions

- Should breached defects also be emailed to the delivery manager?
