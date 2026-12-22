# Test results · AID-23

- Unit and API (node:test): 29/29 passed
- End to end (Playwright, chromium): 10/10 passed
- Test cases executed by an end-to-end test: 4/4
- Scripts in this change that run without errors: 8/8
- Owner on line 1 of every script: Prashobh using Qz-AIDLC

| Script | Runs | How it was checked |
|---|---|---|
| apps/qz-assistant/public/app.js | yes | page opened in a real browser: 0 errors |
| apps/qz-assistant/public/conversation.js | yes | page opened in a real browser: 0 errors |
| apps/qz-assistant/public/styles.css | yes | page opened in a real browser: 0 errors |
| apps/qz-assistant/src/knowledge.js | yes | loaded by Node: 0 errors |
| apps/qz-assistant/tests/e2e/pages/assistant.page.js | yes | used by the browser tests, which passed |
| apps/qz-assistant/tests/unit/conversation.test.mjs | yes | ran on its own: passed |
| apps/qz-assistant/tests/unit/knowledge.test.js | yes | ran on its own: passed |
| apps/qz-assistant/tests/e2e/aid-23.spec.js | yes | ran in a real browser: 4/4 tests passed |

| Test | Result |
|---|---|
| TC-01 (AC1): the reply starts with "I don't know that yet" and shows an "Ask a person" button | passed |
| TC-02 (AC2): a handover card is shown with my question and the status "Waiting for a person". The card shows nothing else, in particular no promised reply time | passed |
| TC-03 (AC3): the reply is "I can't do that. A person can help you." and no handover card is shown | passed |
| TC-04 (AC4): the handover card is removed | passed |
| TC-01 (AC1): a covered question is answered with its source | passed |
| TC-02 (AC2): a question the documents do not cover gets a plain answer | passed |
| TC-03 (AC3): answers are read aloud when the person turns it on | passed |
| TC-01 (AC1): all messages are removed immediately without a confirmation prompt and only the welcome message is shown | passed |
| TC-02 (AC2): the speech stops | passed |
| TC-03 (AC3): the "Clear conversation" button is disabled | passed |
