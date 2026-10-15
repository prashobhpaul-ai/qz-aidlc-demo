# Design — WI-201 Company assistant with voice

> Reference artifact: prepared offline in the shape the qz-architect agent produces (tier L stage).

## Overview

A new app `apps/qz-assistant`: a Node.js 22 server (no dependencies) that serves one page and three JSON endpoints. Answers come from a retrieval engine over markdown knowledge sections (BM25-style ranking, deterministic). Voice is entirely in the browser (SpeechRecognition in, speechSynthesis out). Tests: node:test for engine and API; Playwright suite with fixtures, a page object and a service for end to end.

## Components

| File | Change | Public surface |
|---|---|---|
| `src/chat/knowledge.js` | new | `loadKnowledge(dir)`, `splitSections(text, source)` |
| `src/chat/engine.js` | new | `createEngine(sections).answer(question)`, `tokenize`, `ValidationError` |
| `src/chat/routes.js` | new | `GET /api/meta`, `POST /api/chat`, `GET /api/transcript` |
| `src/app.js`, `src/server.js` | new | `createApp({ clock, knowledgeDir, transcript })` |
| `public/index.html`, `app.js`, `styles.css` | new | chat UI with mic, Speak replies, voice select, Stop; `window.qzAssistant` test seam |
| `knowledge/*.md` | new | the assistant's knowledge (AI-DLC, harness, credits, quality, about) |
| `e2e/` | new | fixtures/appFixtures, pages/assistantPage, services/chatService, constants/questions, tests/api, tests/ui |

## API contract

`POST /api/chat` `{ question: string(2..500), viaVoice?: boolean }` → `200 { data: { answered, text, title?, sources[{id,title,file,score}], confidence, at } }`; `400 VALIDATION_FAILED` otherwise.
`GET /api/transcript` → `{ data: [{ at, question, answered, confidence, viaVoice }] }` (last 50).
`GET /api/meta` → name, section count, voice capabilities.

## Rules

- A section must match at least half of the question's terms and score ≥ 1.2, otherwise `answered: false`.
- Answer text = first three sentences of the best section; sources = top three sections.
- Transcript holds the last 50 turns in memory; the question is truncated to 500 characters.

## Flow

```mermaid
sequenceDiagram
  participant U as Employee
  participant B as Browser (speech in/out)
  participant S as Server
  U->>B: speak or type
  B->>S: POST /api/chat {question, viaVoice}
  S->>S: rank knowledge sections
  S-->>B: {answered, text, sources}
  B->>U: render + speechSynthesis.speak(text)
```

## Error handling and security

Strict input bounds; shared error shape (KR-002); no external hosts (checked by lint); no personal data beyond the question text; static files served from `public/` only with path-traversal protection.

## Testing strategy

| AC | Proven by |
|---|---|
| AC1, AC2, AC3 | engine unit tests + API tests (`test/engine.test.js`, `test/api.test.js`) + e2e api/ui |
| AC4, AC5, AC6 | UI code assertions in `test/api.test.js` + e2e ui via the `window.qzAssistant` seam |
| AC7 | API tests + e2e api |
| AC8 | `test/api.test.js` reads the work item and checks every AC id appears in a test name |

## Decisions

1. **Retrieval, not a model, for answers.** Deterministic, local, no key. A model engine can replace `createEngine` behind the same `answer()`. Rejected: calling an LLM API (needs connectivity and keys the demo must not have).
2. **Browser speech.** On-device, free, no vendor. Rejected: cloud TTS/STT.
3. **A test seam on `window`.** `qzAssistant.spoken` and `qzAssistant.ask` let end-to-end tests assert on voice without audio hardware. Rejected: mocking the speech APIs per test.
