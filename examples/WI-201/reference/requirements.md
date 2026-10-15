# Requirements — WI-201 Company assistant with voice, tested end to end

> Reference artifact: prepared offline by the QualiZeal team in the shape the qz-analyst agent produces. A live run writes its own version here.

**Trace:** WI-201:65c5bc74 · **Source:** work-items/WI-201-company-assistant.md

## Introduction

Employees want to learn how QualiZeal delivers with AI by asking, not reading. The assistant answers from local knowledge files and can listen and talk back through the browser. It ships with its own test suite and end-to-end scripts so the result is proven, not described.

## Stories

**S1 Ask and get an answer.** As an employee, I want to type a question and get a grounded answer with sources, so that I trust what I read.
- AC1 typed question → answer with source titles within 2 s
- AC2 uncovered question → honest "don't have that" reply, no sources
- AC3 API rejects questions under 2 or over 500 characters with 400 VALIDATION_FAILED

**S2 Talk to it.** As an employee, I want to speak my question and hear the answer, so that I can use it hands-free.
- AC4 replies are spoken through browser speech synthesis; Stop silences
- AC5 recognised speech is submitted as the question and the reply is spoken back
- AC6 without speech recognition the microphone is disabled with a reason; typing still works

**S3 Keep a record.** As a delivery manager, I want to see recent turns, so that I know what people ask.
- AC7 GET /api/transcript returns the last 50 turns with time, question, answered, viaVoice

**S4 Prove it.** As a test lead, I want every criterion covered by a named test and a stored run report.
- AC8 every AC has a test named after it; the run report is in results/

## Clarifications

| # | Question | Default taken |
|---|---|---|
| 1 | Log questions for later analysis? | Last 50 turns in memory only; nothing on disk. |
| 2 | Default voice? | First English voice the browser offers; user can change it. |
| 3 | Which knowledge? | The AI-DLC and harness documents, so the assistant explains the method it was built with. |

## Out of scope

External model APIs, authentication, persistence of conversations, languages other than English.
