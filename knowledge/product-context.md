# Product context: QualiZeal Assistant

- Who uses it: QualiZeal employees, on a laptop browser, often while on a call.
- What it does: answers questions from company documents (apps/qz-assistant/knowledge), typed or spoken, and can read answers aloud.
- What it never does: call an external service, need an API key, or keep conversations on the server.
- Structure: server.js (HTTP and /api/ask), src/knowledge.js (local retrieval), public/ (the page: conversation.js holds the state with no DOM, app.js wires the page, voice.js wraps the browser's speech).
- Accessibility: every control has a visible label or an aria-label; buttons that cannot be used are disabled, not hidden.
