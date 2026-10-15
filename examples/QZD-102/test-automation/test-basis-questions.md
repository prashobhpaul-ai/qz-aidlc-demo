# Test basis questions — QZD-102 Flag defects that breach their response SLA

These questions came from reading the story; each one blocks or changes specific test cases. Write the letter after `[Answer]:` (several letters where a question says select all that apply). Answers are applied with `bun .kiro/tools/qz-ta.ts answers`.

## Question 1 (Q-1)

The story exposes an API but does not say who may call it.

Who may call the API in this story?

A. Any authenticated caller
B. Only callers with a specific role or scope (name it)
C. Internal services only (machine-to-machine token)
X. Other (please specify)

[Answer]:
