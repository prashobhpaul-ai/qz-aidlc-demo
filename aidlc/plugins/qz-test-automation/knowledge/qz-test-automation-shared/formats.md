# Formats the system writes

| File | For | How it is used |
|---|---|---|
| `test-basis.json` | the record | contract `test-basis`; what the tests are derived from |
| `qz-test-automation-test-design-questions.md` / `test-basis-questions.md` | the product owner | AI-DLC questions format: A–D options, `X. Other`, `[Answer]:` |
| `test-cases.json` | the record | contract `test-cases`; statuses draft → reviewed/approved/rejected |
| `test-cases.md` | the approval gate | one table plus one section per case |
| `test-cases.xlsx` | testers and leads | sheets: Test Cases, Test Steps, Traceability, Questions, Suites; columns set by the profile (`export.xlsx.columns`, `labels`) |
| `xray-import.csv` | the QA lead | one row per step; map columns in the Xray Test Case Importer (TCID groups steps of one test) |
| `<work-item>.feature` | BDD teams | Scenario per case, Scenario Outline + Examples for data-driven cases |
| `test-suites.json/.md` | the run | contract `test-suites`; command and CI parameters per suite |
| `test-plan.json` | the suite owner | only these spec files may be written (team profile contract) |
| `run-insights.json/.md` | everyone | contract `run-insights`; honest statuses and failure clusters |
| `xray-execution.json` | the QA lead | Xray execution import format (`info`, `tests[testKey,status,comment]`); imported by a person or the pipeline |
| `heal/*.heal-proposal.json` | the suite owner | contract `heal-proposal`; status proposed → accepted/rejected |
| `heal/defect-drafts.md` | the QA lead | possible product defects with evidence; not filed |
| `metrics.json`, `dashboard.html` | leads | the six success measures; static page, no server |
