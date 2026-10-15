# Success measures (`metrics`)

| Measure | Read from |
|---|---|
| Speed | minutes between artifact timestamps: story → cases, cases → suites, suites → first run |
| Quality | pass rate, failures, flaky, failure clusters, case-quality average, spec-lint errors |
| Coverage | % of acceptance criteria with a case; criteria executed; gaps; automation candidates; techniques used |
| Maintainability | flaky rate, locator failures, suite health score, % of steps bound to existing code |
| Reusability | parts another team uses as is (everything but the profile) |
| Human intervention | questions answered, cases approved/rejected/added, heals accepted/rejected |

Numbers come from files on disk. A measure with no data shows "—"; nothing is estimated.
