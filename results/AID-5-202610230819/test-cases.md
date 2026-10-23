# Test cases · AID-5 Clear the conversation

Designed by the harness from 3 acceptance criteria before any code was written. Coverage: 3/3 criteria (100%).

| Case | Criterion | Type | Given | When | Then |
|---|---|---|---|---|---|
| TC-01 | AC1 | e2e | a conversation with at least one question and answer | I click "Clear conversation" | all messages are removed immediately without a confirmation prompt and only the welcome message is shown |
| TC-02 | AC2 | e2e | the assistant is reading an answer aloud | I click "Clear conversation" | the speech stops |
| TC-03 | AC3 | e2e | the conversation has no questions yet | the chat is shown | the "Clear conversation" button is disabled |
