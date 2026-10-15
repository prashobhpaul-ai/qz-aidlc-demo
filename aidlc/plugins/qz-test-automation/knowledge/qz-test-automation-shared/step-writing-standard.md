# Writing test steps

`enrich` applies these rules; follow them when you add or edit a case.

- One action per step, in the imperative ("Select Get Price", not "The user clicks Get Price and checks the total").
- Every step has an expected result someone can check. "Works", "properly", "as expected" are not checkable.
- Values are data, not prose: `{{data.weight}}` or a data table, so the same case runs for every value.
- Preconditions name the environment (dev/QA), the login or token, and any record that must exist.
- A case that creates data says how it is cleaned up, even when an assertion fails.
- A step bound to existing automation code names the symbol (fixture, page-object method, flow, service). Bindings are suggestions with a confidence; the automation engineer confirms them.

The quality rubric (`quality`) scores 0–100: traceability (20), expected results (up to 25), vague wording (up to 15), step count (10), compound steps (5), preconditions (5), data for data-driven techniques (15), cleanup (5), title (5), uniqueness (10), unconfirmed limits (5).
