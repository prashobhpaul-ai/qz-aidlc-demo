# Review — WI-201 Company assistant with voice

> Reference artifact: prepared offline in the shape the qz-reviewer agent produces.

**Verdict:** ready for release readiness (G2). 0 critical, 0 major, 2 minor.

- [minor] apps/qz-assistant/src/chat/engine.js:11 — the stemmer caps words at 6 characters, so "transcript" and "transcription" meet (good) but so would unrelated long words sharing a prefix. Acceptable for a 20-section knowledge base; revisit if the knowledge grows past a few hundred sections.
- [minor] apps/qz-assistant/public/app.js:95 — `recognizer.lang` is fixed to en-US; make it follow `navigator.language` when non-English knowledge is added.

Criteria checked: AC1–AC8, each has a named test and an end-to-end run in a real browser (9/9). No external hosts, no secrets, error shape per KR-002, voice per KR-003.
