@WI-201
Feature: Company assistant with voice, tested end to end
  As QualiZeal employee
  I want a new assistant web app that answers questions about how we deliver with AI and that I can talk to
  So that anyone can learn the method without reading the documents

  @uiSmoke @TC-WI-201-001
  Scenario: End to end: Company assistant with voice, tested end to end
    Given test environment is dev or QA
    And synthetic test data only
    And the assistant is running locally (npm start in apps/qz-assistant)
    When type a question about AI-DLC, the harness, gates or credits
    Then the value is accepted by the control
    And submit
    Then an answer from the local knowledge files appears within 2 seconds with its source titles
    And submit it
    Then the assistant says it does not have that knowledge and suggests what it can answer, and no source is shown
    And an answer arrives
    Then the browser reads the answer aloud using speech synthesis, and a Stop button silences it
    And press the microphone and speak
    Then the recognised text is submitted as my question and the reply is spoken back
    And speech recognition is not available
    Then the microphone button is disabled with a title explaining why, and typing still works
    And a client calls GET /api/transcript
    Then the last 50 turns are returned with time, question, whether it was answered and whether it came by voice
    And the test suite runs
    Then every acceptance criterion here is covered by at least one test named after it, and the run report is stored in results

  @regression @TC-WI-201-002
  Scenario: The API returns 400 with error code VALIDATION_FAILED when calls POST /api/chat with a question of fewer than 2…
    Given environment local or qa; never production
    And no authentication: the API is open on localhost
    And synthetic test data only
    When arrange: the API
    Then precondition is in place
    And a client calls POST /api/chat with a question of fewer than 2 characters or more than 500
    Then the API returns 400 with error code VALIDATION_FAILED

  @uiRegression @TC-WI-201-003
  Scenario: An answer from the local knowledge files appears within 2 seconds with its source titles when I type a question…
    Given environment local or qa; never production
    And the assistant is running locally (npm start in apps/qz-assistant)
    And synthetic test data only
    When arrange: the assistant page
    Then precondition is in place
    And type a question about AI-DLC, the harness, gates or credits
    Then the value is accepted by the control
    And submit
    Then an answer from the local knowledge files appears within 2 seconds with its source titles

  @regression @TC-WI-201-004
  Scenario: Every acceptance criterion here is covered by at least one test named after it, and the run report is stored in…
    Given environment local or qa; never production
    And no authentication: the API is open on localhost
    And synthetic test data only
    When arrange: the finished app
    Then precondition is in place
    And the test suite runs
    Then every acceptance criterion here is covered by at least one test named after it, and the run report is stored in results

  @uiRegression @TC-WI-201-005
  Scenario: The assistant says it does not have that knowledge and suggests what it can answer, and no source is shown when I…
    Given environment local or qa; never production
    And the assistant is running locally (npm start in apps/qz-assistant)
    And synthetic test data only
    When arrange: a question the knowledge does not cover
    Then precondition is in place
    And submit it
    Then the assistant says it does not have that knowledge and suggests what it can answer, and no source is shown

  @uiRegression @TC-WI-201-006
  Scenario: The browser reads the answer aloud using speech synthesis, and a Stop button silences it when arrives
    Given environment local or qa; never production
    And the assistant is running locally (npm start in apps/qz-assistant)
    And synthetic test data only
    When arrange: "Speak replies" is on
    Then precondition is in place
    And an answer arrives
    Then the browser reads the answer aloud using speech synthesis, and a Stop button silences it

  @regression @TC-WI-201-007
  Scenario: The last 50 turns are returned with time, question, whether it was answered and whether it came by voice when calls…
    Given environment local or qa; never production
    And no authentication: the API is open on localhost
    And synthetic test data only
    When arrange: the API
    Then precondition is in place
    And a client calls GET /api/transcript
    Then the last 50 turns are returned with time, question, whether it was answered and whether it came by voice

  @uiRegression @TC-WI-201-008
  Scenario: The microphone button is disabled with a title explaining why, and typing still works when speech recognition is not…
    Given environment local or qa; never production
    And the assistant is running locally (npm start in apps/qz-assistant)
    And synthetic test data only
    When arrange: the page
    Then precondition is in place
    And speech recognition is not available
    Then the microphone button is disabled with a title explaining why, and typing still works

  @regression @TC-WI-201-009
  Scenario: The recognised text is submitted as my question and the reply is spoken back when I press the microphone and speak
    Given environment local or qa; never production
    And no authentication: the API is open on localhost
    And synthetic test data only
    When arrange: a browser with speech recognition
    Then precondition is in place
    And press the microphone and speak
    Then the recognised text is submitted as my question and the reply is spoken back

  @uiRegression @TC-WI-201-010
  Scenario: Accessibility: Assistant is usable by keyboard and screen reader
    Given assistant is open
    And environment local or qa; never production
    And the assistant is running locally (npm start in apps/qz-assistant)
    And synthetic test data only
    When move through every control with Tab and Shift+Tab
    Then focus order follows the visual order; focus is always visible
    And check each input's accessible name
    Then every input has a label or aria-label
    And trigger a validation error
    Then the error is shown next to the field and is announced (role=alert or aria-live)
