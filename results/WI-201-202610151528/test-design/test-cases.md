# Test cases for review — WI-201 Company assistant with voice, tested end to end

10 cases · P1 1, P2 1, P3 8 · levels ui 6, api 4 · automation candidates 2

Approve, edit or reject each case. Approval of this set is what allows scripts to be written.

| Case | Priority | Level | Technique | Title | Traces | Auto | Quality |
| --- | --- | --- | --- | --- | --- | --- | --- |
| TC-WI-201-001 | P1 | ui | use-case-flow | End to end: Company assistant with voice, tested end to end | AC-1 AC-2 AC-4 AC-5 AC-6 AC-7 AC-8 | 48 | 95 |
| TC-WI-201-002 | P2 | api | criterion-negative | The API returns 400 with error code VALIDATION_FAILED when calls POST /api/chat with a que | AC-3 | 65 | 85 |
| TC-WI-201-003 | P3 | ui | criterion-positive | An answer from the local knowledge files appears within 2 seconds with its source titles w | AC-1 | 53 | 100 |
| TC-WI-201-004 | P3 | api | criterion-positive | Every acceptance criterion here is covered by at least one test named after it, and the ru | AC-8 | 55 | 100 |
| TC-WI-201-005 | P3 | ui | criterion-positive | The assistant says it does not have that knowledge and suggests what it can answer, and no | AC-2 | 45 | 100 |
| TC-WI-201-006 | P3 | ui | criterion-positive | The browser reads the answer aloud using speech synthesis, and a Stop button silences it w | AC-4 | 58 | 100 |
| TC-WI-201-007 | P3 | api | criterion-positive | The last 50 turns are returned with time, question, whether it was answered and whether it | AC-7 | 68 | 100 |
| TC-WI-201-008 | P3 | ui | criterion-positive | The microphone button is disabled with a title explaining why, and typing still works when | AC-6 | 45 | 95 |
| TC-WI-201-009 | P3 | api | criterion-positive | The recognised text is submitted as my question and the reply is spoken back when I press  | AC-5 | 55 | 100 |
| TC-WI-201-010 | P3 | ui | accessibility-checklist | Accessibility: Assistant is usable by keyboard and screen reader |  | 15 | 100 |

## TC-WI-201-001 — End to end: Company assistant with voice, tested end to end

Happy path through AC-1, AC-2, AC-4, AC-5, AC-6, AC-7, AC-8 in one flow, as a user would do it.

Priority P1 (risk 7: core user journey) · e2e / use-case-flow · level ui · tags @uiSmoke

Preconditions:
- Test environment is dev or QA
- Synthetic test data only
- The assistant is running locally (npm start in apps/qz-assistant)

| # | Action | Data | Expected | Automation code |
| --- | --- | --- | --- | --- |
| 1 | Type a question about AI-DLC, the harness, gates or credits |  | The value is accepted by the control |  |
| 2 | Submit |  | an answer from the local knowledge files appears within 2 seconds with its source titles |  |
| 3 | Submit it |  | the assistant says it does not have that knowledge and suggests what it can answer, and no source is shown |  |
| 4 | An answer arrives |  | the browser reads the answer aloud using speech synthesis, and a Stop button silences it |  |
| 5 | Press the microphone and speak |  | the recognised text is submitted as my question and the reply is spoken back | AssistantPage.speakIntoMic (81%) |
| 6 | Speech recognition is not available |  | the microphone button is disabled with a title explaining why, and typing still works |  |
| 7 | A client calls GET /api/transcript |  | the last 50 turns are returned with time, question, whether it was answered and whether it came by voice |  |
| 8 | The test suite runs |  | every acceptance criterion here is covered by at least one test named after it, and the run report is stored in results |  |

Cleanup: Nothing persists between runs; no cleanup needed

Quality 95: -5 vague wording in 1 step(s) ("works")

## TC-WI-201-002 — The API returns 400 with error code VALIDATION_FAILED when calls POST /api/chat with a question of fewer than 2…

