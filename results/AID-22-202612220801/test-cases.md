# Test cases · AID-22 Test the question box end to end

Designed by the harness from 3 acceptance criteria before any code was written. Coverage: 3/3 criteria (100%).

| Case | Criterion | Type | Given | When | Then |
|---|---|---|---|---|---|
| TC-01 | AC1 | e2e | the chat is open | I type "Who approves a gate?" and press Enter | the answer is shown with the name of its source document |
| TC-02 | AC2 | e2e | I have asked a question | the answer is shown | the question box is empty and ready for the next question |
| TC-03 | AC3 | e2e | the question box is empty | I press Enter | no message is added to the conversation |
