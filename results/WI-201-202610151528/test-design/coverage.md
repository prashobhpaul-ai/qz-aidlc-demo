# Coverage — WI-201 Company assistant with voice, tested end to end

**Acceptance criteria covered: 8/8 (100%)** · cases 10 · automation candidates 2 · negative/boundary/auth 1

## Criteria → cases

| Criterion | Neg | Cases | API | UI | Parity | Manual | Automated |
| --- | --- | --- | --- | --- | --- | --- | --- |
| AC-1: Given the assistant page, When I type a question about AI-DLC, the har |  | TC-WI-201-001, TC-WI-201-003 | 0 | 2 | 0 | 0 | 0 |
| AC-2: Given a question the knowledge does not cover, When I submit it, Then  |  | TC-WI-201-001, TC-WI-201-005 | 0 | 2 | 0 | 0 | 0 |
| AC-3: Given the API, When a client calls POST /api/chat with a question of f | yes | TC-WI-201-002 | 1 | 0 | 0 | 0 | 1 |
| AC-4: Given "Speak replies" is on, When an answer arrives, Then the browser  |  | TC-WI-201-001, TC-WI-201-006 | 0 | 2 | 0 | 0 | 0 |
| AC-5: Given a browser with speech recognition, When I press the microphone a |  | TC-WI-201-001, TC-WI-201-009 | 1 | 1 | 0 | 0 | 0 |
| AC-6: Given the page, When speech recognition is not available, Then the mic |  | TC-WI-201-001, TC-WI-201-008 | 0 | 2 | 0 | 0 | 0 |
| AC-7: Given the API, When a client calls GET /api/transcript, Then the last  |  | TC-WI-201-001, TC-WI-201-007 | 1 | 1 | 0 | 0 | 1 |
| AC-8: Given the finished app, When the test suite runs, Then every acceptanc |  | TC-WI-201-001, TC-WI-201-004 | 1 | 1 | 0 | 0 | 0 |

## Interfaces

| Endpoint | Authorisation case |
| --- | --- |
| POST /api/chat | no |
| GET /api/transcript | no |
| GET /api/health | no |
| GET /api/meta | no |

## Gaps

- AC-1 has cases but none is an automation candidate
- AC-2 has cases but none is an automation candidate
- AC-4 has cases but none is an automation candidate
- AC-5 has cases but none is an automation candidate
- AC-6 has cases but none is an automation candidate
- AC-8 has cases but none is an automation candidate
- endpoint POST /api/chat has no authorisation case
- endpoint GET /api/transcript has no authorisation case
- endpoint GET /api/health has no authorisation case
- endpoint GET /api/meta has no authorisation case