Negative path check for AC-3: Given the API, When a client calls POST /api/chat with a question of fewer than 2 characters or more than 500, Then the API returns 400 with error code VALIDATION_FAILED.

Priority P2 (risk 5: negative path) · negative / criterion-negative · level api · tags @regression

Preconditions:
- Environment local or qa; never production
- No authentication: the API is open on localhost
- Synthetic test data only

| # | Action | Data | Expected | Automation code |
| --- | --- | --- | --- | --- |
| 1 | Arrange: the API |  | Precondition is in place |  |
| 2 | A client calls POST /api/chat with a question of fewer than 2 characters or more than 500 |  | the API returns 400 with error code VALIDATION_FAILED |  |

Cleanup: Nothing persists between runs; no cleanup needed

Quality 85: -15 data-driven technique without test data

## TC-WI-201-003 — An answer from the local knowledge files appears within 2 seconds with its source titles when I type a question…

Acceptance check for AC-1: Given the assistant page, When I type a question about AI-DLC, the harness, gates or credits and submit, Then an answer from the local knowledge files appears within 2 seconds with its source titles.

Priority P3 (risk 4) · functional / criterion-positive · level ui · tags @uiRegression

Preconditions:
- Environment local or qa; never production
- The assistant is running locally (npm start in apps/qz-assistant)
- Synthetic test data only

| # | Action | Data | Expected | Automation code |
| --- | --- | --- | --- | --- |
| 1 | Arrange: the assistant page |  | Precondition is in place | AssistantPage.ask (100%) |
| 2 | Type a question about AI-DLC, the harness, gates or credits |  | The value is accepted by the control |  |
| 3 | Submit |  | an answer from the local knowledge files appears within 2 seconds with its source titles |  |

Cleanup: Nothing persists between runs; no cleanup needed

## TC-WI-201-004 — Every acceptance criterion here is covered by at least one test named after it, and the run report is stored in…

Acceptance check for AC-8: Given the finished app, When the test suite runs, Then every acceptance criterion here is covered by at least one test named after it, and the run report is stored in results.

Priority P3 (risk 4) · functional / criterion-positive · level api · tags @regression

Preconditions:
- Environment local or qa; never production
- No authentication: the API is open on localhost
- Synthetic test data only

| # | Action | Data | Expected | Automation code |
| --- | --- | --- | --- | --- |
| 1 | Arrange: the finished app |  | Precondition is in place |  |
| 2 | The test suite runs |  | every acceptance criterion here is covered by at least one test named after it, and the run report is stored in results |  |

Cleanup: Nothing persists between runs; no cleanup needed

## TC-WI-201-005 — The assistant says it does not have that knowledge and suggests what it can answer, and no source is shown when I…

Acceptance check for AC-2: Given a question the knowledge does not cover, When I submit it, Then the assistant says it does not have that knowledge and suggests what it can answer, and no source is shown.

Priority P3 (risk 4) · functional / criterion-positive · level ui · tags @uiRegression

Preconditions:
- Environment local or qa; never production
- The assistant is running locally (npm start in apps/qz-assistant)
- Synthetic test data only

| # | Action | Data | Expected | Automation code |
| --- | --- | --- | --- | --- |
| 1 | Arrange: a question the knowledge does not cover |  | Precondition is in place |  |
| 2 | Submit it |  | the assistant says it does not have that knowledge and suggests what it can answer, and no source is shown |  |

Cleanup: Nothing persists between runs; no cleanup needed

## TC-WI-201-006 — The browser reads the answer aloud using speech synthesis, and a Stop button silences it when arrives

Acceptance check for AC-4: Given "Speak replies" is on, When an answer arrives, Then the browser reads the answer aloud using speech synthesis, and a Stop button silences it.

Priority P3 (risk 4: R-1 browser media and permissions (L2×I2)) · functional / criterion-positive · level ui · tags @uiRegression

Preconditions:
- Environment local or qa; never production
- The assistant is running locally (npm start in apps/qz-assistant)
- Synthetic test data only

