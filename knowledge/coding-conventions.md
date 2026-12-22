# Coding conventions

- Plain JavaScript, no build step, no new dependencies. Browser code is ES modules in public/; server code is CommonJS.
- State lives in public/conversation.js and has no DOM access, so it is unit tested with node:test. DOM wiring stays in public/app.js.
- Small functions with names that say what they do. No comments that repeat the code; a comment explains why.
- Two spaces, single quotes, semicolons, no tabs, no trailing spaces, a final newline.
- No console.log in app code (server start-up message excepted), no eval, no child_process, no external URLs.
- Line 1 of every code file is the owner comment ("Owner: ... | Timestamp: ..."). The harness writes it and keeps the time right; do not write or edit it.
- Every script must run: server code loads in Node, the page opens with no console errors, every test passes on its own.
- Every behaviour an acceptance criterion describes has a test. A unit test names the criterion in its title, for example "AC3: the button is disabled when there is nothing to clear".
