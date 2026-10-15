@QZD-102
Feature: Flag defects that breach their response SLA
  As delivery manager
  I want defects that have waited too long for a response to stand out
  So that critical issues are picked up before the client escalates

  @smoke @TC-QZD-102-001
  Scenario: End to end: Flag defects that breach their response SLA
    Given test environment is dev or QA
    And synthetic test data only
    And a valid bearer token for the caller's role
    When the time since it was logged is longer than its severity's response SLA
    Then the defect is marked as breached
    And the list is shown
    Then it is never marked as breached, whatever its age
    And a defect is breached
    Then it shows an "SLA breached" badge with the hours overdue, and the badge does not rely on colour alone
    And a client calls GET /api/defects?breached=true
    Then only breached defects are returned, most overdue first
    And the list is shown
    Then it shows a "Due soon" badge

  @regression @TC-QZD-102-002
  Scenario Outline: Rejects malformed breached (value outside the allowed list)
    Given environment local or qa; never production
    And a valid bearer token for the caller's role
    And synthetic test data only
    When prepare an otherwise valid input with breached set to each invalid class
    Then input is ready
    And submit it to GET /api/defects
    Then for every class: the input is rejected with a validation error and nothing is saved

    Examples:
      | breached |
      | ZZZ_INVALID |

  @regression @TC-QZD-102-003
  Scenario Outline: Rejects malformed severity (missing, null, empty, value outside the allowed list)
    Given environment local or qa; never production
    And a valid bearer token for the caller's role
    And synthetic test data only
    When prepare an otherwise valid input with severity set to each invalid class
    Then input is ready
    And submit it to GET /api/defects
    Then for every class: the input is rejected with a validation error and nothing is saved

    Examples:
      | severity |
      | <absent> |
      | null |
      |  |
      | ZZZ_INVALID |

  @regression @TC-QZD-102-004
  Scenario: The API returns 400 with error code VALIDATION_FAILED when breached has a value other than true or false
    Given environment local or qa; never production
    And a valid bearer token for the caller's role
    And synthetic test data only
    When arrange: the API
    Then precondition is in place
    And breached has a value other than true or false
    Then the API returns 400 with error code VALIDATION_FAILED

  @regression @TC-QZD-102-005
  Scenario Outline: Accepts every allowed breached value (true, false)
    Given environment local or qa; never production
    And a valid bearer token for the caller's role
    And synthetic test data only
    When prepare an otherwise valid input with breached = <breached>
    Then input is ready
    And submit it to GET /api/defects
    Then accepted for every value

    Examples:
      | breached |
      | true |
      | false |

  @regression @TC-QZD-102-006
  Scenario Outline: Accepts every allowed severity value (S1, S2, S3, S4)
    Given environment local or qa; never production
    And a valid bearer token for the caller's role
    And synthetic test data only
    When prepare an otherwise valid input with severity = <severity>
    Then input is ready
    And submit it to GET /api/defects
    Then accepted for every value

    Examples:
      | severity |
      | S1 |
      | S2 |
      | S3 |
      | S4 |

  @regression @TC-QZD-102-007
  Scenario: It is never marked as breached, whatever its age when the list is shown
    Given environment local or qa; never production
    And a valid bearer token for the caller's role
    And synthetic test data only
    When arrange: a defect that has left NEW
    Then precondition is in place
    And the list is shown
    Then it is never marked as breached, whatever its age

  @regression @TC-QZD-102-008
  Scenario: It shows an "SLA breached" badge with the hours overdue, and the badge does not rely on colour alone when is breached
    Given environment local or qa; never production
    And a valid bearer token for the caller's role
    And synthetic test data only
    When arrange: the defect list screen
    Then precondition is in place
    And a defect is breached
    Then it shows an "SLA breached" badge with the hours overdue, and the badge does not rely on colour alone

  @regression @TC-QZD-102-009
  Scenario: Only breached defects are returned, most overdue first when calls GET /api/defects?breached=true
    Given environment local or qa; never production
    And a valid bearer token for the caller's role
    And synthetic test data only
    When arrange: the API
    Then precondition is in place
    And a client calls GET /api/defects?breached=true
    Then only breached defects are returned, most overdue first

  @regression @TC-QZD-102-010
  Scenario: The defect is marked as breached when the time since it was logged is longer than its severity's response SLA
    Given environment local or qa; never production
    And a valid bearer token for the caller's role
    And synthetic test data only
    When arrange: a defect in status NEW
    Then precondition is in place
    And the time since it was logged is longer than its severity's response SLA
    Then the defect is marked as breached

  @regression @TC-QZD-102-011
  Scenario: State: "triage" is refused in final state REJECTED
    Given an item in state REJECTED
    And environment local or qa; never production
    And a valid bearer token for the caller's role
    And synthetic test data only
    When trigger "triage"
    Then refused; the item stays in state REJECTED

  @regression @TC-QZD-102-012
  Scenario: State: "triage" is refused in final state TRIAGED
    Given an item in state TRIAGED
    And environment local or qa; never production
    And a valid bearer token for the caller's role
    And synthetic test data only
    When trigger "triage"
    Then refused; the item stays in state TRIAGED

  @regression @TC-QZD-102-013
  Scenario: It shows a "Due soon" badge when the list is shown
    Given environment local or qa; never production
    And a valid bearer token for the caller's role
    And synthetic test data only
    When arrange: a defect is due within the next hour
    Then precondition is in place
    And the list is shown
    Then it shows a "Due soon" badge

  @regression @TC-QZD-102-014
  Scenario: State: NEW → REJECTED on reject
    Given an item in state NEW
    And environment local or qa; never production
    And a valid bearer token for the caller's role
    And synthetic test data only
    When trigger "reject"
    Then the item is in state REJECTED

  @regression @TC-QZD-102-015
  Scenario: State: NEW → TRIAGED on triage
    Given an item in state NEW
    And environment local or qa; never production
    And a valid bearer token for the caller's role
    And synthetic test data only
    When trigger "triage"
    Then the item is in state TRIAGED
