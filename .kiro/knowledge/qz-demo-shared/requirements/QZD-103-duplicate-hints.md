# QZD-103 Spot likely duplicates while logging

As a tester, I want to see open defects that look like the one I am logging, so that I don't log the same issue twice.

## Acceptance Criteria

AC1: Given the log-defect form, When the title has at least 3 words, Then up to 3 open defects with similar titles in the same component are shown under the form.

AC2: Given the suggestions, When the tester selects one, Then its details open in a new view and the form keeps what was typed.

AC3: Given the API, When a client calls GET /api/defects/similar?title=<text>&component=<c>, Then it returns at most 3 open defects ordered by similarity, highest first.

AC4: Given the API, When title is missing or shorter than 3 characters, Then the API returns 400 with error code VALIDATION_FAILED.

## Interfaces

- GET /api/defects/similar

## Open questions

- Should closed defects ever be suggested?
