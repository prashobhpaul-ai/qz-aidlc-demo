# Test results · AID-22

- Unit and API (node:test): 29/29 passed
- End to end (Playwright, chromium): 13/13 passed
- Test cases executed by an end-to-end test: 3/3

| Test | Result |
|---|---|
| TC-01 (AC1): the reply starts with "I don't know that yet" and shows an "Ask a person" button | passed |
| TC-02 (AC2): a handover card is shown with my question and the status "Waiting for a person". The card shows nothing else, in particular no promised reply time | passed |
| TC-03 (AC3): the reply is "I can't do that. A person can help you." and no handover card is shown | passed |
| TC-04 (AC4): the handover card is removed | passed |
| TC-01 (AC1): the answer is shown with the name of its source document | passed |
| TC-02 (AC2): the question box is empty and ready for the next question | passed |
| TC-03 (AC3): no message is added to the conversation | passed |
| TC-01 (AC1): a covered question is answered with its source | passed |
| TC-02 (AC2): a question the documents do not cover gets a plain answer | passed |
| TC-03 (AC3): answers are read aloud when the person turns it on | passed |
| TC-01 (AC1): all messages are removed immediately without a confirmation prompt and only the welcome message is shown | passed |
| TC-02 (AC2): the speech stops | passed |
| TC-03 (AC3): the "Clear conversation" button is disabled | passed |
