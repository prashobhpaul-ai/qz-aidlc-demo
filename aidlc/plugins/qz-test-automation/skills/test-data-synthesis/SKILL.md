---
name: test-data-synthesis
description: Generate synthetic, seeded test data from the test basis parameter model - valid values, boundary values and invalid classes per input, complete valid records, and per-case scenario files in the suite's own layout, with domain generators from the team profile (for example air waybill numbers with a valid check digit, station codes). Use when tests need data, when data must not come from production, or when building data-driven tests.
---

# Test data synthesis

`bun .kiro/tools/qz-ta.ts data [test-basis.json] [--seed N] [--records N]` → `test-data/<work-item>.json` and, when the profile sets `data.scenarioDir`, one scenario file per automation candidate.

Same seed, same data: runs are reproducible. Generators: `awb` (prefix from the profile + 7-digit serial + mod-7 check digit), `station`, `stationDomestic`, `stationInternational`, `personName`, `company`, `email` (example.test), `phone` (555-01xx), `zip`, `account`, `date+N`. Map parameter names to generators in the profile (`data.nameGenerators`). Never copy production records into test data.
