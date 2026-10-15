# Product: QualiZeal Defect Intake

A small web app a delivery team uses to log defects found in testing, see them in one list, and move them through triage.

- **Users:** testers (log defects), test leads (triage, assign), delivery managers (watch what is late).
- **Defect fields:** id (`QZD-<n>`), title, component, severity, steps to reproduce, reporter, status, createdAt.
- **Severity:** S1 Critical, S2 Major, S3 Minor, S4 Cosmetic.
- **Status lifecycle:** NEW -> TRIAGED -> IN_PROGRESS -> RESOLVED -> CLOSED. REJECTED is reachable from NEW and TRIAGED. CLOSED and REJECTED are final.
- **Components:** Web, Mobile, API, Payments, Reporting.
- No personal data beyond the reporter's display name.

## Backlog (local requirements)

| Id | Title | State |
|---|---|---|
| QZD-101 | Log and list defects | Built (baseline app) |
| QZD-102 | Flag defects that breach their response SLA | Ready - the demo requirement |
| QZD-103 | Spot likely duplicates while logging | Ready - spare for a second live run |

The requirement files are in `requirements/` next to this file. They stand in for Jira stories, which this workspace does not connect to.
