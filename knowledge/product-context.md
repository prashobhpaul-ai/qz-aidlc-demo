# Product context: Lending desk

- Who uses it: people on a securities lending desk, on a wide screen, many times a day.
- What it does: shows every loan, finds one by any name on it, records shares that come back, and keeps an activity log per loan.
- Words: the **lender** owns the shares and lends them. The **borrower** has them for now. A **return** is the borrower giving shares back. A **recall** is the lender asking for them back, often because the lender sold them. **On loan** is the original quantity minus what was returned.
- Days: the market settles one business day after a trade. Weekends and market holidays in src/calendar.js do not count.
- Time: the desk has its own clock (deskTime in data/loans.json). It stands still, so the sample looks the same every day. The page can ask for another moment with ?at=2026-12-31T15:30.
- Structure: src/desk.js (the rules), src/calendar.js (business days), server.js (the API), public/ (the page).
- Never: an outside service, a real client name, a real security.
