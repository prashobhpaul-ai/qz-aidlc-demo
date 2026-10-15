# Design - QZD-102 SLA breach flags

## Change in one line

A new module `src/defects/sla.js` works out each defect's SLA state on read; the list endpoint adds it to every defect and accepts a `breached` filter; the UI shows badges and a filter.

## Components

| File | Change | Surface |
|---|---|---|
| `src/defects/sla.js` | new | `RESPONSE_SLA_HOURS`, `slaFor(defect, now)`, `parseBreachedFilter(query)`, `withSla(defects, { now, breached })` |
| `src/defects/routes.js` | changed | `GET /api/defects` adds `sla` per defect and the `breached` filter; `/api/meta` exposes the SLA table |
| `public/app.js`, `styles.css`, `index.html` | changed | "SLA breached · Nh over" and "Due soon" badges, red left border on breached rows, "Response SLA" filter |
| `test/sla.test.js` | new | unit and API tests, one or more per acceptance criterion |

## API

`GET /api/defects?breached=true|false` (optional, with the existing status / severity / component filters)

```json
{ "id": "QZD-1009", "status": "NEW", "severity": "S3",
  "sla": { "applies": true, "breached": true, "dueSoon": false, "dueAt": "2026-10-16T04:00:00.000Z", "hoursOverdue": 8 } }
```

Errors: `breached=yes` -> 400 `{ "error": { "code": "VALIDATION_FAILED", "details": ["breached must be true or false"] } }`

## Rules

| Severity | Response SLA (h) |
|---|---|
| S1 | 4 |
| S2 | 24 |
| S3 | 72 |
| S4 | 168 |

- Applies only while status is NEW.
- Breached: `now > createdAt + SLA`. Due soon: not breached and due within 1 hour.
- `breached=true` sorts by hours overdue, highest first, then id.

## Decisions

1. **Calculate on read.** A stored flag would go stale as time passes. The list is small; the cost is nothing.
2. **SLA table in code.** The requirement gives fixed values. Per-client SLAs are a later story.
3. **Reject bad filter values.** Silently ignoring `breached=yes` would hide client bugs.

## Testing

Unit tests on `slaFor` and `withSla` with a fixed clock; API tests through `createApp` with the seed data; a check that the UI badge pairs text and icon with colour. The test-automation layer adds the designed test cases and Playwright skeletons (`examples/QZD-102/test-automation/`).