| # | Action | Data | Expected | Automation code |
| --- | --- | --- | --- | --- |
| 1 | Arrange: "Speak replies" is on |  | Precondition is in place | AssistantPage.speakIntoMic (98%) |
| 2 | An answer arrives |  | the browser reads the answer aloud using speech synthesis, and a Stop button silences it |  |

Cleanup: Nothing persists between runs; no cleanup needed

## TC-WI-201-007 — The last 50 turns are returned with time, question, whether it was answered and whether it came by voice when calls…

Acceptance check for AC-7: Given the API, When a client calls GET /api/transcript, Then the last 50 turns are returned with time, question, whether it was answered and whether it came by voice.

Priority P3 (risk 4: R-1 browser media and permissions (L2×I2)) · functional / criterion-positive · level api · tags @regression

Preconditions:
- Environment local or qa; never production
- No authentication: the API is open on localhost
- Synthetic test data only

| # | Action | Data | Expected | Automation code |
| --- | --- | --- | --- | --- |
| 1 | Arrange: the API |  | Precondition is in place |  |
| 2 | A client calls GET /api/transcript |  | the last 50 turns are returned with time, question, whether it was answered and whether it came by voice | ChatService.transcript (50%) |

Cleanup: Nothing persists between runs; no cleanup needed

## TC-WI-201-008 — The microphone button is disabled with a title explaining why, and typing still works when speech recognition is not…

Acceptance check for AC-6: Given the page, When speech recognition is not available, Then the microphone button is disabled with a title explaining why, and typing still works.

Priority P3 (risk 4: R-1 browser media and permissions (L2×I2)) · functional / criterion-positive · level ui · tags @uiRegression

Preconditions:
- Environment local or qa; never production
- The assistant is running locally (npm start in apps/qz-assistant)
- Synthetic test data only

| # | Action | Data | Expected | Automation code |
| --- | --- | --- | --- | --- |
| 1 | Arrange: the page |  | Precondition is in place |  |
| 2 | Speech recognition is not available |  | the microphone button is disabled with a title explaining why, and typing still works |  |

Cleanup: Nothing persists between runs; no cleanup needed

Quality 95: -5 vague wording in 1 step(s) ("works")

## TC-WI-201-009 — The recognised text is submitted as my question and the reply is spoken back when I press the microphone and speak

Acceptance check for AC-5: Given a browser with speech recognition, When I press the microphone and speak, Then the recognised text is submitted as my question and the reply is spoken back.

Priority P3 (risk 4: R-1 browser media and permissions (L2×I2)) · functional / criterion-positive · level api · tags @regression

Preconditions:
- Environment local or qa; never production
- No authentication: the API is open on localhost
- Synthetic test data only

| # | Action | Data | Expected | Automation code |
| --- | --- | --- | --- | --- |
| 1 | Arrange: a browser with speech recognition |  | Precondition is in place |  |
| 2 | Press the microphone and speak |  | the recognised text is submitted as my question and the reply is spoken back |  |

Cleanup: Nothing persists between runs; no cleanup needed

## TC-WI-201-010 — Accessibility: Assistant is usable by keyboard and screen reader

Accessibility smoke on Assistant: focus order, labels on inputs, visible focus, error messages announced.

Priority P3 (risk 3: accessibility) · accessibility / accessibility-checklist · level ui · tags @uiRegression

Preconditions:
- Assistant is open
- Environment local or qa; never production
- The assistant is running locally (npm start in apps/qz-assistant)
- Synthetic test data only

| # | Action | Data | Expected | Automation code |
| --- | --- | --- | --- | --- |
| 1 | Move through every control with Tab and Shift+Tab |  | Focus order follows the visual order; focus is always visible |  |
| 2 | Check each input's accessible name |  | Every input has a label or aria-label |  |
| 3 | Trigger a validation error |  | The error is shown next to the field and is announced (role=alert or aria-live) |  |

Cleanup: Nothing persists between runs; no cleanup needed
