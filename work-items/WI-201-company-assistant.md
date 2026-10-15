# WI-201 Company assistant with voice, tested end to end

- app: apps/qz-assistant
- requester: Delivery manager

As a QualiZeal employee, I want a new assistant web app that answers questions about how we deliver with AI and that I can talk to, so that anyone can learn the method without reading the documents.

The work has four parts, delivered together: the chatbot, voice in and out, a test suite, and automated test scripts that run against the app.

## Acceptance Criteria

AC1: Given the assistant page, When I type a question about AI-DLC, the harness, gates or credits and submit, Then an answer from the local knowledge files appears within 2 seconds with its source titles.

AC2: Given a question the knowledge does not cover, When I submit it, Then the assistant says it does not have that knowledge and suggests what it can answer, and no source is shown.

AC3: Given the API, When a client calls POST /api/chat with a question of fewer than 2 characters or more than 500, Then the API returns 400 with error code VALIDATION_FAILED.

AC4: Given "Speak replies" is on, When an answer arrives, Then the browser reads the answer aloud using speech synthesis, and a Stop button silences it.

AC5: Given a browser with speech recognition, When I press the microphone and speak, Then the recognised text is submitted as my question and the reply is spoken back.

AC6: Given the page, When speech recognition is not available, Then the microphone button is disabled with a title explaining why, and typing still works.

AC7: Given the API, When a client calls GET /api/transcript, Then the last 50 turns are returned with time, question, whether it was answered and whether it came by voice.

AC8: Given the finished app, When the test suite runs, Then every acceptance criterion here is covered by at least one test named after it, and the run report is stored in results.

## Interfaces

- GET /api/health
- GET /api/meta
- POST /api/chat
- GET /api/transcript
- Assistant screen: question field, microphone button, Speak replies toggle, voice select, Stop button, message list

## Scope

Touches a new app under apps/qz-assistant (server, public page, knowledge files, unit and API tests, Playwright suite). No external services, no API keys, no personal data.

## Open questions

- Should the assistant log questions for later analysis? (default: keep the last 50 in memory only, nothing on disk)
- Which voice should be the default? (default: the first English voice the browser offers; the user can change it)
