---
id: KR-002
type: standard
scope: global
tags: [api, errors]
owner: platform-team
status: accepted
---

# API error and success shapes

Success bodies are `{ "data": ... }`. Errors are `{ "error": { "code", "message", "details"? } }` with 400 `VALIDATION_FAILED`, 404 `NOT_FOUND`, 409 for invalid state changes. Domain code throws `ValidationError`, `NotFoundError` or `ConflictError`; the router turns them into responses. Stack traces never leave the server.
