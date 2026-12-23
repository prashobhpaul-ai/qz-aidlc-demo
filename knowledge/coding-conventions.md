# Coding conventions

- Plain JavaScript, no build step, no new dependencies. Server code is CommonJS; browser code is ES modules in public/.
- Rules live in src/ and know nothing about HTTP or the page, so they are unit tested with node:test. A rule that says no throws a DeskError whose message is written for the person at the desk; server.js turns it into a 422.
- Every change to a loan goes through a function in src/desk.js and is written to the activity log with log().
- Dates are "YYYY-MM-DD" text. Business days come from src/calendar.js. Never use the computer's clock.
- The page only shows and sends. Text from the server is set as text, never as HTML.
- Small functions with names that say what they do. No comments that repeat the code; a comment explains why.
- Two spaces, single quotes, semicolons, no tabs, no trailing spaces, a final newline.
- No console.log, no eval, no child_process, no external URLs.
- Line 1 of every code file is the owner comment ("Owner: ... | Timestamp: ..."). The harness writes it; do not write or edit it.
- Every behaviour an acceptance criterion describes has a test. A unit test names the criterion in its title, for example "AC3: ...".
