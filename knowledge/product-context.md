# Product context: QualiZeal Assistant

- Who uses it: drivers who need roadside help, often on a phone and under stress, and QualiZeal employees who ask how it was built. This is a demo app: it is not connected to a real dispatch service.
- What it does: answers questions from company documents (apps/qz-assistant/knowledge), typed or spoken, and can read answers aloud.
- What it never does: call an external service, need an API key, or keep conversations on the server.
- Structure: server.js (HTTP and /api/ask), src/knowledge.js (local retrieval), public/ (the page: conversation.js holds the state with no DOM, app.js wires the page, voice.js wraps the browser's speech).
- Accessibility: every control has a visible label or an aria-label; buttons that cannot be used are disabled, not hidden.
